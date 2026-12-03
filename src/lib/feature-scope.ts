import { queryOne } from "@/lib/db";

/** Fitur universal selalu boleh; fitur terbatas hanya di proyek siklusnya. */
export async function featureAvailableForCycle(
  featureId: number,
  cycle: string | null,
): Promise<boolean> {
  if (!cycle) return true;
  const row = await queryOne<{ ok: boolean }>(
    `SELECT (f.is_universal OR c.project_name IS NULL OR EXISTS (
              SELECT 1 FROM feature_projects fp
              JOIN projects p ON p.id = fp.project_id
             WHERE fp.feature_id = f.id AND p.name = c.project_name
            )) AS ok
       FROM features f
       LEFT JOIN test_cycles c ON c.name = $2
      WHERE f.id = $1`,
    [featureId, cycle],
  );
  return row?.ok ?? false;
}
