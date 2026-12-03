export type AdminRole = "user" | "admin";

interface AdminAccessIdentity {
  email: string;
  role: string;
  emailVerifiedAt: Date | null;
}

export function normalizeAdminOwnerEmail(email: string | undefined): string | null {
  const normalized = email?.trim().toLowerCase();
  return normalized || null;
}

export function canManageAdminAccess(
  user: AdminAccessIdentity,
  configuredOwnerEmail: string | undefined
): boolean {
  const ownerEmail = normalizeAdminOwnerEmail(configuredOwnerEmail);
  return Boolean(
    ownerEmail &&
      user.role === "admin" &&
      user.emailVerifiedAt &&
      user.email.trim().toLowerCase() === ownerEmail
  );
}

export function getAdminRoleChangeError(
  actorId: string,
  targetId: string,
  currentRole: string,
  nextRole: AdminRole,
  targetEmailVerified: boolean
): string | null {
  if (actorId === targetId) {
    return "You cannot change your own admin access.";
  }
  if (currentRole === nextRole) {
    return `This account already has the ${nextRole} role.`;
  }
  if (currentRole !== "user" && currentRole !== "admin") {
    return "This account has an unsupported role.";
  }
  if (nextRole === "admin" && !targetEmailVerified) {
    return "TARGET_EMAIL_UNVERIFIED";
  }
  return null;
}
