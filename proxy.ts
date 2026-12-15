import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, staffCanOpen, verifySessionToken } from "@/lib/auth";

export async function proxy(req: NextRequest) {
  const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  const path = req.nextUrl.pathname;
  const isLogin = path === "/login";
  if (!session && !isLogin) {
    if (path.startsWith("/api/")) return new NextResponse("Unauthorized", { status: 401 });
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (session && isLogin) return NextResponse.redirect(new URL(session.role === "STAFF" ? "/sales/new" : "/", req.url));
  if (session?.role === "STAFF" && !path.startsWith("/api/") && !staffCanOpen(path)) {
    return NextResponse.redirect(new URL("/sales/new", req.url));
  }
  if (session?.role === "STAFF" && path.startsWith("/api/") && !staffCanOpen(path)) return new NextResponse("Forbidden", { status: 403 });
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|icon-192.png|icon-512.png|icon-maskable-512.png|apple-touch-icon.png|manifest.webmanifest|api/health).*)"],
};
