import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { parseLimit, parseOffset } from "@/lib/query";
import { createSocialPostSchema } from "@/lib/validators/social-posts";
import { registerSchema } from "@/lib/validators/auth";
import { createMemberTagRequestSchema } from "@/lib/validators/member-tag-requests";
import { notificationActionSchema } from "@/lib/validators/notifications";
import {
  addApprovedMemberTag,
  getDisplayMemberTags,
  getMemberTagLabel,
} from "@/lib/member-tags";
import { updateProfileSchema } from "@/lib/validators/users";
import { getUserDisplayName } from "@/lib/user-display";
import { getEventDisplayStatus } from "@/lib/event-status";
import { isSocialChannelVisible } from "@/lib/social-channel-visibility";
import { getVerifiedGitHubEmail, isOAuthProvider } from "@/lib/oauth-auth";
import { getPostLoginRedirect, getSafeRedirectTarget } from "@/lib/auth-redirect";
import {
  contentStatusRequiresAdmin,
  parseContentStatus,
} from "@/lib/content-status";
import { isTrustedMutationOrigin } from "@/lib/csrf";
import {
  detectSupportedImage,
  sanitizeSupportedImage,
} from "@/lib/image-validation";
import {
  canManageAdminAccess,
  getAdminRoleChangeError,
  normalizeAdminOwnerEmail,
} from "@/lib/admin-access";
import { hasDivisionReviewAccess } from "@/lib/approval-access";

describe("backend contracts", () => {
  it("bounds and normalizes pagination inputs", () => {
    expect(parseLimit("500")).toBe(100);
    expect(parseLimit("invalid")).toBe(50);
    expect(parseOffset("-1")).toBe(0);
    expect(parseOffset("20")).toBe(20);
  });

  it("accepts gallery posts with multiple image URLs", () => {
    const previousStorageUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://advait-test.supabase.co";
    const result = createSocialPostSchema.safeParse({
      title: "Launch gallery",
      type: "gallery",
      imageUrls: [
        "https://advait-test.supabase.co/storage/v1/object/public/media/one.webp",
        "https://advait-test.supabase.co/storage/v1/object/public/media/two.webp",
      ],
    });
    if (previousStorageUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_URL = previousStorageUrl;
    }

    expect(result.success).toBe(true);
  });

  it("allows only approved content statuses to public callers", () => {
    expect(parseContentStatus(null)).toBe("approved");
    expect(parseContentStatus("all")).toBe("all");
    expect(parseContentStatus("unknown")).toBeNull();
    expect(contentStatusRequiresAdmin("approved")).toBe(false);
    expect(contentStatusRequiresAdmin("pending")).toBe(true);
    expect(contentStatusRequiresAdmin("all")).toBe(true);
  });

  it("rejects cross-site mutation origins and allows the configured origin", () => {
    const sameOrigin = new Request("https://advait.example/api/projects", {
      method: "POST",
      headers: { Origin: "https://advait.example" },
    });
    const crossOrigin = new Request("https://advait.example/api/projects", {
      method: "POST",
      headers: {
        Origin: "https://attacker.example",
        "Sec-Fetch-Site": "cross-site",
      },
    });

    expect(isTrustedMutationOrigin(sameOrigin, "https://advait.example", true)).toBe(true);
    expect(isTrustedMutationOrigin(crossOrigin, "https://advait.example", true)).toBe(false);
    expect(isTrustedMutationOrigin(sameOrigin, undefined, true)).toBe(false);
  });

  it("detects supported image types from file signatures", () => {
    expect(
      detectSupportedImage(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]))
    ).toEqual({ contentType: "image/jpeg", extension: "jpg" });
    expect(
      detectSupportedImage(
        Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      )
    ).toEqual({ contentType: "image/png", extension: "png" });
    expect(detectSupportedImage(Uint8Array.from([0x00, 0x01]))).toBeNull();
  });

  it("re-encodes supported images and rejects corrupt image payloads", async () => {
    const validPng = await sharp({
      create: {
        width: 1,
        height: 1,
        channels: 3,
        background: { r: 10, g: 20, b: 30 },
      },
    })
      .png()
      .toBuffer();
    const marker = Buffer.from("untrusted trailing payload");
    const sanitized = await sanitizeSupportedImage(
      Buffer.concat([validPng, marker]),
      "image/png"
    );

    expect(sanitized).not.toBeNull();
    expect(sanitized?.buffer.includes(marker)).toBe(false);
    const validJpeg = await sharp(validPng).jpeg().toBuffer();
    const validWebp = await sharp(validPng).webp().toBuffer();
    expect(await sanitizeSupportedImage(validJpeg, "image/jpeg")).not.toBeNull();
    expect(await sanitizeSupportedImage(validWebp, "image/webp")).not.toBeNull();
    expect(await sanitizeSupportedImage(validJpeg, "image/webp")).toBeNull();
    await expect(
      sanitizeSupportedImage(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        "image/png"
      )
    ).rejects.toThrow("INVALID_IMAGE");
  });

  it("keeps join metadata but does not assign a division during registration", () => {
    const result = registerSchema.safeParse({
      name: "Builder",
      email: "builder@example.com",
      password: "secure-password",
      github: "builder",
      divisionSlug: "RED",
      intentNote: "I ship systems.",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).not.toHaveProperty("divisionSlug");
    }
  });

  it("allows account registration without optional profile details", () => {
    const result = registerSchema.safeParse({
      name: "Builder",
      email: "builder@example.com",
      password: "secure-password",
    });
    expect(result.success).toBe(true);
  });

  it("uses only a verified GitHub email for social sign-in", () => {
    expect(
      getVerifiedGitHubEmail([
        { email: "private@example.com", primary: true, verified: false },
        { email: "verified@example.com", primary: false, verified: true },
      ])
    ).toBe("verified@example.com");
    expect(
      getVerifiedGitHubEmail([{ email: "unverified@example.com", primary: true, verified: false }])
    ).toBeNull();
    expect(getVerifiedGitHubEmail({ email: "not-an-email", verified: true })).toBeNull();
  });

  it("allows only Google and GitHub as OAuth providers", () => {
    expect(isOAuthProvider("google")).toBe(true);
    expect(isOAuthProvider("github")).toBe(true);
    expect(isOAuthProvider("microsoft")).toBe(false);
  });

  it("sends admins to the admin portal after any sign-in method", () => {
    expect(getPostLoginRedirect("admin", null)).toBe("/admin");
    expect(getPostLoginRedirect("admin", "/dashboard")).toBe("/admin");
    expect(getPostLoginRedirect("admin", "/events")).toBe("/events");
    expect(getPostLoginRedirect("user", "/admin")).toBe("/dashboard");
    expect(getSafeRedirectTarget("//example.com")).toBe("/dashboard");
  });

  it("limits admin role management to the configured verified admin owner", () => {
    const owner = {
      email: "Owner@Example.com",
      role: "admin",
      emailVerifiedAt: new Date("2026-01-01T00:00:00Z"),
    };

    expect(normalizeAdminOwnerEmail(" Owner@Example.com ")).toBe("owner@example.com");
    expect(canManageAdminAccess(owner, " owner@example.com ")).toBe(true);
    expect(canManageAdminAccess({ ...owner, role: "user" }, "owner@example.com")).toBe(false);
    expect(canManageAdminAccess({ ...owner, emailVerifiedAt: null }, "owner@example.com")).toBe(false);
    expect(canManageAdminAccess(owner, undefined)).toBe(false);
  });

  it("rejects self-targeted and unchanged admin role updates", () => {
    expect(getAdminRoleChangeError("owner-id", "owner-id", "admin", "user", true)).toContain("own");
    expect(getAdminRoleChangeError("owner-id", "member-id", "admin", "admin", true)).toContain("already");
    expect(getAdminRoleChangeError("owner-id", "member-id", "user", "admin", true)).toBeNull();
    expect(getAdminRoleChangeError("owner-id", "member-id", "user", "admin", false)).toBe(
      "TARGET_EMAIL_UNVERIFIED"
    );
    expect(getAdminRoleChangeError("owner-id", "member-id", "unexpected", "admin", true)).toContain("unsupported");
  });

  it("accepts only predefined member tag requests", () => {
    expect(
      createMemberTagRequestSchema.safeParse({ tag: "open-source-builder" }).success
    ).toBe(false);
    expect(
      createMemberTagRequestSchema.safeParse({ tag: "admin" }).success
    ).toBe(false);
    expect(
      createMemberTagRequestSchema.safeParse({ tag: "division-red" }).success
    ).toBe(true);
    expect(
      createMemberTagRequestSchema.safeParse({ tag: "advait-member" }).success
    ).toBe(false);
    expect(
      createMemberTagRequestSchema.safeParse({ tag: "non-advait-member" }).success
    ).toBe(false);
    expect(getMemberTagLabel("event-organizer")).toBe("Event Organizer");
  });

  it("allows marking one notification or the inbox as read", () => {
    expect(
      notificationActionSchema.safeParse({
        notificationId: "123e4567-e89b-12d3-a456-426614174000",
      }).success
    ).toBe(true);
    expect(notificationActionSchema.safeParse({ markAllRead: true }).success).toBe(true);
    expect(notificationActionSchema.safeParse({ markAllRead: false }).success).toBe(false);
  });

  it("keeps membership status tags mutually exclusive when an admin approves one", () => {
    expect(
      addApprovedMemberTag(["non-advait-member"], "division-red")
    ).toEqual(["division-red"]);
    expect(getDisplayMemberTags(["non-advait-member", "division-red"])).toEqual([
      "division-red",
      "advait-member",
    ]);
  });

  it("allows profile names and GitHub usernames to be saved", () => {
    const previousStorageUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://advait-test.supabase.co";
    const result = updateProfileSchema.safeParse({
      name: "Updated Builder Name",
      github: "@builder",
      headline: "Systems builder",
      coverImageUrl:
        "https://advait-test.supabase.co/storage/v1/object/public/media/profile-cover.webp",
    });

    expect(result.success).toBe(true);
    expect(updateProfileSchema.safeParse({ coverImageUrl: "" }).success).toBe(true);
    expect(
      updateProfileSchema.safeParse({
        avatarUrl: "https://tracking.example/avatar.webp",
      }).success
    ).toBe(false);
    if (previousStorageUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_URL = previousStorageUrl;
    }
  });

  it("shows the club leader name instead of the default admin placeholder", () => {
    expect(getUserDisplayName("Advait Administrator", "admin")).toBe("Aditya B. Ray");
    expect(getUserDisplayName("Real Admin Name", "admin")).toBe("Real Admin Name");
    expect(getUserDisplayName("Advait Administrator", "user")).toBe("Advait Administrator");
  });

  it("uses event dates to distinguish upcoming, live, and past events", () => {
    const now = Date.parse("2026-12-02T00:00:00Z");
    expect(
      getEventDisplayStatus({
        kind: "salon",
        status: "upcoming",
        startsAt: "2026-11-24T10:46:00.000Z",
      }, now)
    ).toBe("past");
    expect(
      getEventDisplayStatus({
        kind: "salon",
        status: "upcoming",
        startsAt: "2026-12-01T22:00:00.000Z",
        endsAt: "2026-12-01T23:00:00.000Z",
      }, now)
    ).toBe("past");
    expect(
      getEventDisplayStatus({
        kind: "workshop",
        status: "upcoming",
        startsAt: "2026-12-03T10:00:00.000Z",
      }, now)
    ).toBe("upcoming");
    expect(
      getEventDisplayStatus({
        kind: "meetup",
        status: "upcoming",
        startsAt: "2026-12-01T22:00:00.000Z",
        endsAt: "2026-12-02T02:00:00.000Z",
      }, now)
    ).toBe("live");
    expect(
      getEventDisplayStatus({
        kind: "news",
        status: "upcoming",
        startsAt: "2026-12-03T10:00:00.000Z",
      }, now)
    ).toBe("news");
  });

  it("hides removed social channels but keeps supported channels", () => {
    expect(isSocialChannelVisible("twitter", "X / Twitter")).toBe(false);
    expect(isSocialChannelVisible("youtube", "YouTube Channel")).toBe(false);
    expect(isSocialChannelVisible("newsletter", "Research Newsletter")).toBe(false);
    expect(isSocialChannelVisible("github", "GitHub Organization")).toBe(true);
  });

  it("lets admins review across all divisions regardless of lead tags", () => {
    expect(
      hasDivisionReviewAccess({ role: "admin", memberTags: ["lead-red"] }, "OPS")
    ).toBe(true);
    expect(
      hasDivisionReviewAccess({ role: "admin", memberTags: ["lead-red"] }, null)
    ).toBe(true);
    expect(
      hasDivisionReviewAccess({ role: "user", memberTags: ["lead-red"] }, "RED")
    ).toBe(true);
    expect(
      hasDivisionReviewAccess({ role: "user", memberTags: ["lead-red"] }, "OPS")
    ).toBe(false);
    expect(
      hasDivisionReviewAccess({ role: "user", memberTags: ["lead-red"] }, null)
    ).toBe(false);
  });
});
