import { NextResponse } from "next/server";

import { err, needUser } from "@/lib/api";
import { query } from "@/lib/db";

const STATUSES = ["open", "fixed", "verified", "closed", "reopened"];
const SEVERITIES = ["low", "medium", "high"];

export async function GET(request: Request) {
  const user = await needUser();
  if (!user) return err("Unauthorized", 401);

  const sp = new URL(request.url).searchParams;
  const status = sp.get("status");
  const featureId = sp.get("feature_id");
  const project = sp.get("project")?.trim() || "";
  const cycle = sp.get("cycle")?.trim() || "";
  const severity = sp.get("severity");
  const q = sp.get("q")?.trim().slice(0, 100) || "";

  const conds: string[] = [];
  const vals: unknown[] = [];
  let i = 1;
  if (status && STATUSES.includes(status)) {
    conds.push(`d.status = $${i++}`);
    vals.push(status);
  }
  if (featureId && /^\d+$/.test(featureId)) {
    conds.push(`d.feature_id = $${i++}`);
    vals.push(Number(featureId));
  }
  if (project) {
    conds.push(
      `d.session_id IN (SELECT s2.id FROM test_sessions s2 JOIN test_cycles tc2 ON tc2.name = s2.test_cycle WHERE tc2.project_name = $${i++})`,
    );
    vals.push(project);
  }
  if (cycle) {
    conds.push(`s.test_cycle = $${i++}`);
    vals.push(cycle);
  }
  if (severity && SEVERITIES.includes(severity)) {
    conds.push(`d.severity = $${i++}`);
    vals.push(severity);
  }
  if (q) {
    const pattern = `%${q}%`;
    conds.push(
      `(d.title ILIKE $${i} OR f.name ILIKE $${i} OR coalesce(d.assignee,'') ILIKE $${i})`,
    );
    vals.push(pattern);
    i++;
  }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";

  const rows = await query(
    `SELECT d.id, d.feature_id, d.session_id, d.title, d.severity, d.status,
            d.assignee, d.fix_reference, d.note, d.created_by,
            d.created_at, d.verified_at,
            f.name AS feature_name, tc.project_name,
            s.test_cycle,
            c.name AS creator_name,
            v.name AS verifier_name
       FROM defects d
       JOIN features f ON f.id = d.feature_id
       LEFT JOIN test_sessions s ON s.id = d.session_id
       LEFT JOIN test_cycles tc ON tc.name = s.test_cycle
       LEFT JOIN users c ON c.id = d.created_by
       LEFT JOIN users v ON v.id = d.verified_by
      ${where}
      ORDER BY CASE d.status WHEN 'open' THEN 0 WHEN 'reopened' THEN 1 WHEN 'fixed' THEN 2 WHEN 'verified' THEN 3 ELSE 4 END,
               CASE d.severity WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 ELSE 3 END,
               d.created_at DESC
      LIMIT 200`,
    vals,
  );

  return NextResponse.json({ defects: rows });
}
