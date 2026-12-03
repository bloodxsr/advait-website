export const MEMBER_TAG_OPTIONS = [
  {
    value: "division-red",
    label: "RED — Research & Engineering",
    description: "Request the Research & Engineering department tag.",
  },
  {
    value: "division-ops",
    label: "OPS — Outreach",
    description: "Request the Outreach department tag.",
  },
  {
    value: "division-eved",
    label: "EVED — Events",
    description: "Request the Events department tag.",
  },
  {
    value: "division-creatives",
    label: "Creatives",
    description: "Request the Creative Team department tag.",
  },
  {
    value: "division-gameveda",
    label: "GameVeda",
    description: "Request the Game Development department tag.",
  },
] as const;

const LEGACY_MEMBER_TAG_LABELS = {
  "advait-member": "Advait Member",
  "non-advait-member": "Non-Advait Member",
  "open-source-builder": "Open Source Builder",
  "research-contributor": "Research Contributor",
  "technical-mentor": "Technical Mentor",
  "event-organizer": "Event Organizer",
  "design-contributor": "Design Contributor",
  "community-builder": "Community Builder",
} as const;

export const LEADERSHIP_TAG_OPTIONS = [
  { value: "lead-red", label: "RED Lead", divisionSlug: "RED" },
  { value: "lead-ops", label: "OPS Lead", divisionSlug: "OPS" },
  { value: "lead-eved", label: "EVED Lead", divisionSlug: "EVED" },
  { value: "lead-creatives", label: "Creatives Lead", divisionSlug: "Creatives" },
  { value: "lead-gameveda", label: "GameVeda Lead", divisionSlug: "GameVeda" },
  { value: "vice-president", label: "Vice President" },
  { value: "technical-lead", label: "Technical Lead" },
  { value: "club-leader", label: "Club Leader" },
] as const;

export type LeadershipTag = (typeof LEADERSHIP_TAG_OPTIONS)[number]["value"];

// These are intentionally not self-service assignments in the member admin UI.
// Technical Lead and Club Leader stay displayable for existing records, but are
// reserved for the deployment owner to manage directly.
export const ASSIGNABLE_LEADERSHIP_TAG_OPTIONS = LEADERSHIP_TAG_OPTIONS.filter(
  (option) => option.value !== "technical-lead" && option.value !== "club-leader"
);
export type AssignableLeadershipTag = (typeof ASSIGNABLE_LEADERSHIP_TAG_OPTIONS)[number]["value"];

type RequestableMemberTag = (typeof MEMBER_TAG_OPTIONS)[number]["value"];
export type MemberTag = RequestableMemberTag | keyof typeof LEGACY_MEMBER_TAG_LABELS | LeadershipTag;

export const MEMBERSHIP_TAGS = {
  nonAdvait: "non-advait-member",
} as const satisfies Record<string, MemberTag>;

export const DEPARTMENT_MEMBER_TAGS = [
  "division-red",
  "division-ops",
  "division-eved",
  "division-creatives",
  "division-gameveda",
] as const satisfies readonly MemberTag[];

const departmentMemberTags: ReadonlySet<string> = new Set(DEPARTMENT_MEMBER_TAGS);

export function addApprovedMemberTag(currentTags: string[], tag: MemberTag) {
  if (tag === "advait-member" || tag === MEMBERSHIP_TAGS.nonAdvait) {
    return currentTags.filter((currentTag) => currentTag !== tag);
  }

  const departmentAssignment = departmentMemberTags.has(tag);
  const nextTags = currentTags.filter((currentTag) => {
    if (currentTag === "advait-member") return false;
    return !departmentAssignment || currentTag !== MEMBERSHIP_TAGS.nonAdvait;
  });

  return nextTags.includes(tag) ? nextTags : [...nextTags, tag];
}

export function getDisplayMemberTags(tags: string[]) {
  const assignedTags = tags.filter((tag) => tag !== "advait-member");
  const departmentMember = isDepartmentMember(assignedTags);
  const displayTags = departmentMember
    ? assignedTags.filter((tag) => tag !== MEMBERSHIP_TAGS.nonAdvait)
    : assignedTags;

  return departmentMember ? [...displayTags, "advait-member"] : displayTags;
}

export function isDepartmentMember(tags: string[]) {
  return tags.some((tag) => departmentMemberTags.has(tag));
}

export const MEMBER_TAG_VALUES = MEMBER_TAG_OPTIONS.map(
  (option) => option.value
) as [RequestableMemberTag, ...RequestableMemberTag[]];

export function getMemberTagLabel(value: string) {
  const activeLabel = MEMBER_TAG_OPTIONS.find((option) => option.value === value)?.label;
  if (activeLabel) return activeLabel;
  const leadershipLabel = LEADERSHIP_TAG_OPTIONS.find((option) => option.value === value)?.label;
  if (leadershipLabel) return leadershipLabel;
  if (Object.prototype.hasOwnProperty.call(LEGACY_MEMBER_TAG_LABELS, value)) {
    return LEGACY_MEMBER_TAG_LABELS[value as keyof typeof LEGACY_MEMBER_TAG_LABELS];
  }
  return value;
}

export function isMemberTag(value: string): value is MemberTag {
  return (
    MEMBER_TAG_OPTIONS.some((option) => option.value === value) ||
    LEADERSHIP_TAG_OPTIONS.some((option) => option.value === value) ||
    Object.prototype.hasOwnProperty.call(LEGACY_MEMBER_TAG_LABELS, value)
  );
}
