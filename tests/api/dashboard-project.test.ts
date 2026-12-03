import { beforeEach, describe, expect, it } from "vitest";

import { query } from "@/lib/db";
import { getDashboardStats } from "@/lib/stats";

import { createUser, resetDb, uid } from "./helpers";

describe("filter proyek dashboard", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("membatasi ringkasan, tugas, permohonan, dan temuan ke proyek terpilih", async () => {
    const tester = await createUser(undefined, "tester");
    const ketua = await createUser(undefined, "ketua_tim");
    const tag = uid();
    const projectA = `Dashboard A ${tag}`;
    const projectB = `Dashboard B ${tag}`;
    await query(`INSERT INTO projects (name) VALUES ($1), ($2)`, [
      projectA,
      projectB,
    ]);
    const cycleA = `Siklus A ${tag}`;
    const cycleB = `Siklus B ${tag}`;
    await query(
      `INSERT INTO test_cycles (name, project_name) VALUES ($1,$3), ($2,$4)`,
      [cycleA, cycleB, projectA, projectB],
    );

    const feature = async (name: string, project: string) => {
      const rows = await query<{ id: number }>(
        `INSERT INTO features (name, is_universal, is_active, verified)
         VALUES ($1,false,true,true) RETURNING id`,
        [name],
      );
      await query(
        `INSERT INTO feature_projects (feature_id, project_id)
         SELECT $1, id FROM projects WHERE name = $2`,
        [rows[0].id, project],
      );
      return rows[0].id;
    };
    const a1 = await feature(`A1 ${tag}`, projectA);
    const a2 = await feature(`A2 ${tag}`, projectA);
    const b1 = await feature(`B1 ${tag}`, projectB);
    const b2 = await feature(`B2 ${tag}`, projectB);

    const sessions = await query<{ id: number }>(
      `INSERT INTO test_sessions
        (user_id, feature_id, tested_at, result, tested_as_role, test_cycle)
       VALUES ($1,$2,now(),'pass','tester',$4), ($1,$3,now(),'pass','tester',$5)
       RETURNING id`,
      [tester.id, a1, b1, cycleA, cycleB],
    );
    await query(
      `INSERT INTO defects (feature_id, session_id, title, severity, status, created_by)
       VALUES ($1,$2,$3,'high','open',$4), ($5,$6,$7,'low','open',$4)`,
      [
        a1,
        sessions[0].id,
        `Temuan A ${tag}`,
        tester.id,
        b1,
        sessions[1].id,
        `Temuan B ${tag}`,
      ],
    );
    await query(
      `INSERT INTO retest_requests (user_id, feature_id, expires_at)
       VALUES ($1,$2,now() + interval '1 day'), ($1,$3,now() + interval '1 day')`,
      [tester.id, a2, b2],
    );
    await query(
      `INSERT INTO retest_approvals (feature_id, requested_by, approved_by)
       VALUES ($1,$2,$3), ($4,$2,$3)`,
      [a1, tester.id, ketua.id, b1],
    );

    const stats = await getDashboardStats(
      tester.id,
      false,
      30,
      null,
      projectA,
    );

    expect(stats.project).toBe(projectA);
    expect(stats.summary.total_bulan_ini).toBe(1);
    expect(stats.summary.pass_bulan_ini).toBe(1);
    // Fitur universal dari data lain sah ikut terhitung; pastikan fitur
    // khusus proyek A tetap masuk dan fitur proyek B tidak.
    expect(stats.summary.fitur_belum_diuji).toBeGreaterThanOrEqual(1);
    expect(stats.summary.permohonan_pending).toBeGreaterThanOrEqual(1);
    const untestedNames = stats.myTasks.untestedFeatures.map((f) => f.name);
    expect(untestedNames).toContain(`A2 ${tag}`);
    expect(untestedNames).not.toContain(`B2 ${tag}`);
    const pendingNames = stats.myTasks.myPendingRequests.map(
      (r) => r.feature_name,
    );
    expect(pendingNames).toContain(`A2 ${tag}`);
    expect(pendingNames).not.toContain(`B2 ${tag}`);
    expect(stats.myTasks.readyApprovals).toBeGreaterThanOrEqual(1);
    expect(
      stats.myTasks.openDefects
        .filter((d) => d.feature_name.includes(tag))
        .map((d) => d.feature_name),
    ).toEqual([`A1 ${tag}`]);
    expect(
      stats.perFeature
        .filter((f) => f.name.includes(tag))
        .every((f) => f.name.startsWith("A")),
    ).toBe(true);
  });
});
