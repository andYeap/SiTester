import { redirect } from "next/navigation";

import AiRunsView from "@/components/ai-runs/AiRunsView";
import { getSessionUser } from "@/lib/auth";

export default async function AiAntreanPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return <AiRunsView mode="queue" isKetua={user.role === "ketua_tim"} />;
}
