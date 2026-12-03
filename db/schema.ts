import {
  pgTable,
  text,
  timestamp,
  uuid,
  boolean,
  integer,
  jsonb,
  check,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// ── 01. Divisions ──────────────────────────────────────────
export const divisions = pgTable("divisions", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(), // RED, OPS, EVED, Creatives, GameVeda
  badge: text("badge").notNull(),
  desc: text("desc").notNull(),
  order: integer("order").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const divisionsRelations = relations(divisions, ({ many }) => ({
  users: many(users),
  projects: many(projects),
}));

// ── 02. Users & Members ────────────────────────────────────
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    role: text("role").default("user").notNull(), // 'user' | 'admin'
    tokenVersion: integer("token_version").default(0).notNull(),
    headline: text("headline"),
    year: text("year"), // e.g. "3rd Year"
    section: text("section"), // e.g. "Section B"
    department: text("department"), // e.g. "Computer Science & Engineering"
    bio: text("bio"),
    avatarUrl: text("avatar_url"),
    coverImageUrl: text("cover_image_url"),
    techStack: text("tech_stack").array().notNull().default([]), // text[]
    memberTags: text("member_tags").array().notNull().default([]),
    github: text("github"),
    linkedin: text("linkedin"),
    portfolio: text("portfolio"),
    divisionId: uuid("division_id").references(() => divisions.id, { onDelete: "set null" }),
    isDivisionLead: boolean("is_division_lead").default(false).notNull(),
    isLeader: boolean("is_leader").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("users_email_idx").on(table.email),
    index("users_division_idx").on(table.divisionId),
  ]
);

export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("oauth_accounts_provider_account_unique_idx").on(
      table.provider,
      table.providerAccountId
    ),
    index("oauth_accounts_user_idx").on(table.userId),
  ]
);

export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    provider: text("provider"),
    providerAccountId: text("provider_account_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("email_verification_tokens_user_idx").on(table.userId),
    index("email_verification_tokens_expiry_idx").on(table.expiresAt),
  ]
);

export const memberTagRequests = pgTable(
  "member_tag_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    tag: text("tag").notNull(),
    status: text("status").default("pending").notNull(),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check(
      "member_tag_requests_status_check",
      sql`${table.status} in ('pending', 'approved', 'rejected')`
    ),
    uniqueIndex("member_tag_requests_pending_unique_idx")
      .on(table.userId, table.tag)
      .where(sql`status = 'pending'`),
    index("member_tag_requests_status_created_idx").on(table.status, table.createdAt),
    index("member_tag_requests_user_idx").on(table.userId),
  ]
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    senderId: uuid("sender_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    recipientId: uuid("recipient_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (table) => [
    check("messages_no_self_send_check", sql`${table.senderId} <> ${table.recipientId}`),
    index("messages_sender_created_idx").on(table.senderId, table.createdAt),
    index("messages_recipient_created_idx").on(table.recipientId, table.createdAt),
  ]
);

export const messageBlocks = pgTable(
  "message_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    blockedUserId: uuid("blocked_user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check("message_blocks_no_self_block_check", sql`${table.userId} <> ${table.blockedUserId}`),
    uniqueIndex("message_blocks_user_blocked_unique_idx").on(table.userId, table.blockedUserId),
    index("message_blocks_blocked_user_idx").on(table.blockedUserId),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    kind: text("kind").notNull(), // 'submission' | 'social' | 'member-tag'
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href").notNull(),
    sourceType: text("source_type").notNull(),
    sourceId: uuid("source_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (table) => [
    check(
      "notifications_kind_check",
      sql`${table.kind} in ('submission', 'social', 'member-tag')`
    ),
    uniqueIndex("notifications_user_source_unique_idx")
      .on(table.userId, table.sourceType, table.sourceId),
    index("notifications_user_created_idx").on(table.userId, table.createdAt),
    index("notifications_user_unread_idx")
      .on(table.userId, table.createdAt)
      .where(sql`${table.readAt} is null`),
  ]
);

export const usersRelations = relations(users, ({ one, many }) => ({
  division: one(divisions, {
    fields: [users.divisionId],
    references: [divisions.id],
  }),
  profileSections: many(profileSections),
  posts: many(posts),
  projectMemberships: many(projectMembers),
  submittedResources: many(resources),
  pointsEntries: many(pointsEntries),
  sentMessages: many(messages, { relationName: "sentMessages" }),
  receivedMessages: many(messages, { relationName: "receivedMessages" }),
  notifications: many(notifications),
}));

export const adminRoleAudit = pgTable(
  "admin_role_audit",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    targetId: uuid("target_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: text("actor_email").notNull(),
    targetEmail: text("target_email").notNull(),
    previousRole: text("previous_role").notNull(),
    newRole: text("new_role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check(
      "admin_role_audit_previous_role_check",
      sql`${table.previousRole} in ('user', 'admin')`
    ),
    check(
      "admin_role_audit_new_role_check",
      sql`${table.newRole} in ('user', 'admin')`
    ),
    check(
      "admin_role_audit_role_change_check",
      sql`${table.previousRole} <> ${table.newRole}`
    ),
    index("admin_role_audit_created_idx").on(table.createdAt),
  ]
);

export const adminPromotionCodes = pgTable(
  "admin_promotion_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    targetId: uuid("target_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("admin_promotion_codes_actor_target_idx").on(table.actorId, table.targetId),
    index("admin_promotion_codes_expiry_idx").on(table.expiresAt),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    requestIp: text("request_ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("audit_logs_actor_created_idx").on(table.actorId, table.createdAt),
    index("audit_logs_target_created_idx").on(table.targetType, table.targetId, table.createdAt),
  ]
);

export const messagesRelations = relations(messages, ({ one }) => ({
  sender: one(users, {
    fields: [messages.senderId],
    references: [users.id],
    relationName: "sentMessages",
  }),
  recipient: one(users, {
    fields: [messages.recipientId],
    references: [users.id],
    relationName: "receivedMessages",
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));

// ── 03. Profile Sections ───────────────────────────────────
export const profileSections = pgTable(
  "profile_sections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    type: text("type").notNull(), // 'about' | 'projects' | 'research' | 'certificates' | 'blog'
    title: text("title").notNull(),
    content: jsonb("content").notNull(), // flexible JSON data structure per type
    position: integer("position").default(0).notNull(),
    visible: boolean("visible").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("profile_sections_user_pos_idx").on(table.userId, table.position),
  ]
);

export const profileSectionsRelations = relations(profileSections, ({ one }) => ({
  user: one(users, {
    fields: [profileSections.userId],
    references: [users.id],
  }),
}));

// ── 04. Subtopics (Categories) ─────────────────────────────
export const subtopics = pgTable(
  "subtopics",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    scope: text("scope").notNull(), // 'post' | 'project'
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("subtopics_scope_name_idx").on(table.scope, table.name),
  ]
);

export const subtopicsRelations = relations(subtopics, ({ many }) => ({
  posts: many(posts),
  projects: many(projects),
}));

// ── 05. Posts (Hall of Flames) ─────────────────────────────
export const posts = pgTable(
  "posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt"),
    bodyMd: text("body_md").notNull(), // Markdown body
    coverImageUrl: text("cover_image_url"),
    subtopicId: uuid("subtopic_id").references(() => subtopics.id, { onDelete: "set null" }),
    authorId: uuid("author_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    status: text("status").default("pending").notNull(), // 'pending' | 'approved' | 'rejected'
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewNote: text("review_note"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    readTime: text("read_time").default("5 min read"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("posts_status_created_idx").on(table.status, table.createdAt),
    index("posts_subtopic_created_idx").on(table.subtopicId, table.createdAt),
    index("posts_author_idx").on(table.authorId),
  ]
);

export const postsRelations = relations(posts, ({ one }) => ({
  author: one(users, {
    fields: [posts.authorId],
    references: [users.id],
  }),
  reviewer: one(users, {
    fields: [posts.reviewedBy],
    references: [users.id],
  }),
  subtopic: one(subtopics, {
    fields: [posts.subtopicId],
    references: [subtopics.id],
  }),
}));

// ── 06. Projects ───────────────────────────────────────────
export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    type: text("type").notNull(), // 'open_source' | 'individual' | 'group'
    link: text("link").notNull(),
    subtopicId: uuid("subtopic_id").references(() => subtopics.id, { onDelete: "set null" }),
    divisionId: uuid("division_id").references(() => divisions.id, { onDelete: "set null" }),
    leadId: uuid("lead_id").references(() => users.id, { onDelete: "set null" }),
    status: text("status").default("pending").notNull(), // 'pending' | 'approved' | 'rejected'
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewNote: text("review_note"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("projects_status_created_idx").on(table.status, table.createdAt),
    index("projects_type_created_idx").on(table.type, table.createdAt),
    index("projects_division_idx").on(table.divisionId),
  ]
);

export const projectsRelations = relations(projects, ({ one, many }) => ({
  subtopic: one(subtopics, {
    fields: [projects.subtopicId],
    references: [subtopics.id],
  }),
  division: one(divisions, {
    fields: [projects.divisionId],
    references: [divisions.id],
  }),
  lead: one(users, {
    fields: [projects.leadId],
    references: [users.id],
  }),
  reviewer: one(users, {
    fields: [projects.reviewedBy],
    references: [users.id],
  }),
  members: many(projectMembers),
}));

export const projectMembers = pgTable(
  "project_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    role: text("role").default("Contributor").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("project_members_unique_idx").on(table.projectId, table.userId),
    index("project_members_user_idx").on(table.userId),
  ]
);

export const projectMembersRelations = relations(projectMembers, ({ one }) => ({
  project: one(projects, {
    fields: [projectMembers.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [projectMembers.userId],
    references: [users.id],
  }),
}));

// ── 07. Educational Resources ──────────────────────────────
export const resources = pgTable(
  "resources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    link: text("link").notNull(),
    category: text("category").default("General").notNull(),
    tags: text("tags").array().notNull().default([]), // text[]
    status: text("status").default("pending").notNull(), // 'pending' | 'approved' | 'rejected'
    submittedBy: uuid("submitted_by")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewNote: text("review_note"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("resources_status_created_idx").on(table.status, table.createdAt),
    index("resources_submitted_by_idx").on(table.submittedBy),
  ]
);

export const resourcesRelations = relations(resources, ({ one }) => ({
  submitter: one(users, {
    fields: [resources.submittedBy],
    references: [users.id],
  }),
  reviewer: one(users, {
    fields: [resources.reviewedBy],
    references: [users.id],
  }),
}));

// ── 08. Research Papers ────────────────────────────────────
export const papers = pgTable("papers", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  abstract: text("abstract"),
  url: text("url").notNull(),
  authors: text("authors").notNull(),
  venue: text("venue"),
  tags: text("tags").array().notNull().default([]),
  date: text("date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ── 09. Events & News ──────────────────────────────────────
export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    kind: text("kind").default("event").notNull(), // 'event' | 'news' | 'salon'
    imageUrl: text("image_url"),
    registrationUrl: text("registration_url"),
    location: text("location"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    status: text("status").default("upcoming").notNull(), // 'upcoming' | 'completed' | 'cancelled'
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("events_kind_starts_idx").on(table.kind, table.startsAt),
  ]
);

// ── 10. Social Links ───────────────────────────────────────
export const socialLinks = pgTable("social_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  platform: text("platform").notNull().unique(), // instagram, github, twitter, discord, youtube, etc.
  title: text("title").notNull(),
  url: text("url").notNull(),
  order: integer("order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ── 11. Points Entries (Ledger) ────────────────────────────
export const pointsEntries = pgTable(
  "points_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    points: integer("points").notNull(),
    reason: text("reason").notNull(),
    sourceType: text("source_type").notNull(), // 'project' | 'post' | 'resource' | 'admin' | 'hackathon'
    sourceId: text("source_id"), // e.g. project_id, post_id, resource_id
    awardedBy: uuid("awarded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("points_entries_user_idx").on(table.userId),
    uniqueIndex("points_entries_source_unique_idx").on(
      table.userId,
      table.sourceType,
      table.sourceId
    ),
  ]
);

export const pointsEntriesRelations = relations(pointsEntries, ({ one }) => ({
  user: one(users, {
    fields: [pointsEntries.userId],
    references: [users.id],
  }),
}));

// ── 12. Advait Social Posts & Photo Galleries ───────────────
export const socialPosts = pgTable(
  "social_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    caption: text("caption"),
    type: text("type").default("photo").notNull(), // 'photo' | 'gallery' | 'news'
    imageUrls: text("image_urls").array().notNull().default([]),
    divisionId: uuid("division_id").references(() => divisions.id, { onDelete: "set null" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("social_posts_created_idx").on(table.createdAt),
    index("social_posts_division_idx").on(table.divisionId),
  ]
);

export const socialPostsRelations = relations(socialPosts, ({ one }) => ({
  division: one(divisions, {
    fields: [socialPosts.divisionId],
    references: [divisions.id],
  }),
  author: one(users, {
    fields: [socialPosts.authorId],
    references: [users.id],
  }),
}));
