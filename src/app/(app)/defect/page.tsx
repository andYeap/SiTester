import { redirect } from "next/navigation";

import DefectView from "@/components/defects/DefectView";
import { getSessionUser } from "@/lib/auth";
import { parsePositiveInt } from "@/lib/validation";

export default async function DefectPage({
  searchParams,
}: {
  searchParams: Promise<{ feature_id?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const parsedFeatureId = sp.feature_id ? parsePositiveInt(sp.feature_id) : null;

  return (
    <DefectView
      isKetua={user.role === "ketua_tim"}
      userId={user.id}
      initialFeatureId={parsedFeatureId ? String(parsedFeatureId) : ""}
    />
  );
}
