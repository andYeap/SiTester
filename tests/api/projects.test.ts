import { beforeEach, describe, expect, it } from "vitest";

import { DELETE as deleteProject, PUT as updateProject } from "@/app/api/v1/projects/[id]/route";
import { GET as listProjects, POST as createProject } from "@/app/api/v1/projects/route";
import { POST as createFeature } from "@/app/api/v1/features/route";
import { query } from "@/lib/db";
import { getSessions } from "@/lib/history";

import { createUser, loginAs, resetDb, uid } from "./helpers";

const json = (body: unknown, method = "POST") =>
  new Request("http://test/x", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const p = (id: string | number) => ({ params: Promise.resolve({ id: String(id) }) });

describe("master proyek", () => {
  let ketuaEmail = "";
  let testerEmail = "";

  beforeEach(async () => {
    await resetDb();
    ketuaEmail = (await createUser(undefined, "ketua_tim")).email;
    testerEmail = (await createUser(undefined, "tester")).email;
  });

  it("ketua bisa CRUD; tester hanya baca", async () => {
    const name = `Proyek Uji ${uid()}`;
    await loginAs(ketuaEmail);
    let r: Response = await createProject(json({ name }));
    expect(r.status).toBe(201);

    const row = await query<{ id: number }>(
      `SELECT id FROM projects WHERE name=$1`,
      [name],
    );
    expect(row.length).toBe(1);

    // duplikat ditolak
    r = await createProject(json({ name }));
    expect(r.status).toBe(422);

    // tester tidak bisa membuat
    await loginAs(testerEmail);
    r = await createProject(json({ name: `Lain ${uid()}` }));
    expect(r.status).toBe(403);

    // tapi bisa membaca (untuk dropdown filter)
    const list = await listProjects();
    expect(list.status).toBe(200);
    const data = (await list.json()) as { projects: { name: string }[] };
    expect(data.projects.some((x) => x.name === name)).toBe(true);
  });

  it("rename proyek tetap mempertahankan relasi fitur", async () => {
    const base = `Proyek Rename ${uid()}`;
    await loginAs(ketuaEmail);
    await createProject(json({ name: base }));
    const row = await query<{ id: number }>(
      `SELECT id FROM projects WHERE name=$1`,
      [base],
    );
    const featureName = `Fitur PR ${uid()}`;
    const fr: Response = await createFeature(
      json({ name: featureName, project_ids: [row[0].id], is_active: true }),
    );
    expect(fr.status).toBe(201);
    const feature = await query<{ id: number }>(
      `SELECT id FROM features WHERE name=$1`,
      [featureName],
    );

    const renamed = `${base} Baru`;
    const upd: Response = await updateProject(
      json({ name: renamed, is_active: true }, "PUT"),
      p(row[0].id),
    );
    expect(upd.status).toBe(200);

    const links = await query<{ name: string }>(
      `SELECT p.name FROM feature_projects fp
        JOIN projects p ON p.id = fp.project_id
       WHERE fp.feature_id=$1`,
      [feature[0].id],
    );
    expect(links.map((x) => x.name)).toEqual([renamed]);

    // fitur baru dengan id proyek yang sama tetap valid setelah rename
    const another = await createFeature(
      json({ name: `Fitur PR2 ${uid()}`, project_ids: [row[0].id], is_active: true }),
    );
    expect(another.status).toBe(201);
  });

  it("hapus proyek yang dipakai fitur ditolak; yang kosong bisa", async () => {
    const used = `Dipakai ${uid()}`;
    const free = `Bebas ${uid()}`;
    await loginAs(ketuaEmail);
    expect((await createProject(json({ name: used }))).status).toBe(201);
    expect((await createProject(json({ name: free }))).status).toBe(201);

    const usedRow = await query<{ id: number }>(
      `SELECT id FROM projects WHERE name=$1`,
      [used],
    );
    const freeRow = await query<{ id: number }>(
      `SELECT id FROM projects WHERE name=$1`,
      [free],
    );
    const fr = await createFeature(
      json({ name: `Fitur X ${uid()}`, project_ids: [usedRow[0].id], is_active: true }),
    );
    expect(fr.status).toBe(201);

    const blocked = await deleteProject(new Request("http://test/x", { method: "DELETE" }), p(usedRow[0].id));
    expect(blocked.status).toBe(422);

    const ok = await deleteProject(new Request("http://test/x", { method: "DELETE" }), p(freeRow[0].id));
    expect(ok.status).toBe(200);
  });

  it("fitur menolak project_ids yang tidak terdaftar", async () => {
    await loginAs(testerEmail);
    const r = await createFeature(
      json({ name: `Fitur Asing ${uid()}`, project_ids: [999999999], is_active: true }),
    );
    expect(r.status).toBe(422);
    const data = (await r.json()) as { error?: string };
    expect(data.error ?? "").toMatch(/proyek/i);
  });

  it("filter riwayat memakai proyek siklus", async () => {
    const projectName = `Proyek Filter ${uid()}`;
    await query(`INSERT INTO projects (name) VALUES ($1)`, [projectName]);
    const cycleName = `Siklus Filter ${uid()}`;
    await query(
      `INSERT INTO test_cycles (name, project_name) VALUES ($1,$2)`,
      [cycleName, projectName],
    );
    const tester = await createUser(undefined, "tester");
    const inProject = await query<{ id: number }>(
      `INSERT INTO features (name, is_active, verified)
       VALUES ($1,true,true) RETURNING id`,
      [`Fitur Dalam ${uid()}`],
    );
    const outside = await query<{ id: number }>(
      `INSERT INTO features (name, is_active, verified)
       VALUES ($1,true,true) RETURNING id`,
      [`Fitur Luar ${uid()}`],
    );
    await query(
      `INSERT INTO test_sessions (user_id, feature_id, tested_at, result, tested_as_role, test_cycle)
       VALUES ($1,$2,CURRENT_DATE,'pass','tester',$3)`,
      [tester.id, inProject[0].id, cycleName],
    );
    await query(
      `INSERT INTO test_sessions (user_id, feature_id, tested_at, result, tested_as_role)
       VALUES ($1,$2,CURRENT_DATE,'pass','tester')`,
      [tester.id, outside[0].id],
    );

    const { rows } = await getSessions(tester.id, true, { project: projectName });
    expect(rows.map((x) => x.feature_name)).toEqual([
      expect.stringMatching(/^Fitur Dalam /),
    ]);
  });
});
