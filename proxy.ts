import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { isTrustedMutationOrigin } from "@/lib/csrf";

const authSecret = process.env.AUTH_SECRET;

if (!authSecret || new TextEncoder().encode(authSecret).length < 32) {
  throw new Error("AUTH_SECRET must contain at least 32 bytes of random data");
}

const SECRET_KEY = new TextEncoder().encode(authSecret);
const SESSION_ISSUER = "advait-collective";
const SESSION_AUDIENCE = "advait-web";

function isAllowedMutationOrigin(request: NextRequest): boolean {
  return isTrustedMutationOrigin(
    request,
    process.env.AUTH_URL,
    process.env.NODE_ENV === "production"
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/") || pathname === "/api") {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
      // This form is reached through a high-entropy, single-use token delivered
      // to the account email. Some mail clients and browsers omit Origin on the
      // confirmation form POST, so conventional Origin CSRF checks reject it.
      const isTokenProtectedEmailConfirmation =
        pathname === "/api/auth/verify" && request.method === "POST";
      if (!isTokenProtectedEmailConfirmation && !isAllowedMutationOrigin(request)) {
        return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
      }

      const contentType = request.headers.get("content-type")?.split(";")[0].trim();
      const isLogoutWithoutBody =
        pathname === "/api/auth/logout" && request.method === "POST";
      const expectedContentType = pathname === "/api/uploads"
        ? "multipart/form-data"
        : pathname === "/api/auth/verify"
          ? "application/x-www-form-urlencoded"
          : "application/json";
      if (
        request.method !== "DELETE" &&
        !isLogoutWithoutBody &&
        contentType !== expectedContentType
      ) {
        return NextResponse.json({ error: "Unsupported request content type" }, { status: 415 });
      }
    }
    return NextResponse.next();
  }

  const isProtectedPage =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/events") ||
    pathname.startsWith("/social") ||
    pathname.startsWith("/messages") ||
    pathname.startsWith("/publish");

  if (!isProtectedPage) {
    return NextResponse.next();
  }

  const token = request.cookies.get("advait_session")?.value;

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const { payload } = await jwtVerify(token, SECRET_KEY, {
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
    });
    const role = payload.role;

    if (typeof payload.userId !== "string" || (role !== "user" && role !== "admin")) {
      throw new Error("Invalid session claims");
    }

    return NextResponse.next();
  } catch {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", `${pathname}${request.nextUrl.search}`);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete("advait_session");
    response.cookies.delete("advait_session_active");
    response.cookies.delete("advait_name");
    response.cookies.delete("advait_role");
    return response;
  }
}

export const config = {
  matcher: [
    "/api/:path*",
    "/dashboard/:path*",
    "/admin/:path*",
    "/events/:path*",
    "/social/:path*",
    "/messages/:path*",
    "/publish/:path*",
  ],
};
