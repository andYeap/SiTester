import { NextResponse } from "next/server";

import { err, needKetua, type SessionUser } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";
import { query, withTransaction } from "@/lib/db";
import { parsePositiveInt } from "@/lib/validation";

function parseProjectIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n > 0),
    ),
  ];
}

async function updateFeature(request: Request, id: number, ketua: SessionUser) {
  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
    description?: unknown;
    is_universal?: unknown;
    project_ids?: unknown;
    is_active?: unknown;
    verified?: unknown;
  } | null;

  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  if (body && "name" in body) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 255) return err("Nama fitur tidak valid.", 422);
    const dup = await query<{ n: string }>(
      `SELECT count(*)::text AS n FROM features WHERE LOWER(name) = LOWER($1) AND id <> $2`,
      [name, id],
    );
    if (dup[0].n !== "0")
      return err("Nama fitur sudah dipakai fitur lain.", 422);
    fields.push(`name=$${i++}`);
    values.push(name);
  }
  if (body && "description" in body) {
    fields.push(`description=$${i++}`);
    values.push(
      typeof body.description === "string" && body.description.trim() !== ""
        ? body.description.trim()
        : null,
    );
  }
  if (body && "is_active" in body) {
    fields.push(`is_active=$${i++}`);
    values.push(body.is_active !== false);
  }
  if (body && "verified" in body) {
    fields.push(`verified=$${i++}`);
    values.push(body.verified === true);
  }

  let scopeUpdate: { isUniversal: boolean; projectIds: number[] } | null = null;
  if (body && ("is_universal" in body || "project_ids" in body)) {
    const projectIds = parseProjectIds(body.project_ids);
    const isUniversal =
      body.is_universal === true ||
      (body.is_universal === undefined && projectIds.length === 0);
    if (!isUniversal) {
      if (projectIds.length === 0) {
        return err("Pilih minimal satu proyek untuk fitur khusus proyek.", 422);
      }
      const found = await query<{ id: number }>(
        `SELECT id FROM projects WHERE id = ANY($1) AND is_active = true`,
        [projectIds],
      );
      if (found.length !== projectIds.length) {
        return err("Ada proyek yang tidak terdaftar atau nonaktif.", 422);
      }
    }
    scopeUpdate = { isUniversal, projectIds: isUniversal ? [] : projectIds };
  }

  if (fields.length === 0 && !scopeUpdate) return err("Tidak ada perubahan.", 422);

  let targetName = "";
  try {
    await withTransaction(async (client) => {
      if (fields.length > 0) {
        fields.push(`updated_at=now()`);
        const rows = await client.query<{ id: number; name: string }>(
          `UPDATE features SET ${fields.join(", ")} WHERE id=$${i} RETURNING id, name`,
          [...values, id],
        );
        if (rows.rows.length === 0) throw new Error("NOT_FOUND");
        targetName = rows.rows[0].name;
      } else {
        const rows = await client.query<{ name: string }>(
          `SELECT name FROM features WHERE id=$1`,
          [id],
        );
        if (rows.rows.length === 0) throw new Error("NOT_FOUND");
        targetName = rows.rows[0].name;
      }

      if (scopeUpdate) {
        await client.query(
          `UPDATE features SET is_universal=$1, updated_at=now() WHERE id=$2`,
          [scopeUpdate.isUniversal, id],
        );
        await client.query(`DELETE FROM feature_projects WHERE feature_id=$1`, [id]);
        for (const projectId of scopeUpdate.projectIds) {
          await client.query(
            `INSERT INTO feature_projects (feature_id, project_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
            [id, projectId],
          );
        }
      }
    });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") {
      return err("Fitur tidak ditemukan.", 404);
    }
    throw e;
  }

  await audit({
    actorId: ketua.id,
    actorName: ketua.name,
    actorRole: ketua.role,
    action: "features.update",
    target: targetName,
    changes: body ?? undefined,
    ip: clientIp(request),
  });
  return NextResponse.json({ ok: true });
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ketua = await needKetua();
  if (!ketua) return err("Forbidden", 403);
  const featureId = parsePositiveInt((await params).id);
  if (featureId === null) return err("Fitur tidak ditemukan.", 404);
  return updateFeature(request, featureId, ketua);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ketua = await needKetua();
  if (!ketua) return err("Forbidden", 403);
  const featureId = parsePositiveInt((await params).id);
  if (featureId === null) return err("Fitur tidak ditemukan.", 404);
  return updateFeature(request, featureId, ketua);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ketua = await needKetua();
  if (!ketua) return err("Forbidden", 403);
  const { id } = await params;
  const featureId = parsePositiveInt(id);
  if (featureId === null) return err("Fitur tidak ditemukan.", 404);

  const used = await query<{ n: string }>(
    `SELECT count(*)::text AS n FROM test_sessions WHERE feature_id=$1
     UNION ALL SELECT count(*)::text FROM retest_requests WHERE feature_id=$1
     UNION ALL SELECT count(*)::text FROM retest_approvals WHERE feature_id=$1
     UNION ALL SELECT count(*)::text FROM ai_test_runs WHERE feature_id=$1`,
    [featureId],
  );
  if (used.some((r) => r.n !== "0")) {
    return err(
      "Fitur tidak dapat dihapus karena sudah memiliki riwayat pengujian. Nonaktifkan sebagai gantinya.",
      422,
    );
  }

  const rows = await query<{ id: number; name: string }>(
    `DELETE FROM features WHERE id=$1 RETURNING id, name`,
    [featureId],
  );
  if (rows.length === 0) return err("Fitur tidak ditemukan.", 404);
  await audit({
    actorId: ketua.id,
    actorName: ketua.name,
    actorRole: ketua.role,
    action: "features.delete",
    target: rows[0].name,
    ip: clientIp(request),
  });
  return NextResponse.json({ ok: true });
}
