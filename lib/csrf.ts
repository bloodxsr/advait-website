export function isTrustedMutationOrigin(
  request: Request,
  authUrl: string | undefined,
  isProduction: boolean
): boolean {
  const origin = request.headers.get("origin");
  if (!origin || request.headers.get("sec-fetch-site") === "cross-site") {
    return false;
  }

  try {
    const requestOrigin = new URL(origin).origin;
    const trustedOrigin = authUrl ? new URL(authUrl).origin : null;
    return (
      requestOrigin === trustedOrigin ||
      (!isProduction && requestOrigin === new URL(request.url).origin)
    );
  } catch {
    return false;
  }
}
