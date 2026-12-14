"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export type UserState = { error?: string; ok?: string } | null;

export async function createUser(_: UserState, form: FormData): Promise<UserState> {
  await requireAdmin();
  const name = String(form.get("name") || "").trim();
  const email = String(form.get("email") || "").trim().toLowerCase();
  const password = String(form.get("password") || "");
  const role = form.get("role") === "ADMIN" ? "ADMIN" : "STAFF";
  if (!name || !email) return { error: "Name and email are required" };
  if (password.length < 6) return { error: "Password must be at least 6 characters" };
  if (await prisma.user.findUnique({ where: { email } })) return { error: "A user with this email already exists" };
  await prisma.user.create({ data: { name, email, role, passwordHash: await bcrypt.hash(password, 10) } });
  revalidatePath("/users");
  return { ok: `Created ${name}` };
}

export async function toggleUser(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const u = await prisma.user.findUnique({ where: { id } });
  if (u) await prisma.user.update({ where: { id }, data: { active: !u.active } });
  revalidatePath("/users");
}

export async function resetPassword(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const password = String(form.get("password") || "");
  if (password.length >= 6) await prisma.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  revalidatePath("/users");
}

export async function deleteUser(form: FormData) {
  await requireAdmin();
  await prisma.user.delete({ where: { id: Number(form.get("id")) } });
  revalidatePath("/users");
}

export async function updateUser(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const name = String(form.get("name") || "").trim();
  const role = form.get("role") === "ADMIN" ? "ADMIN" : "STAFF";
  if (name) await prisma.user.update({ where: { id }, data: { name, role } });
  revalidatePath("/users");
}
