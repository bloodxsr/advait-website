import * as oauth from "oauth4webapi";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { oauthAccounts, users } from "@/db/schema";

export type OAuthProvider = "google" | "github" | "microsoft";

export type OAuthIdentity = {
  provider: OAuthProvider;
  providerAccountId: string;
  email: string;
  emailVerified: boolean;
  name: string;
};

type ProviderCredentials = {
  clientId: string;
  clientSecret: string;
};

const metadataCache = new Map<string, Promise<oauth.AuthorizationServer>>();

export function isOAuthProvider(value: string): value is OAuthProvider {
  return value === "google" || value === "github" || value === "microsoft";
}

export function getProviderCredentials(provider: OAuthProvider): ProviderCredentials | null {
  const credentials = {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    },
    microsoft: {
      clientId: process.env.MICROSOFT_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
    },
  }[provider];

  if (!credentials.clientId || !credentials.clientSecret) return null;
  return { clientId: credentials.clientId, clientSecret: credentials.clientSecret };
}

export function getAuthBaseUrl(): URL {
  const authUrl = process.env.AUTH_URL;
  if (!authUrl) throw new Error("AUTH_URL_MISSING");
  const url = new URL(authUrl);
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username ||
    url.password
  ) {
    throw new Error("AUTH_URL_INVALID");
  }
  return url;
}

export function getOAuthRedirectUri(provider: OAuthProvider): string {
  return new URL(`/api/auth/callback/${provider}`, getAuthBaseUrl()).toString();
}

export function getGitHubAuthorizationServer(): oauth.AuthorizationServer {
  return {
    issuer: "https://github.com",
    authorization_endpoint: "https://github.com/login/oauth/authorize",
    token_endpoint: "https://github.com/login/oauth/access_token",
  };
}

export async function discoverGoogleAuthorizationServer(): Promise<oauth.AuthorizationServer> {
  return discoverAuthorizationServer("https://accounts.google.com");
}

export async function discoverMicrosoftAuthorizationServer(
  tenantId: string
): Promise<oauth.AuthorizationServer> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)) {
    throw new Error("INVALID_MICROSOFT_TENANT");
  }
  return discoverAuthorizationServer(`https://login.microsoftonline.com/${tenantId}/v2.0`);
}

async function discoverAuthorizationServer(issuerText: string) {
  const cached = metadataCache.get(issuerText);
  if (cached) return cached;

  const discovery = (async () => {
    const issuer = new URL(issuerText);
    const response = await oauth.discoveryRequest(issuer);
    return oauth.processDiscoveryResponse(issuer, response);
  })();
  metadataCache.set(issuerText, discovery);

  try {
    return await discovery;
  } catch (error) {
    metadataCache.delete(issuerText);
    throw error;
  }
}

export function getOAuthClient(clientId: string): oauth.Client {
  return { client_id: clientId };
}

function isEmail(value: unknown): value is string {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function getVerifiedGitHubEmail(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  const emails = value.filter(
    (item): item is { email: string; verified: true; primary?: boolean } =>
      typeof item === "object" &&
      item !== null &&
      "email" in item &&
      isEmail(item.email) &&
      "verified" in item &&
      item.verified === true
  );
  const selected = emails.find((item) => item.primary) ?? emails[0];
  return selected?.email.toLowerCase() ?? null;
}

export async function getOAuthUser(provider: OAuthProvider, accessToken: string) {
  if (provider === "github") {
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "Advait-Collective",
    };
    const [userResponse, emailsResponse] = await Promise.all([
      fetch("https://api.github.com/user", {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      }),
      fetch("https://api.github.com/user/emails", {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      }),
    ]);

    if (!userResponse.ok || !emailsResponse.ok) {
      throw new Error("GITHUB_PROFILE_REQUEST_FAILED");
    }

    const githubUser: unknown = await userResponse.json();
    const githubEmails: unknown = await emailsResponse.json();
    if (
      typeof githubUser !== "object" ||
      githubUser === null ||
      !("id" in githubUser) ||
      (typeof githubUser.id !== "number" && typeof githubUser.id !== "string")
    ) {
      throw new Error("GITHUB_PROFILE_INVALID");
    }

    const email = getVerifiedGitHubEmail(githubEmails);
    if (!email) throw new Error("VERIFIED_PROVIDER_EMAIL_MISSING");
    const name =
      "name" in githubUser && typeof githubUser.name === "string" && githubUser.name.trim()
        ? githubUser.name.trim()
        : "login" in githubUser && typeof githubUser.login === "string"
          ? githubUser.login
          : email.split("@")[0];

    return {
      provider,
      providerAccountId: String(githubUser.id),
      email,
      emailVerified: true,
      name,
    } satisfies OAuthIdentity;
  }

  throw new Error("OIDC_PROFILE_REQUIRES_VALIDATED_ID_TOKEN");
}

export async function findOrCreateOAuthUser(identity: OAuthIdentity) {
  return db.transaction(async (tx) => {
    const [existingAccount] = await tx
      .select({ user: users })
      .from(oauthAccounts)
      .innerJoin(users, eq(oauthAccounts.userId, users.id))
      .where(
        and(
          eq(oauthAccounts.provider, identity.provider),
          eq(oauthAccounts.providerAccountId, identity.providerAccountId)
        )
      )
      .limit(1);

    if (existingAccount) return { user: existingAccount.user, needsEmailVerification: false };

    const normalizedEmail = identity.email.toLowerCase();
    let [user] = await tx.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);

    if (!user) {
      const [created] = await tx
        .insert(users)
        .values({
          name: identity.name || normalizedEmail.split("@")[0],
          email: normalizedEmail,
          passwordHash: null,
          emailVerifiedAt: identity.emailVerified ? new Date() : null,
          role: "user",
          memberTags: ["non-advait-member"],
        })
        .onConflictDoNothing()
        .returning();
      user = created;
      if (!user) {
        [user] = await tx.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
      }
    } else if (identity.emailVerified && !user.emailVerifiedAt) {
      [user] = await tx
        .update(users)
        .set({ emailVerifiedAt: new Date() })
        .where(eq(users.id, user.id))
        .returning();
    }

    if (!user) throw new Error("OAUTH_USER_PERSISTENCE_FAILED");

    if (!identity.emailVerified) {
      return { user, needsEmailVerification: true };
    }

    await tx
      .insert(oauthAccounts)
      .values({
        userId: user.id,
        provider: identity.provider,
        providerAccountId: identity.providerAccountId,
      })
      .onConflictDoNothing();

    const [linkedAccount] = await tx
      .select({ userId: oauthAccounts.userId })
      .from(oauthAccounts)
      .where(
        and(
          eq(oauthAccounts.provider, identity.provider),
          eq(oauthAccounts.providerAccountId, identity.providerAccountId)
        )
      )
      .limit(1);

    if (!linkedAccount || linkedAccount.userId !== user.id) {
      throw new Error("OAUTH_ACCOUNT_ALREADY_LINKED");
    }

    return { user, needsEmailVerification: false };
  });
}
