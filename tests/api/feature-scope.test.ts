import { beforeEach, describe, expect, it } from "vitest";

import { GET as canTest } from "@/app/api/v1/features/[id]/can-test/route";
import { POST as createFeature } from "@/app/api/v1/features/route";
import { POST as createCycle } from "@/app/api/v1/test-cycles/route";
import { POST as submit } from "@/app/api/v1/test-sessions/route";
import { query } from "@/lib/db";

import { createUser, loginAs, resetDb, uid } from "./helpers";

const json = (body: unknown) =>
  new Request("http://test/x", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const fd = (obj: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) f.set(k, v);
  return new Request("http://test/x", { method: "POST", body: f });
};

describe("fitur universal & khusus proyek", () => {
  let ketua = "";
  let tester = "";
  let projectA = 0;
  let projectB = 0;

  beforeEach(async () => {
    await resetDb();
    ketua = (await createUser(undefined, "ketua_tim")).email;
    tester = (await createUser(undefined, "tester")).email;

    const a = await query<{ id: number }>(
      `INSERT INTO projects (name) VALUES ($1) RETURNING id`,
      [`Proyek A ${uid()}`],
    );
    const b = await query<{ id: number }>(
      `INSERT INTO projects (name) VALUES ($1) RETURNING id`,
      [`Proyek B ${uid()}`],
    );
    projectA = a[0].id;
    projectB = b[0].id;
  });

  async function makeFeature(body: Record<string, unknown>) {
    await loginAs(ketua);
    const res = await createFeature(json(body));
    expect(res.status).toBe(201);
    const row = await query<{ id: number }>(
      `SELECT id FROM features WHERE name=$1`,
      [body.name],
    );
    return row[0].id;
  }

  async function makeCycle(projectId: number): Promise<string> {
    const project = await query<{ name: string }>(
      `SELECT name FROM projects WHERE id=$1`,
      [projectId],
    );
    const name = `Siklus ${uid()}`;
    await query(
      `INSERT INTO test_cycles (name, is_active, project_name) VALUES ($1,true,$2)`,
      [name, project[0].name],
    );
    return name;
  }

  it("fitur universal tidak punya proyek; fitur khusus bisa banyak proyek", async () => {
    const universalName = `Universal ${uid()}`;
    const scopedName = `Khusus ${uid()}`;
    const universalId = await makeFeature({ name: universalName });
    const scopedId = await makeFeature({
      name: scopedName,
      is_universal: false,
      project_ids: [projectA, projectB],
    });

    const rows = await query<{ is_universal: boolean; n: string }>(
      `SELECT f.is_universal,
              (SELECT count(*)::text FROM feature_projects fp WHERE fp.feature_id=f.id) AS n
         FROM features f WHERE f.id = ANY($1) ORDER BY f.name`,
      [[universalId, scopedId]],
    );
    // ORDER BY name: "Khusus …" lalu "Universal …"
    expect(rows.map((r) => [r.is_universal, r.n])).toEqual([
      [false, "2"],
      [true, "0"],
    ]);
  });

  it("fitur khusus hanya bisa diuji di siklus proyeknya", async () => {
    const featureId = await makeFeature({
      name: `Khusus A ${uid()}`,
      is_universal: false,
      project_ids: [projectA],
    });
    const cycleA = await makeCycle(projectA);
    const cycleB = await makeCycle(projectB);

    await loginAs(tester);
    const base = {
      tested_at: "2026-10-29",
      feature_id: String(featureId),
      is_retest: "0",
      tested_as_role: "tester",
      result: "pass",
    };
    expect((await submit(fd({ ...base, test_cycle: cycleA }))).status).toBe(201);
    expect((await submit(fd({ ...base, test_cycle: cycleB }))).status).toBe(422);

    const check = await canTest(
      new Request(
        `http://test/x?is_retest=0&role=tester&cycle=${encodeURIComponent(cycleB)}`,
      ),
      { params: Promise.resolve({ id: String(featureId) }) },
    );
    expect(((await check.json()) as { allowed: boolean }).allowed).toBe(false);
  });

  it("fitur universal bisa diuji di siklus proyek mana pun", async () => {
    const featureId = await makeFeature({ name: `Universal ${uid()}` });
    const cycleA = await makeCycle(projectA);
    const cycleB = await makeCycle(projectB);

    await loginAs(tester);
    const base = {
      tested_at: "2026-10-29",
      feature_id: String(featureId),
      is_retest: "0",
      tested_as_role: "tester",
      result: "pass",
    };
    expect((await submit(fd({ ...base, test_cycle: cycleA }))).status).toBe(201);
    expect((await submit(fd({ ...base, test_cycle: cycleB }))).status).toBe(201);
  });

  it("siklus menolak lingkup fitur yang tidak berlaku untuk proyeknya", async () => {
    const scopedId = await makeFeature({
      name: `Khusus A ${uid()}`,
      is_universal: false,
      project_ids: [projectA],
    });
    const universalId = await makeFeature({ name: `Universal ${uid()}` });
    const project = await query<{ name: string }>(
      `SELECT name FROM projects WHERE id=$1`,
      [projectB],
    );

    await loginAs(ketua);
    const rejected = await createCycle(
      json({
        name: `Siklus Tolak ${uid()}`,
        project_name: project[0].name,
        feature_ids: [scopedId],
      }),
    );
    expect(rejected.status).toBe(422);

    const accepted = await createCycle(
      json({
        name: `Siklus Terima ${uid()}`,
        project_name: project[0].name,
        feature_ids: [universalId],
      }),
    );
    expect(accepted.status).toBe(201);
  });
});
