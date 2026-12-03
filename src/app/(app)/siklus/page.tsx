import { redirect } from "next/navigation";

import CycleManager from "@/components/master/CycleManager";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";

export default async function SiklusPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "ketua_tim") redirect("/dashboard");

  const cycles = await query<{
    id: number;
    name: string;
    description: string | null;
    brief: string | null;
    project_name: string | null;
    is_active: boolean;
    test_count: number;
    scope_count: number;
    feature_ids: number[] | null;
  }>(
    `SELECT c.id, c.name, c.description, c.brief, c.project_name, c.is_active,
            (SELECT count(*)::int FROM test_sessions s WHERE s.test_cycle = c.name) AS test_count,
            (SELECT count(*)::int FROM cycle_features cf WHERE cf.cycle_id = c.id) AS scope_count,
            (SELECT coalesce(array_agg(cf.feature_id), '{}') FROM cycle_features cf WHERE cf.cycle_id = c.id) AS feature_ids
       FROM test_cycles c ORDER BY c.name`,
  );

  const features = await query<{
    id: number;
    name: string;
    is_universal: boolean;
    projects: string[];
  }>(
    `SELECT f.id, f.name, f.is_universal,
            coalesce((
              SELECT array_agg(p.name ORDER BY p.name)
                FROM feature_projects fp JOIN projects p ON p.id = fp.project_id
               WHERE fp.feature_id = f.id
            ), '{}') AS projects
       FROM features f WHERE f.is_active = true ORDER BY f.name`,
  );

  const projects = await query<{ name: string }>(
    `SELECT name FROM projects ORDER BY name`,
  );

  return (
    <CycleManager
      initialCycles={cycles.map((c) => ({ ...c, feature_ids: c.feature_ids ?? [] }))}
      initialFeatures={features}
      projects={projects.map((p) => p.name)}
    />
  );
}
