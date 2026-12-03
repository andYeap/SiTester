import { redirect } from "next/navigation";

import FeatureManager from "@/components/master/FeatureManager";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";

export default async function FiturPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [projects, features] = await Promise.all([
    query<{ id: number; name: string }>(
      `SELECT id, name FROM projects WHERE is_active = true ORDER BY name`,
    ),
    query<{
    id: number;
    name: string;
    description: string | null;
    is_universal: boolean;
    is_active: boolean;
    verified: boolean;
    creator_name: string | null;
    project_ids: number[];
    project_names: string[];
    test_count: number;
  }>(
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
      ORDER BY f.name`,
    ),
  ]);

  return <FeatureManager isKetua={user.role === "ketua_tim"} initialFeatures={features} initialProjects={projects} />;
}
