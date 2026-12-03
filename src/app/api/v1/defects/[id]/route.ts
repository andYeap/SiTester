import { NextResponse } from "next/server";

import { err, needKetua, needUser } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";
import { queryOne } from "@/lib/db";
import { parsePositiveInt } from "@/lib/validation";

const STATUSES = ["open", "fixed", "verified", "closed", "reopened"];

const TRANSITIONS: Record<string, string[]> = {
  open: ["fixed"],
  reopened: ["fixed"],
  fixed: ["verified", "reopened"],
  verified: ["closed", "reopened"],
  closed: ["reopened"],
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await needUser();
  if (!user) return err("Unauthorized", 401);
  const id = parsePositiveInt((await params).id);
  if (id === null) return err("Temuan tidak ditemukan.", 404);

  const existing = await queryOne<{
    id: number;
    status: string;
    feature_id: number;
    title: string;
    created_by: string;
  }>(`SELECT id, status, feature_id, title, created_by FROM defects WHERE id=$1`, [id]);
  if (!existing) return err("Temuan tidak ditemukan.", 404);
  if (user.role !== "ketua_tim" && existing.created_by !== user.id) {
    return err("Forbidden", 403);
  }

  const body = (await request.json().catch(() => null)) as {
    status?: unknown;
    assignee?: unknown;
    fix_reference?: unknown;
    note?: unknown;
  } | null;

  const status =
    typeof body?.status === "string" ? body.status : existing.status;
  if (!STATUSES.includes(status)) {
    return err("Status temuan tidak valid.", 422);
  }
  if (
    status !== existing.status &&
    !(TRANSITIONS[existing.status] ?? []).includes(status)
  ) {
    return err(
      `Transisi status ${existing.status} → ${status} tidak diizinkan.`,
      422,
    );
  }
  const becameVerified = status === "verified" && existing.status !== "verified";
  if (becameVerified && user.role !== "ketua_tim") {
    return err("Hanya ketua tim yang dapat memverifikasi temuan.", 403);
  }

  const has = (key: "assignee" | "fix_reference" | "note") =>
    body !== null && Object.prototype.hasOwnProperty.call(body, key);
  const readText = (value: unknown, max: number) =>
    typeof value === "string" && value.trim() !== ""
      ? value.trim().slice(0, max)
      : null;

  const assignee = has("assignee") ? readText(body?.assignee, 255) : undefined;
  const fixReference = has("fix_reference")
    ? readText(body?.fix_reference, 1000)
    : undefined;
  const note = has("note") ? readText(body?.note, 2000) : undefined;

  const fields = ["status=$1", "updated_at=now()"];
  const values: unknown[] = [status];
  let i = 2;
  if (assignee !== undefined) {
    fields.push(`assignee=$${i++}`);
    values.push(assignee);
  }
  if (fixReference !== undefined) {
    fields.push(`fix_reference=$${i++}`);
    values.push(fixReference);
  }
  if (note !== undefined) {
    fields.push(`note=$${i++}`);
    values.push(note);
  }
  // Jangan menimpa verifikator saat detail defect lama diedit.
  if (becameVerified) {
    fields.push(`verified_by=$${i++}`, "verified_at=now()");
    values.push(user.id);
  }
  values.push(id);

  await queryOne(
    `UPDATE defects SET ${fields.join(", ")} WHERE id=$${i} RETURNING id`,
    values,
  );

  await audit({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: "defects.update",
    target: existing.title,
    changes: {
      from: existing.status,
      to: status,
      ...(assignee !== undefined ? { assignee } : {}),
      ...(fixReference !== undefined ? { fix_reference: fixReference } : {}),
      ...(note !== undefined ? { note } : {}),
    },
    ip: clientIp(request),
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ketua = await needKetua();
  if (!ketua) return err("Forbidden", 403);
  const id = parsePositiveInt((await params).id);
  if (id === null) return err("Temuan tidak ditemukan.", 404);
  const force = new URL(request.url).searchParams.get("force") === "1";

  const existing = await queryOne<{ id: number; title: string; status: string }>(
    `SELECT id, title, status FROM defects WHERE id=$1`,
    [id],
  );
  if (!existing) return err("Temuan tidak ditemukan.", 404);

  // Defect yang sudah diverifikasi/ditutup adalah bukti hasil kerja;
  // jangan hapus diam-diam.
  if (!force && (existing.status === "verified" || existing.status === "closed")) {
    return err(
      `Temuan berstatus ${existing.status} sebaiknya tidak dihapus langsung. ` +
        "Ulangi dengan ?force=1 bila tetap ingin menghapus temuan ini saja.",
      409,
    );
  }

  const removed = await queryOne<{ id: number; title: string; status: string }>(
    `DELETE FROM defects WHERE id=$1 RETURNING id, title, status`,
    [id],
  );
  if (!removed) return err("Temuan tidak ditemukan.", 404);

  await audit({
    actorId: ketua.id,
    actorName: ketua.name,
    actorRole: ketua.role,
    action: "defects.delete",
    target: removed.title,
    changes: { ...removed, force },
    ip: clientIp(request),
  });

  return NextResponse.json({ ok: true });
}
