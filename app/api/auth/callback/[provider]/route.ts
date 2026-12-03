import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import * as oauth from "oauth4webapi";
import { getPostLoginRedirect } from "@/lib/auth-redirect";
import { setSessionCookies } from "@/lib/auth";
import {
  discoverGoogleAuthorizationServer,
  findOrCreateOAuthUser,
  getAuthBaseUrl,
  getGitHubAuthorizationServer,
  getOAuthClient,
  getOAuthRedirectUri,
  getProviderCredentials,
  getOAuthUser,
  isOAuthProvider,
  type OAuthIdentity,
} from "@/lib/oauth-auth";

function getGoogleIdentityFromClaims(claims: oauth.IDToken): OAuthIdentity {
  if (typeof claims.sub !== "string" || !claims.sub) {
    throw new Error("PROVIDER_SUBJECT_MISSING");
  }

  const email = claims.email;
  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error("PROVIDER_EMAIL_MISSING");
  }
  if (claims.email_verified !== true) {
    throw new Error("PROVIDER_EMAIL_UNVERIFIED");
  }

  return {
    provider: "google",
    providerAccountId: claims.sub,
    email: email.toLowerCase(),
    emailVerified: true,
    name: typeof claims.name === "string" ? claims.name : email.split("@")[0],
  };
}

function clearFlowCookies(response: NextResponse, provider: string) {
  for (const suffix of ["state", "nonce", "verifier", "redirect"]) {
    response.cookies.delete(`advait_oauth_${provider}_${suffix}`);
  }
}

function loginRedirect(auth: string) {
  return NextResponse.redirect(new URL(`/login?auth=${encodeURIComponent(auth)}`, getAuthBaseUrl()));
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: providerParam } = await params;
  if (!isOAuthProvider(providerParam)) {
    return NextResponse.json({ error: "Unsupported identity provider" }, { status: 404 });
  }
  const provider = providerParam;

  let cookieStore: Awaited<ReturnType<typeof cookies>> | undefined;
  try {
    const credentials = getProviderCredentials(provider);
    if (!credentials) return loginRedirect("provider-unavailable");

    cookieStore = await cookies();
    const state = cookieStore.get(`advait_oauth_${provider}_state`)?.value;
    const nonce = cookieStore.get(`advait_oauth_${provider}_nonce`)?.value;
    const codeVerifier = cookieStore.get(`advait_oauth_${provider}_verifier`)?.value;
    const redirectPath =
      cookieStore.get(`advait_oauth_${provider}_redirect`)?.value ?? "/dashboard";
    if (!state || !nonce || (provider !== "github" && !codeVerifier)) {
      const response = loginRedirect("provider-failed");
      clearFlowCookies(response, provider);
      return response;
    }

    const callbackUrl = new URL(request.url);
    let authorizationServer: oauth.AuthorizationServer;
    if (provider === "google") {
      authorizationServer = await discoverGoogleAuthorizationServer();
    } else {
      authorizationServer = getGitHubAuthorizationServer();
    }

    const client = getOAuthClient(credentials.clientId);
    const callbackParameters = oauth.validateAuthResponse(
      authorizationServer,
      client,
      callbackUrl,
      state
    );
    const tokenResponse = await oauth.authorizationCodeGrantRequest(
      authorizationServer,
      client,
      oauth.ClientSecretPost(credentials.clientSecret),
      callbackParameters,
      getOAuthRedirectUri(provider),
      codeVerifier ?? oauth.nopkce
    );
    const tokens = await oauth.processAuthorizationCodeResponse(
      authorizationServer,
      client,
      tokenResponse,
      provider === "github"
        ? {}
        : { expectedNonce: nonce, requireIdToken: true }
    );

    let identity: OAuthIdentity;
    if (provider === "github") {
      identity = await getOAuthUser(provider, tokens.access_token);
    } else {
      const claims = oauth.getValidatedIdTokenClaims(tokens);
      if (!claims) throw new Error("PROVIDER_ID_TOKEN_MISSING");
      identity = getGoogleIdentityFromClaims(claims);
    }

    const result = await findOrCreateOAuthUser(identity);
    const redirectTarget = getPostLoginRedirect(
      result.user.role === "admin" ? "admin" : "user",
      redirectPath
    );
    const response = NextResponse.redirect(new URL(redirectTarget, getAuthBaseUrl()));
    await setSessionCookies(response, {
      userId: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: result.user.role as "user" | "admin",
      tokenVersion: result.user.tokenVersion,
    });
    clearFlowCookies(response, provider);
    return response;
  } catch (error) {
    console.error(`OAuth callback failed for ${provider}:`, error);
    const response = loginRedirect("provider-failed");
    if (cookieStore) clearFlowCookies(response, provider);
    return response;
  }
}
