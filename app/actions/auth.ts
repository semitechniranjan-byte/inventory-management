"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSessionToken, SESSION_COOKIE, type Session } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export async function login(_: unknown, form: FormData) {
  const email = String(form.get("email") || "").trim().toLowerCase();
  const password = String(form.get("password") || "");
  let session: Session | null = null;

  // 1) owner account from environment variables (always admin)
  const envEmail = (process.env.ADMIN_EMAIL || "").toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD || "";
  if (envEmail && envPass && email === envEmail && password === envPass) {
    session = { email, name: "Owner", role: "ADMIN" };
  } else {
    // 2) staff / admin users created in the app
    const user = await prisma.user.findUnique({ where: { email } });
    if (user?.active && (await bcrypt.compare(password, user.passwordHash))) {
      session = { email, name: user.name, role: user.role === "ADMIN" ? "ADMIN" : "STAFF" };
    }
  }
  if (!session) return { error: "Invalid email or password", email };

  (await cookies()).set(SESSION_COOKIE, await createSessionToken(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  redirect(session.role === "STAFF" ? "/sales/new" : "/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export async function changeOwnPassword(_: unknown, form: FormData) {
  const s = await requireSession();
  const current = String(form.get("current") || "");
  const next = String(form.get("next") || "");
  if (next.length < 6) return { error: "New password must be at least 6 characters" };
  const user = await prisma.user.findUnique({ where: { email: s.email } });
  if (!user) return { error: "The owner password is set in the hosting environment variables (ADMIN_PASSWORD)." };
  if (!(await bcrypt.compare(current, user.passwordHash))) return { error: "Current password is wrong" };
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  return { ok: "Password changed" };
}
