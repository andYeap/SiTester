import { NextResponse } from "next/server";

import { getSessionUser, type SessionUser } from "@/lib/auth";

export function err(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

/** Error yang aman ditampilkan ke pengguna (beda dari error DB internal). */
export class UserError extends Error {
  constructor(
    message: string,
    readonly status = 422,
  ) {
    super(message);
    this.name = "UserError";
  }
}

export async function needUser(): Promise<SessionUser | null> {
  return getSessionUser();
}

export async function needKetua(): Promise<SessionUser | null> {
  const user = await getSessionUser();
  if (!user) return null;
  if (user.role !== "ketua_tim") return null;
  return user;
}

/** Bedakan 401 (belum login) vs 403 (bukan ketua tim). */
export async function authKetua(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) return { error: err("Unauthorized", 401) };
  if (user.role !== "ketua_tim") return { error: err("Forbidden", 403) };
  return { user };
}

export type { SessionUser };
