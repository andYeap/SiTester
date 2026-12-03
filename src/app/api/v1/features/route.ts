import { NextResponse } from "next/server";

import { err, needUser } from "@/lib/api";
import { audit, clientIp } from "@/lib/audit";
import { query, withTransaction } from "@/lib/db";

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

async function validateProjects(projectIds: number[]): Promise<string | null> {
  if (projectIds.length === 0) {
    return "Pilih minimal satu proyek untuk fitur khusus proyek.";
  }
  const found = await query<{ id: number }>(
    `SELECT id FROM projects WHERE id = ANY($1) AND is_active = true`,
    [projectIds],
  );
  if (found.length !== projectIds.length) {
    return "Ada proyek yang tidak terdaftar atau nonaktif.";
  }
  return null;
}

export async function GET(request: Request) {
  const user = await needUser();
  if (!user) return err("Unauthorized", 401);

  const activeOnly = new URL(request.url).searchParams.get("active") === "1";
  const cycleScope = new URL(request.url).searchParams.get("cycle")?.trim() || null;
  let cycleFilter = "";
  const cycleVals: unknown[] = [];
  if (cycleScope) {
    const scoped = await query<{ n: string }>(
      `SELECT count(*)::text AS n FROM cycle_features cf
        JOIN test_cycles c ON c.id = cf.cycle_id WHERE c.name = $1`,
      [cycleScope],
    );
    if (Number(scoped[0].n) > 0) {
      cycleFilter = `AND f.id IN (SELECT cf.feature_id FROM cycle_features cf JOIN test_cycles c ON c.id = cf.cycle_id WHERE c.name = $1)`;
      cycleVals.push(cycleScope);
    }
  }
  const rows = await query(
    `SELECT f.id, f.name, f.description, f.is_universal, f.is_active, f.verified,
            u.name AS creator_name,
            coalesce((
              SELECT array_agg(p.id ORDER BY p.name)
                FROM feature_projects fp JOIN projects p ON p.id = fp.project_id
               WHERE fp.feature_id = f.id
            ), '{}') AS project_ids,
            coalesce((
              SELECT array_agg(p.name ORDER BY p.name)
                FROM feature_projects fp JOIN projects p ON p.id = fp.project_id
               WHERE fp.feature_id = f.id
            ), '{}') AS project_names,
            (SELECT count(*)::int FROM test_sessions s WHERE s.feature_id = f.id) AS test_count
       FROM features f LEFT JOIN users u ON u.id = f.created_by
      ${activeOnly ? "WHERE f.is_active = true" : "WHERE true"}
      ${cycleFilter}
      ORDER BY f.name`,
    cycleVals,
  );
  return NextResponse.json({ features: rows });
}

export async function POST(request: Request) {
  const user = await needUser();
  if (!user) return err("Unauthorized", 401);

  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
    description?: unknown;
    is_universal?: unknown;
    project_ids?: unknown;
    is_active?: unknown;
  } | null;

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description =
    typeof body?.description === "string" && body.description.trim() !== ""
      ? body.description.trim()
      : null;
  const projectIds = parseProjectIds(body?.project_ids);
  const isUniversal =
    body?.is_universal === true ||
    (body?.is_universal === undefined && projectIds.length === 0);
  const isActive = body?.is_active !== false;

  if (!name || name.length > 255) {
    return err("Nama fitur wajib diisi (maks 255).", 422);
  }

  if (!isUniversal) {
    const projectError = await validateProjects(projectIds);
    if (projectError) return err(projectError, 422);
  }

  const dup = await query<{ n: string }>(
    `SELECT count(*)::text AS n FROM features WHERE LOWER(name) = LOWER($1)`,
    [name],
  );
  if (dup[0].n !== "0") {
    return err(
      "Nama fitur sudah ada di daftar. Gunakan fitur yang sudah ada.",
      422,
    );
  }

  const isKetua = user.role === "ketua_tim";
  const effectiveActive = isKetua ? isActive : false;
  await withTransaction(async (client) => {
    const created = await client.query<{ id: number }>(
      `INSERT INTO features (name, description, is_universal, is_active, verified, created_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [name, description, isUniversal, effectiveActive, isKetua, user.id],
    );
    if (!isUniversal) {
      for (const projectId of projectIds) {
        await client.query(
          `INSERT INTO feature_projects (feature_id, project_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [created.rows[0].id, projectId],
        );
      }
    }
  });
  await audit({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: "features.create",
    target: name,
    changes: { is_universal: isUniversal, project_ids: projectIds, is_active: effectiveActive },
    ip: clientIp(request),
  });

  return NextResponse.json(
    {
      ok: true,
      message: isKetua
        ? "Fitur berhasil ditambahkan."
        : "Usulan fitur berhasil ditambahkan dan menunggu verifikasi ketua tim sebelum bisa dipakai.",
    },
    { status: 201 },
  );
}
