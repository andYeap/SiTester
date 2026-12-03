import { beforeEach, describe, expect, it } from "vitest";

import { GET as listDefects } from "@/app/api/v1/defects/route";
import { query } from "@/lib/db";

import { createUser, loginAs, resetDb, uid } from "./helpers";

type DefectRow = {
  id: number;
  title: string;
  project_name: string | null;
  test_cycle: string | null;
};

async function load(queryString: string) {
  const res = await listDefects(
    new Request(`http://test/api/v1/defects?${queryString}`),
  );
  expect(res.status).toBe(200);
  return ((await res.json()) as { defects: DefectRow[] }).defects;
}

describe("filter daftar temuan", () => {
  let projectA = "";
  let projectB = "";
  let cycleA = "";
  let cycleB = "";

  beforeEach(async () => {
    await resetDb();
    const tester = await createUser(undefined, "tester");
    await loginAs(tester.email);
    const tag = uid();
    projectA = `Proyek A ${tag}`;
    projectB = `Proyek B ${tag}`;
    cycleA = `Siklus A ${tag}`;
    cycleB = `Siklus B ${tag}`;
    await query(`INSERT INTO projects (name) VALUES ($1), ($2)`, [
      projectA,
      projectB,
    ]);
    await query(
      `INSERT INTO test_cycles (name, project_name) VALUES ($1,$3), ($2,$4)`,
      [cycleA, cycleB, projectA, projectB],
    );
    const fa = await query<{ id: number }>(
      `INSERT INTO features (name, is_universal, is_active, verified)
       VALUES ($1,false,true,true) RETURNING id`,
      [`Fitur A ${tag}`],
    );
    await query(
      `INSERT INTO feature_projects (feature_id, project_id)
       SELECT $1, id FROM projects WHERE name = $2`,
      [fa[0].id, projectA],
    );
    const fb = await query<{ id: number }>(
      `INSERT INTO features (name, is_universal, is_active, verified)
       VALUES ($1,false,true,true) RETURNING id`,
      [`Fitur B ${tag}`],
    );
    await query(
      `INSERT INTO feature_projects (feature_id, project_id)
       SELECT $1, id FROM projects WHERE name = $2`,
      [fb[0].id, projectB],
    );
    const sa = await query<{ id: number }>(
      `INSERT INTO test_sessions
        (user_id, feature_id, tested_at, result, tested_as_role, test_cycle)
       VALUES ($1,$2,'2026-10-29','fail','tester',$3) RETURNING id`,
      [tester.id, fa[0].id, cycleA],
    );
    const sb = await query<{ id: number }>(
      `INSERT INTO test_sessions
        (user_id, feature_id, tested_at, result, tested_as_role, test_cycle)
       VALUES ($1,$2,'2026-10-29','fail','tester',$3) RETURNING id`,
      [tester.id, fb[0].id, cycleB],
    );
    await query(
      `INSERT INTO defects (feature_id, session_id, title, severity, status, created_by)
       VALUES ($1,$2,$3,'high','open',$4)`,
      [fa[0].id, sa[0].id, `Temuan kritis ${tag}`, tester.id],
    );
    await query(
      `INSERT INTO defects (feature_id, title, severity, status, created_by)
       VALUES ($1,$2,'low','open',$3)`,
      [fa[0].id, `Temuan tanpa siklus ${tag}`, tester.id],
    );
    await query(
      `INSERT INTO defects (feature_id, session_id, title, severity, status, created_by)
       VALUES ($1,$2,$3,'medium','open',$4)`,
      [fb[0].id, sb[0].id, `Temuan proyek B ${tag}`, tester.id],
    );
  });

  it("menyaring proyek, siklus, urgensi, dan kata kunci", async () => {
    const byProject = await load(`project=${encodeURIComponent(projectA)}`);
    expect(byProject).toHaveLength(1);
    expect(byProject.map((d) => d.project_name)).toEqual([projectA]);

    const byCycle = await load(`cycle=${encodeURIComponent(cycleA)}`);
    expect(byCycle).toHaveLength(1);
    expect(byCycle[0].test_cycle).toBe(cycleA);

    const bySeverity = await load(
      `severity=high&project=${encodeURIComponent(projectA)}`,
    );
    expect(bySeverity).toHaveLength(1);
    expect(bySeverity[0].title).toContain("Temuan kritis");

    const bySearch = await load(
      `q=${encodeURIComponent(`proyek B`)}&project=${encodeURIComponent(projectB)}`,
    );
    expect(bySearch).toHaveLength(1);
    expect(bySearch[0].title).toContain("proyek B");
  });
});
