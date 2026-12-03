import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import * as oauth from "oauth4webapi";
import { setSessionCookies } from "@/lib/auth";
import {
  isEmailDeliveryConfigured,
  sendEmailVerification,
} from "@/lib/email-verification";
import {
  discoverGoogleAuthorizationServer,
  discoverMicrosoftAuthorizationServer,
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

function getMicrosoftTenantId(issuer: string | null): string {
  if (!issuer) throw new Error("MICROSOFT_ISSUER_MISSING");
  const match = /^https:\/\/login\.microsoftonline\.com\/([0-9a-f-]{36})\/v2\.0$/i.exec(
    issuer
  );
  if (!match) throw new Error("MICROSOFT_ISSUER_INVALID");
  return match[1];
}

function getIdentityFromClaims(
  provider: "google" | "microsoft",
  claims: oauth.IDToken
): OAuthIdentity {
  if (typeof claims.sub !== "string" || !claims.sub) {
    throw new Error("PROVIDER_SUBJECT_MISSING");
  }

  if (provider === "google") {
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
      provider,
      providerAccountId: claims.sub,
      email: email.toLowerCase(),
      emailVerified: true,
      name: typeof claims.name === "string" ? claims.name : email.split("@")[0],
    };
  }

  const email =
    typeof claims.email === "string"
      ? claims.email
      : typeof claims.preferred_username === "string"
        ? claims.preferred_username
        : null;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("PROVIDER_EMAIL_MISSING");
  }

  return {
    provider,
    providerAccountId: claims.sub,
    email: email.toLowerCase(),
    emailVerified: false,
    name:
      typeof claims.name === "string" && claims.name.trim()
        ? claims.name.trim()
        : email.split("@")[0],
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
    } else if (provider === "github") {
      authorizationServer = getGitHubAuthorizationServer();
    } else {
      authorizationServer = await discoverMicrosoftAuthorizationServer(
        getMicrosoftTenantId(callbackUrl.searchParams.get("iss"))
      );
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
      identity = getIdentityFromClaims(provider, claims);
    }

    if (!identity.emailVerified && !isEmailDeliveryConfigured()) {
      const response = loginRedirect("verification-unavailable");
      clearFlowCookies(response, provider);
      return response;
    }

    const result = await findOrCreateOAuthUser(identity);
    if (result.needsEmailVerification) {
      try {
        await sendEmailVerification(result.user.id, result.user.email, {
          provider,
          providerAccountId: identity.providerAccountId,
        });
      } catch (error) {
        console.error("OAuth email verification could not be sent:", error);
        const response = loginRedirect("verification-unavailable");
        clearFlowCookies(response, provider);
        return response;
      }
      const response = loginRedirect("verification-sent");
      clearFlowCookies(response, provider);
      return response;
    }

    const response = NextResponse.redirect(
      new URL(
        redirectPath.startsWith("/") && !redirectPath.startsWith("//") ? redirectPath : "/dashboard",
        getAuthBaseUrl()
      )
    );
    await setSessionCookies(response, {
      userId: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: result.user.role as "user" | "admin",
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
