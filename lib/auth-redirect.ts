export type AuthRole = "user" | "admin";

export function getSafeRedirectTarget(requestedRedirect: string | null): string {
  if (
    !requestedRedirect ||
    !requestedRedirect.startsWith("/") ||
    requestedRedirect.startsWith("//") ||
    requestedRedirect.includes("\\")
  ) {
    return "/dashboard";
  }
  return requestedRedirect;
}

export function getPostLoginRedirect(
  role: AuthRole,
  requestedRedirect: string | null
): string {
  const target = getSafeRedirectTarget(requestedRedirect);
  if (role === "admin" && target === "/dashboard") {
    return "/admin";
  }
  if (role === "user" && target === "/admin") {
    return "/dashboard";
  }
  return target;
}
