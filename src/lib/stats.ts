import { query, queryOne } from "@/lib/db";
import { addDays, dayMonthLabel, todayString } from "@/lib/time";

export type StatsRange = 7 | 30;

export type CycleScope = {
  total: number;
  tested: number;
  untested: string[];
};

export type DashboardStats = {
  range: StatsRange;
  cycle: string | null;
  project: string | null;
  brief: string | null;
  scope: CycleScope | null;
  myTasks: {
    untestedFeatures: { id: number; name: string }[];
    myPendingRequests: {
      id: number;
      feature_name: string;
      expires_at: string;
      expired: boolean;
    }[];
    readyApprovals: number;
    openDefects: {
      id: number;
      feature_id: number;
      feature_name: string;
      status: string;
      severity: string | null;
    }[];
  };
  summary: {
    total_bulan_ini: number;
    fitur_belum_diuji: number;
    permohonan_pending: number;
    pass_bulan_ini: number;
    fail_bulan_ini: number;
  };
  daily: { labels: string[]; values: number[] };
  distribution: { pass: number; fail: number };
  perFeature: { id: number; name: string; count: string; last_result: string | null }[];
};

export type Stats = DashboardStats;

async function cycleScope(
  cycle: string | null,
  project: string | null,
): Promise<{ featureIds: number[]; brief: string | null }> {
  if (!cycle) return { featureIds: [], brief: null };
  const [briefRow, rows] = await Promise.all([
    queryOne<{ brief: string | null }>(
      `SELECT brief FROM test_cycles WHERE name = $1`,
      [cycle],
    ),
    query<{ feature_id: number }>(
      `SELECT cf.feature_id FROM cycle_features cf
        JOIN test_cycles c ON c.id = cf.cycle_id
        JOIN features f ON f.id = cf.feature_id
       WHERE c.name = $1 ${project ? "AND (f.is_universal OR EXISTS (SELECT 1 FROM feature_projects fp JOIN projects p ON p.id = fp.project_id WHERE fp.feature_id = f.id AND p.name = $2))" : ""}`,
      project ? [cycle, project] : [cycle],
    ),
  ]);
  return { featureIds: rows.map((r) => r.feature_id), brief: briefRow?.brief ?? null };
}


function scoped(
  alias: string,
  isKetua: boolean,
  userId: string,
  cycle: string | null,
  startIndex: number,
  project: string | null,
): { cond: string; vals: unknown[] } {
  const conds: string[] = [];
  const vals: unknown[] = [];
  let i = startIndex;
  if (!isKetua) {
    conds.push(`${alias}.user_id = $${i++}`);
    vals.push(userId);
  }
  if (cycle) {
    conds.push(`${alias}.test_cycle = $${i++}`);
    vals.push(cycle);
  }
  if (project) {
    conds.push(
      `${alias}.test_cycle IN (SELECT name FROM test_cycles WHERE project_name = $${i++})`,
    );
    vals.push(project);
  }
  return { cond: conds.length > 0 ? `AND ${conds.join(" AND ")}` : "", vals };
}

export async function getDashboardStats(
  userId: string,
  isKetua: boolean,
  range: StatsRange,
  cycle: string | null,
  project: string | null = null,
): Promise<DashboardStats> {
  const today = todayString();
  const month = today.slice(0, 7) + "-01";
  const startDate = addDays(today, -(range - 1));
  const count = (
    extra: string,
    ...params: unknown[]
  ): Promise<number> =>
    queryOne<{ n: string }>(
      `SELECT count(*)::text AS n FROM test_sessions s WHERE 1=1 ${extra}`,
      params,
    ).then((r) => Number(r?.n ?? 0));

  const m = scoped("s", isKetua, userId, cycle, 2, project);
  const p = scoped("s", isKetua, userId, cycle, 2, project);
  const f = scoped("s", isKetua, userId, cycle, 2, project);

  // Gelombang 1: semua independen, dijalankan paralel.
  const [scopeInfo, total, pass, failBug, pending] = await Promise.all([
    cycleScope(cycle, project),
    count(
      `AND date_trunc('month', s.tested_at) = date_trunc('month', $1::date) ${m.cond}`,
      month,
      ...m.vals,
    ),
    count(
      `AND s.result='pass' AND date_trunc('month', s.tested_at) = date_trunc('month', $1::date) ${p.cond}`,
      month,
      ...p.vals,
    ),
    count(
      `AND s.result='fail' AND date_trunc('month', s.tested_at) = date_trunc('month', $1::date) ${f.cond}`,
      month,
      ...f.vals,
    ),
    queryOne<{ n: string }>(
      `SELECT count(*)::text AS n FROM retest_requests r
        JOIN features f ON f.id = r.feature_id
       WHERE r.status='pending' AND r.expires_at > now()
         ${project ? "AND (f.is_universal OR EXISTS (SELECT 1 FROM feature_projects fp JOIN projects p ON p.id = fp.project_id WHERE fp.feature_id = f.id AND p.name = $1))" : ""}`,
      project ? [project] : [],
    ),
  ]);

  const scopeIds = scopeInfo.featureIds;

  const untestedVals: unknown[] = [];
  let untestedWhere = "f.is_active = true";
  if (project) {
    untestedVals.push(project);
    untestedWhere += ` AND (f.is_universal OR EXISTS (SELECT 1 FROM feature_projects fp JOIN projects p ON p.id = fp.project_id WHERE fp.feature_id = f.id AND p.name = $${untestedVals.length}))`;
  }
  if (cycle) {
    untestedVals.push(cycle);
    untestedWhere += ` AND NOT EXISTS (
      SELECT 1 FROM test_sessions s WHERE s.feature_id = f.id AND s.test_cycle = $${untestedVals.length}
    )`;
  } else {
    untestedWhere += ` AND NOT EXISTS (
      SELECT 1 FROM test_sessions s WHERE s.feature_id = f.id
    )`;
  }
  if (cycle && scopeIds.length > 0) {
    untestedVals.push(scopeIds);
    untestedWhere += ` AND f.id = ANY($${untestedVals.length})`;
  }
  const untestedPromise = queryOne<{ n: string }>(
    `SELECT count(*)::text AS n FROM features f WHERE ${untestedWhere}`,
    untestedVals,
  );

  const scopePromise: Promise<CycleScope | null> = !cycle
    ? Promise.resolve(null)
    : scopeIds.length === 0
      ? Promise.resolve({ total: 0, tested: 0, untested: [] })
      : (async () => {
          const names = await query<{ name: string }>(
            `SELECT f.name FROM features f WHERE f.is_active = true AND f.id = ANY($2)
               AND NOT EXISTS (SELECT 1 FROM test_sessions s WHERE s.feature_id = f.id AND s.test_cycle = $1)
             ORDER BY f.name`,
            [cycle, scopeIds],
          );
          const total = scopeIds.length;
          return { total, tested: total - names.length, untested: names.map((r) => r.name) };
        })();

  const d = scoped("s", isKetua, userId, cycle, 2, project);
  const dailyPromise = query<{ day: string; n: string }>(
    `SELECT s.tested_at::text AS day, count(*)::text AS n FROM test_sessions s
      WHERE s.tested_at >= $1::date ${d.cond}
      GROUP BY s.tested_at`,
    [startDate, ...d.vals],
  );

  const g = scoped("s", isKetua, userId, cycle, 2, project);
  const distPromise = query<{ result: string; n: string }>(
    `SELECT s.result, count(*)::text AS n FROM test_sessions s
      WHERE date_trunc('month', s.tested_at) = date_trunc('month', $1::date) ${g.cond}
      GROUP BY s.result`,
    [month, ...g.vals],
  );

  const perFeaturePromise = cycle
    ? query<{ id: number; name: string; count: string; last_result: string | null }>(
        `SELECT f.id, f.name,
                (SELECT count(*)::text FROM test_sessions s WHERE s.feature_id = f.id AND s.test_cycle = $1 ${
                  project
                    ? "AND s.test_cycle IN (SELECT name FROM test_cycles WHERE project_name = $2)"
                    : ""
                }) AS count,
                (SELECT s2.result FROM test_sessions s2 WHERE s2.feature_id = f.id AND s2.test_cycle = $1 ${
                  project
                    ? "AND s2.test_cycle IN (SELECT name FROM test_cycles WHERE project_name = $2)"
                    : ""
                } ORDER BY s2.tested_at DESC, s2.id DESC LIMIT 1) AS last_result
           FROM features f WHERE f.is_active = true ${
             project
               ? "AND (f.is_universal OR EXISTS (SELECT 1 FROM feature_projects fp JOIN projects p ON p.id = fp.project_id WHERE fp.feature_id = f.id AND p.name = $2))"
               : ""
           }
           ORDER BY (SELECT count(*) FROM test_sessions s WHERE s.feature_id = f.id AND s.test_cycle = $1) DESC
           LIMIT 10`,
        project ? [cycle, project] : [cycle],
      )
    : query<{ id: number; name: string; count: string; last_result: string | null }>(
        `SELECT f.id, f.name,
                (SELECT count(*)::text FROM test_sessions s WHERE s.feature_id = f.id ${
                  project
                    ? "AND s.test_cycle IN (SELECT name FROM test_cycles WHERE project_name = $1)"
                    : ""
                }) AS count,
                (SELECT s2.result FROM test_sessions s2 WHERE s2.feature_id = f.id ${
                  project
                    ? "AND s2.test_cycle IN (SELECT name FROM test_cycles WHERE project_name = $1)"
                    : ""
                } ORDER BY s2.tested_at DESC, s2.id DESC LIMIT 1) AS last_result
           FROM features f WHERE f.is_active = true ${
             project
               ? "AND (f.is_universal OR EXISTS (SELECT 1 FROM feature_projects fp JOIN projects p ON p.id = fp.project_id WHERE fp.feature_id = f.id AND p.name = $1))"
               : ""
           }
           ORDER BY (SELECT count(*) FROM test_sessions s WHERE s.feature_id = f.id) DESC
           LIMIT 10`,
        project ? [project] : [],
      );

  // ===== Tugas Saya =====
  const taskVals: unknown[] = [userId];
  const taskParam = (value: unknown) => {
    taskVals.push(value);
    return `$${taskVals.length}`;
  };
  let taskWhere = "";
  if (project)
    taskWhere += ` AND (f.is_universal OR EXISTS (SELECT 1 FROM feature_projects fp JOIN projects p ON p.id = fp.project_id WHERE fp.feature_id = f.id AND p.name = ${taskParam(project)}))`;
  if (cycle) {
    taskWhere += ` AND NOT EXISTS (
      SELECT 1 FROM test_sessions s
       WHERE s.feature_id = f.id AND s.user_id = $1 AND s.test_cycle = ${taskParam(cycle)}
    )`;
  } else {
    taskWhere += ` AND NOT EXISTS (
      SELECT 1 FROM test_sessions s
       WHERE s.feature_id = f.id AND s.user_id = $1
    )`;
  }
  if (cycle && scopeIds.length > 0) {
    taskWhere += ` AND f.id = ANY(${taskParam(scopeIds)})`;
  }

  const untestedFeaturesPromise = query<{ id: number; name: string }>(
    `SELECT f.id, f.name FROM features f
      WHERE f.is_active = true ${taskWhere}
      ORDER BY f.name LIMIT 20`,
    taskVals,
  );

  const myPendingPromise = query<{
    id: number;
    feature_name: string;
    expires_at: string;
    expired: boolean;
  }>(
    `SELECT r.id, f.name AS feature_name, r.expires_at::text AS expires_at,
            (r.expires_at <= now()) AS expired
       FROM retest_requests r
       JOIN features f ON f.id = r.feature_id
      WHERE r.user_id=$1 AND r.status='pending'
        ${project ? "AND (f.is_universal OR EXISTS (SELECT 1 FROM feature_projects fp JOIN projects p ON p.id = fp.project_id WHERE fp.feature_id = f.id AND p.name = $2))" : ""}
      ORDER BY r.created_at DESC LIMIT 10`,
    project ? [userId, project] : [userId],
  );

  const readyPromise = queryOne<{ n: string }>(
    `SELECT count(*)::text AS n FROM retest_approvals ra
       JOIN features f ON f.id = ra.feature_id
      WHERE ra.requested_by=$1 AND ra.used_at IS NULL
        AND (ra.expires_at IS NULL OR ra.expires_at > now())
        ${project ? "AND (f.is_universal OR EXISTS (SELECT 1 FROM feature_projects fp JOIN projects p ON p.id = fp.project_id WHERE fp.feature_id = f.id AND p.name = $2))" : ""}`,
    project ? [userId, project] : [userId],
  );

  const defectVals: unknown[] = [];
  let defectScope = "";
  if (cycle && scopeIds.length > 0) {
    defectVals.push(scopeIds);
    defectScope += ` AND d.feature_id = ANY($${defectVals.length})`;
  }
  if (project) {
    defectVals.push(project);
    defectScope += ` AND d.session_id IN (SELECT s2.id FROM test_sessions s2 JOIN test_cycles tc2 ON tc2.name = s2.test_cycle WHERE tc2.project_name = $${defectVals.length})`;
  }
  const openDefectsPromise = query<{
    id: number;
    feature_id: number;
    feature_name: string;
    status: string;
    severity: string | null;
  }>(
    `SELECT d.id, d.feature_id, f.name AS feature_name, d.status, d.severity
       FROM defects d JOIN features f ON f.id = d.feature_id
      WHERE d.status IN ('open','reopened','fixed') ${defectScope}
      ORDER BY CASE d.severity WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 ELSE 3 END,
               d.created_at DESC
      LIMIT 10`,
    defectVals,
  );

  // Gelombang 2: sisa query, semuanya paralel.
  const [
    untested,
    scope,
    daily,
    dist,
    perFeature,
    untestedFeatures,
    myPendingRequests,
    ready,
    openDefects,
  ] = await Promise.all([
    untestedPromise,
    scopePromise,
    dailyPromise,
    distPromise,
    perFeaturePromise,
    untestedFeaturesPromise,
    myPendingPromise,
    readyPromise,
    openDefectsPromise,
  ]);

  const byDate = new Map(daily.map((r) => [r.day, Number(r.n)]));
  const labels: string[] = [];
  const values: number[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const iso = addDays(today, -i);
    labels.push(dayMonthLabel(iso));
    values.push(byDate.get(iso) ?? 0);
  }

  const distribution = { pass: 0, fail: 0 };
  for (const r of dist) {
    if (r.result === "pass" || r.result === "fail") {
      distribution[r.result] = Number(r.n);
    }
  }

  return {
    range,
    cycle,
    project,
    brief: scopeInfo.brief,
    scope,
    myTasks: {
      untestedFeatures,
      myPendingRequests,
      readyApprovals: Number(ready?.n ?? 0),
      openDefects,
    },
    summary: {
      total_bulan_ini: total,
      fitur_belum_diuji: Number(untested?.n ?? 0),
      permohonan_pending: Number(pending?.n ?? 0),
      pass_bulan_ini: pass,
      fail_bulan_ini: failBug,
    },
    daily: { labels, values },
    distribution,
    perFeature,
  };
}
