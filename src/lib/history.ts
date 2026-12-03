import { query } from "@/lib/db";
import { isIsoDate, isUuid } from "@/lib/validation";

export type SessionFilters = {
  dari?: string;
  sampai?: string;
  userId?: string;
  featureId?: string;
  result?: string;
  q?: string;
  cycle?: string;
  project?: string;
  ai?: string;
  aiCategory?: string;
  sort?: string;
};

const AI_CATEGORIES = ["fungsional", "ketahanan", "stress", "keamanan"];

const SORTS: Record<string, string> = {
  date_desc: "s.tested_at DESC, s.id DESC",
  date_asc: "s.tested_at ASC, s.id ASC",
  feature_asc: "f.name ASC, s.tested_at DESC, s.id DESC",
  feature_desc: "f.name DESC, s.tested_at DESC, s.id DESC",
  result_asc: "s.result ASC, s.tested_at DESC, s.id DESC",
  result_desc: "s.result DESC, s.tested_at DESC, s.id DESC",
  severity_desc:
    "CASE s.severity WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 ELSE 3 END ASC, s.tested_at DESC",
  severity_asc:
    "CASE s.severity WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 ELSE 3 END DESC, s.tested_at DESC",
};

export type SessionRow = {
  id: number;
  tested_at: string;
  result: string;
  severity: string | null;
  environment: string | null;
  expected: string | null;
  actual: string | null;
  notes: string | null;
  is_retest: boolean;
  tested_as_role: string;
  test_cycle: string | null;
  evidence_path: string | null;
  evidence_url: string | null;
  user_name: string;
  feature_name: string;
  approver_name: string | null;
};

export function parseSessionFilters(
  sp: URLSearchParams,
): { filters: SessionFilters } | { error: string } {
  const dari = sp.get("dari") ?? undefined;
  const sampai = sp.get("sampai") ?? undefined;
  const userId = sp.get("user_id") ?? undefined;
  const featureId = sp.get("feature_id") ?? undefined;
  const result = sp.get("result") ?? undefined;
  const q = sp.get("q")?.trim() || undefined;
  const cycle = sp.get("cycle")?.trim() || undefined;
  const project = sp.get("project")?.trim() || undefined;
  const ai = sp.get("ai")?.trim() || undefined;
  const aiCategory = sp.get("ai_category")?.trim() || undefined;
  const sort = sp.get("sort")?.trim() || undefined;

  if (dari && !isIsoDate(dari)) {
    return { error: "Filter tanggal 'dari' tidak valid (format YYYY-MM-DD)." };
  }
  if (sampai && !isIsoDate(sampai)) {
    return { error: "Filter tanggal 'sampai' tidak valid (format YYYY-MM-DD)." };
  }
  if (dari && sampai && dari > sampai) {
    return { error: "Rentang tanggal tidak valid: 'dari' melebihi 'sampai'." };
  }
  if (userId && !isUuid(userId)) {
    return { error: "Filter tester tidak valid." };
  }
  if (featureId && !/^\d+$/.test(featureId)) {
    return { error: "Filter fitur tidak valid." };
  }
  if (result && !["pass", "fail"].includes(result)) {
    return { error: "Filter hasil tidak valid." };
  }
  if (project && project.length > 100) {
    return { error: "Filter proyek tidak valid." };
  }
  if (ai && !["ai", "manual"].includes(ai)) {
    return { error: "Filter sumber AI tidak valid." };
  }
  if (aiCategory && !AI_CATEGORIES.includes(aiCategory)) {
    return { error: "Filter kategori AI tidak valid." };
  }

  return {
    filters: {
      dari,
      sampai,
      userId,
      featureId,
      result,
      q,
      cycle,
      project,
      ai,
      aiCategory,
      sort,
    },
  };
}

export async function getSessions(
  viewerId: string,
  isKetua: boolean,
  f: SessionFilters,
  paging: { limit?: number; offset?: number } = {},
): Promise<{ rows: SessionRow[]; total: number }> {
  const limit = Math.min(Math.max(paging.limit ?? 50, 1), 5000);
  const offset = Math.max(paging.offset ?? 0, 0);
  const conds: string[] = [];
  const vals: unknown[] = [];
  let i = 1;

  if (!isKetua) {
    conds.push(`s.user_id = $${i++}`);
    vals.push(viewerId);
  } else if (f.userId) {
    conds.push(`s.user_id = $${i++}`);
    vals.push(f.userId);
  }
  if (f.dari) {
    conds.push(`s.tested_at >= $${i++}`);
    vals.push(f.dari);
  }
  if (f.sampai) {
    conds.push(`s.tested_at <= $${i++}`);
    vals.push(f.sampai);
  }
  if (f.featureId) {
    conds.push(`s.feature_id = $${i++}`);
    vals.push(Number(f.featureId));
  }
  if (f.result && ["pass", "fail"].includes(f.result)) {
    conds.push(`s.result = $${i++}`);
    vals.push(f.result);
  }
  if (f.project) {
    conds.push(
      `EXISTS (SELECT 1 FROM test_cycles tc WHERE tc.name = s.test_cycle AND tc.project_name = $${i++})`,
    );
    vals.push(f.project);
  }
  if (f.ai === "ai") {
    conds.push(
      `EXISTS (SELECT 1 FROM ai_test_runs r WHERE r.confirmed_session_id = s.id)`,
    );
  } else if (f.ai === "manual") {
    conds.push(
      `NOT EXISTS (SELECT 1 FROM ai_test_runs r WHERE r.confirmed_session_id = s.id)`,
    );
  }
  if (f.aiCategory) {
    conds.push(
      `EXISTS (SELECT 1 FROM ai_test_runs r WHERE r.confirmed_session_id = s.id AND r.category = $${i++})`,
    );
    vals.push(f.aiCategory);
  }
  if (f.cycle) {
    conds.push(`s.test_cycle = $${i++}`);
    vals.push(f.cycle);
  }
  if (f.q) {
    conds.push(`(s.notes ILIKE $${i} OR f.name ILIKE $${i} OR u.name ILIKE $${i})`);
    vals.push(`%${f.q}%`);
    i++;
  }

  const where = conds.length > 0 ? `WHERE ${conds.join(" AND ")}` : "";
  const orderBy = SORTS[f.sort ?? ""] ?? SORTS.date_desc;
  const [rows, counted] = await Promise.all([
    query<SessionRow>(
      `SELECT s.id, s.tested_at::text AS tested_at, s.result, s.severity, s.environment,
              s.expected, s.actual, s.notes, s.is_retest, s.tested_as_role,
              s.test_cycle, s.evidence_path, s.evidence_url,
              u.name AS user_name, f.name AS feature_name,
              ap.name AS approver_name
         FROM test_sessions s
         JOIN users u ON u.id = s.user_id
         JOIN features f ON f.id = s.feature_id
         LEFT JOIN retest_approvals ra ON ra.id = s.retest_approval_id
         LEFT JOIN users ap ON ap.id = ra.approved_by
        ${where}
        ORDER BY ${orderBy}
        LIMIT ${limit} OFFSET ${offset}`,
      vals,
    ),
    query<{ n: string }>(
      `SELECT count(*)::text AS n FROM test_sessions s
         JOIN users u ON u.id = s.user_id
         JOIN features f ON f.id = s.feature_id
        ${where}`,
      vals,
    ),
  ]);
  return { rows, total: Number(counted[0].n) };
}
