import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionToken } from "./auth";

export async function getSession() {
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function requireSession() {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

/** Use at the top of admin-only server actions. */
export async function requireAdmin() {
  const s = await requireSession();
  if (s.role !== "ADMIN") throw new Error("Only an admin can do this");
  return s;
}
