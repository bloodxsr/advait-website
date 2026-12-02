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

type RequestableMemberTag = (typeof MEMBER_TAG_OPTIONS)[number]["value"];
export type MemberTag = RequestableMemberTag | keyof typeof LEGACY_MEMBER_TAG_LABELS;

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
  if (Object.prototype.hasOwnProperty.call(LEGACY_MEMBER_TAG_LABELS, value)) {
    return LEGACY_MEMBER_TAG_LABELS[value as keyof typeof LEGACY_MEMBER_TAG_LABELS];
  }
  return value;
}

export function isMemberTag(value: string): value is MemberTag {
  return (
    MEMBER_TAG_OPTIONS.some((option) => option.value === value) ||
    Object.prototype.hasOwnProperty.call(LEGACY_MEMBER_TAG_LABELS, value)
  );
}
