import { NextResponse } from "next/server";

import { err, needKetua } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";
import { query, withTransaction } from "@/lib/db";
import { parsePositiveInt } from "@/lib/validation";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ketua = await needKetua();
  if (!ketua) return err("Forbidden", 403);
  const { id } = await params;
  const cycleId = parsePositiveInt(id);
  if (cycleId === null) return err("Siklus tidak ditemukan.", 404);
  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
    description?: unknown;
    brief?: unknown;
    project_name?: unknown;
    is_active?: unknown;
    feature_ids?: unknown;
  } | null;

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description =
    typeof body?.description === "string" && body.description.trim() !== ""
      ? body.description.trim()
      : null;
  const brief =
    typeof body?.brief === "string" && body.brief.trim() !== ""
      ? body.brief.trim().slice(0, 2000)
      : null;
  const projectName =
    typeof body?.project_name === "string" && body.project_name.trim() !== ""
      ? body.project_name.trim()
      : null;
  const isActive = body?.is_active !== false;
  const featureIds = Array.isArray(body?.feature_ids)
    ? [...new Set(body.feature_ids.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))]
    : null;

  if (!name || name.length > 100) {
    return err("Nama siklus wajib diisi (maks 100).", 422);
  }
  if (projectName) {
    const project = await query<{ name: string }>(
      `SELECT name FROM projects WHERE name=$1`,
      [projectName],
    );
    if (project.length === 0) {
      return err("Proyek tidak ditemukan.", 422);
    }
  }

  if (featureIds !== null && featureIds.length > 0) {
    // Fitur yang sudah ada di lingkup boleh tetap walau kemudian dinonaktifkan;
    // hanya tambahan baru yang wajib aktif.
    const current = await query<{ feature_id: string }>(
      `SELECT feature_id FROM cycle_features WHERE cycle_id=$1`,
      [cycleId],
    );
    const kept = new Set(current.map((r) => Number(r.feature_id)));
    const added = featureIds.filter((fid) => !kept.has(fid));
    const found = await query<{ n: string }>(
      `SELECT count(*)::text AS n FROM features WHERE id = ANY($1) AND is_active = true`,
      [added],
    );
    if (Number(found[0].n) !== added.length) {
      return err("Ada fitur dalam lingkup yang tidak valid atau nonaktif.", 422);
    }
    const available = await query<{ n: string }>(
      `SELECT count(*)::text AS n FROM features f
        WHERE f.id = ANY($1) AND ($2::text IS NULL OR f.is_universal OR EXISTS (
          SELECT 1 FROM feature_projects fp JOIN projects p ON p.id = fp.project_id
           WHERE fp.feature_id = f.id AND p.name = $2
        ))`,
      [featureIds, projectName],
    );
    if (Number(available[0].n) !== featureIds.length) {
      return err("Ada fitur yang tidak berlaku untuk proyek siklus ini.", 422);
    }
  }

  try {
    await withTransaction(async (client) => {
      const updated = await client.query<{ id: number }>(
        `UPDATE test_cycles SET name=$1, description=$2, brief=$3, project_name=$4, is_active=$5 WHERE id=$6 RETURNING id`,
        [name, description, brief, projectName, isActive, cycleId],
      );
      if (updated.rows.length === 0) throw new Error("Siklus tidak ditemukan.");
      if (featureIds !== null) {
        await client.query(`DELETE FROM cycle_features WHERE cycle_id=$1`, [cycleId]);
        for (const fid of featureIds) {
          await client.query(
            `INSERT INTO cycle_features (cycle_id, feature_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
            [cycleId, fid],
          );
        }
      }
    });
  } catch (e) {
    if (e instanceof Error && e.message === "Siklus tidak ditemukan.") {
      return err(e.message, 404);
    }
    return err("Nama siklus sudah dipakai.", 422);
  }

  await audit({
    actorId: ketua.id,
    actorName: ketua.name,
    actorRole: ketua.role,
    action: "test_cycles.update",
    target: name,
    changes: { id, description, brief, project_name: projectName, is_active: isActive, feature_count: featureIds?.length ?? undefined },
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
  const { id } = await params;
  const cycleId = parsePositiveInt(id);
  if (cycleId === null) return err("Siklus tidak ditemukan.", 404);

  const row = await query<{ name: string }>(
    `SELECT name FROM test_cycles WHERE id=$1`,
    [cycleId],
  );
  if (row.length === 0) return err("Siklus tidak ditemukan.", 404);

  const used = await query<{ n: string }>(
    `SELECT count(*)::text AS n FROM test_sessions WHERE test_cycle=$1
     UNION ALL SELECT count(*)::text FROM retest_requests WHERE test_cycle=$1
     UNION ALL SELECT count(*)::text FROM retest_approvals WHERE test_cycle=$1
     UNION ALL SELECT count(*)::text FROM ai_test_runs WHERE test_cycle=$1`,
    [row[0].name],
  );
  if (used.some((r) => r.n !== "0")) {
    return err(
      "Siklus tidak dapat dihapus karena sudah dipakai di riwayat pengujian. Nonaktifkan sebagai gantinya.",
      422,
    );
  }

  await query(`DELETE FROM test_cycles WHERE id=$1`, [cycleId]);
  await audit({
    actorId: ketua.id,
    actorName: ketua.name,
    actorRole: ketua.role,
    action: "test_cycles.delete",
    target: row[0].name,
    ip: clientIp(request),
  });
  return NextResponse.json({ ok: true });
}
