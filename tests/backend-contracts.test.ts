import { describe, expect, it } from "vitest";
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

describe("backend contracts", () => {
  it("bounds and normalizes pagination inputs", () => {
    expect(parseLimit("500")).toBe(100);
    expect(parseLimit("invalid")).toBe(50);
    expect(parseOffset("-1")).toBe(0);
    expect(parseOffset("20")).toBe(20);
  });

  it("accepts gallery posts with multiple image URLs", () => {
    const result = createSocialPostSchema.safeParse({
      title: "Launch gallery",
      type: "gallery",
      imageUrls: ["https://cdn.example.com/one.webp", "https://cdn.example.com/two.webp"],
    });

    expect(result.success).toBe(true);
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
    const result = updateProfileSchema.safeParse({
      name: "Updated Builder Name",
      github: "@builder",
      headline: "Systems builder",
      coverImageUrl: "https://cdn.example.com/profile-cover.webp",
    });

    expect(result.success).toBe(true);
    expect(updateProfileSchema.safeParse({ coverImageUrl: "" }).success).toBe(true);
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
});
