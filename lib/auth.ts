import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "inv_session";

export type Role = "ADMIN" | "STAFF";
export type Session = { email: string; name: string; role: Role };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return new TextEncoder().encode(s);
}

export async function createSessionToken(s: Session) {
  return new SignJWT({ ...s })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
}

export async function verifySessionToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return {
      email: String(payload.email),
      name: String(payload.name ?? payload.email),
      role: payload.role === "STAFF" ? "STAFF" : "ADMIN",
    };
  } catch {
    return null;
  }
}

/** Pages staff members may open. Everything else is admin-only. */
const STAFF_PATHS = [/^\/sales(\/.*)?$/, /^\/quotations(\/.*)?$/, /^\/dues$/, /^\/closing$/, /^\/api\/products\/\d+\/photo$/, /^\/stock$/, /^\/products$/, /^\/alerts$/, /^\/customers$/, /^\/account$/];
export function staffCanOpen(path: string) {
  return STAFF_PATHS.some((r) => r.test(path));
}
