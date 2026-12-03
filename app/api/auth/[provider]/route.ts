import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import * as oauth from "oauth4webapi";
import {
  discoverGoogleAuthorizationServer,
  getAuthBaseUrl,
  getOAuthRedirectUri,
  getProviderCredentials,
  isOAuthProvider,
} from "@/lib/oauth-auth";

const COOKIE_AGE_SECONDS = 10 * 60;

function safeRedirectPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/dashboard";
  }
  return value;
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
  const credentials = getProviderCredentials(provider);
  if (!credentials) {
    return NextResponse.redirect(new URL("/login?auth=provider-unavailable", getAuthBaseUrl()));
  }

  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const codeVerifier = provider === "github" ? null : oauth.generateRandomCodeVerifier();
  let authorizationEndpoint: string;
  if (provider === "google") {
    const endpoint = (await discoverGoogleAuthorizationServer()).authorization_endpoint;
    if (!endpoint) throw new Error("GOOGLE_AUTHORIZATION_ENDPOINT_MISSING");
    authorizationEndpoint = endpoint;
  } else if (provider === "github") {
    authorizationEndpoint = "https://github.com/login/oauth/authorize";
  } else {
    authorizationEndpoint = "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
  }
  const url = new URL(authorizationEndpoint);

  url.searchParams.set("client_id", credentials.clientId);
  url.searchParams.set("redirect_uri", getOAuthRedirectUri(provider));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", state);

  if (provider === "github") {
    url.searchParams.set("scope", "read:user user:email");
  } else {
    const codeChallenge = await oauth.calculatePKCECodeChallenge(codeVerifier!);
    url.searchParams.set("code_challenge", codeChallenge);
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("nonce", nonce);
    url.searchParams.set("scope", "openid email profile");
  }

  const cookieStore = await cookies();
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: COOKIE_AGE_SECONDS,
  };
  cookieStore.set(`advait_oauth_${provider}_state`, state, cookieOptions);
  cookieStore.set(`advait_oauth_${provider}_nonce`, nonce, cookieOptions);
  cookieStore.set(
    `advait_oauth_${provider}_redirect`,
    safeRedirectPath(new URL(request.url).searchParams.get("redirect")),
    cookieOptions
  );
  if (codeVerifier) {
    cookieStore.set(`advait_oauth_${provider}_verifier`, codeVerifier, cookieOptions);
  }

  return NextResponse.redirect(url);
}
