"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { getDivisionTheme, getPointsBadge } from "@/lib/division-theme";
import { getDisplayMemberTags, getMemberTagLabel } from "@/lib/member-tags";
import styles from "./builders.module.css";

interface Builder {
  id: string;
  rank: string;
  name: string;
  avatarUrl: string | null;
  handle: string;
  role: string;
  division: string | null;
  memberTags: string[];
  points: string;
  projectCount: number;
  badge: string;
  badgeTier: string;
  isAdmin: boolean;
}

interface LeaderboardEntry {
  id: string;
  rank: string;
  name: string;
  avatarUrl: string | null;
  github: string | null;
  headline: string | null;
  isLeader: boolean;
  isDivisionLead: boolean;
  divisionSlug: string | null;
  memberTags: string[];
  totalPoints: number;
  projectCount: number;
  role: string;
}

interface CriteriaRule {
  id: string;
  category: string;
  scope: string;
  standard: string;
  points: string;
  divisions: string[];
  multiplier?: string;
  type: "engineering" | "research" | "community";
}

interface TierThreshold {
  tier: string;
  pts: string;
  privileges: string;
  badge: string;
  count: string;
}

const CRITERIA_RULES: CriteriaRule[] = [
  {
    id: "ARCH-01",
    category: "Software & Tools",
    scope: "Build a useful new feature, tool, game, or shared project.",
    standard: "The work runs, tests pass, and two team leads review it.",
    points: "+150 – 300 pts",
    divisions: ["RED", "GameVeda"],
    multiplier: "Extra points for simple, self-contained tools",
    type: "engineering",
  },
  {
    id: "FEAT-02",
    category: "New Features",
    scope: "Add a feature or connect an existing tool to a new service.",
    standard: "The feature works, tests pass, and setup steps are clear.",
    points: "+80 – 150 pts",
    divisions: ["RED", "OPS", "GameVeda", "Creatives"],
    type: "engineering",
  },
  {
    id: "PERF-03",
    category: "Making Projects Faster",
    scope: "Improve loading speed, response time, or memory use.",
    standard: "Show before-and-after results with a test or measurement.",
    points: "+60 – 120 pts",
    divisions: ["RED", "GameVeda"],
    multiplier: "Extra points when results are measured",
    type: "engineering",
  },
  {
    id: "BUG-04",
    category: "Fixing Bugs & Safety Issues",
    scope: "Find and fix a bug or make a project safer to use.",
    standard: "Show the problem and confirm the fix with a test.",
    points: "+40 – 80 pts",
    divisions: ["ALL DIVISIONS"],
    type: "engineering",
  },
  {
    id: "RES-05",
    category: "Research & Learning",
    scope: "Write a research paper, study guide, or clear technical explainer.",
    standard: "A team member reviews it before it is published.",
    points: "+100 – 200 pts",
    divisions: ["RED", "Creatives"],
    multiplier: "Extra points for original research",
    type: "research",
  },
  {
    id: "SALON-06",
    category: "Events & Workshops",
    scope: "Host a Hacknight, workshop, talk, or help someone during an event.",
    standard: "The event takes place and attendees can share feedback.",
    points: "+75 – 120 pts",
    divisions: ["EVED", "RED"],
    type: "community",
  },
  {
    id: "OPS-07",
    category: "Keeping the Club Running",
    scope: "Improve how the club plans, shares information, or manages its tools.",
    standard: "The change is in use and the team knows how it works.",
    points: "+50 – 100 pts",
    divisions: ["OPS"],
    type: "community",
  },
  {
    id: "REV-08",
    category: "Helping Review Work",
    scope: "Give useful feedback on a project or research paper.",
    standard: "The feedback is clear, kind, and helps improve the work.",
    points: "+20 – 40 pts",
    divisions: ["ALL DIVISIONS"],
    type: "community",
  },
];

const TIER_THRESHOLDS: TierThreshold[] = [
  {
    tier: "TOP BUILDER",
    pts: "3,000+ PTS",
    privileges: "Help guide club plans and get early access to shared resources.",
    badge: "TIER 01",
    count: "Top 2% Builders",
  },
  {
    tier: "CORE MEMBER",
    pts: "2,000 – 2,999 PTS",
    privileges: "Help shape projects and apply for equipment or project support.",
    badge: "TIER 02",
    count: "Top 8% Builders",
  },
  {
    tier: "TEAM LEAD",
    pts: "1,500 – 1,999 PTS",
    privileges: "Review team work and help plan club events.",
    badge: "TIER 03",
    count: "Division Officers",
  },
  {
    tier: "ACTIVE MEMBER",
    pts: "500 – 1,499 PTS",
    privileges: "Showcase work in the Hall of Builders and try new projects early.",
    badge: "TIER 04",
    count: "Core Community",
  },
  {
    tier: "NEW BUILDER",
    pts: "100 – 499 PTS",
    privileges: "Get a first-contribution badge and join the project chat.",
    badge: "TIER 05",
    count: "New Entrants",
  },
];

const TAG_COLORS = [
  { color: "#fda4af", backgroundColor: "rgba(244, 63, 94, 0.12)", borderColor: "rgba(251, 113, 133, 0.35)" },
  { color: "#c4b5fd", backgroundColor: "rgba(139, 92, 246, 0.14)", borderColor: "rgba(167, 139, 250, 0.35)" },
  { color: "#86efac", backgroundColor: "rgba(34, 197, 94, 0.12)", borderColor: "rgba(74, 222, 128, 0.35)" },
  { color: "#fcd34d", backgroundColor: "rgba(245, 158, 11, 0.12)", borderColor: "rgba(251, 191, 36, 0.35)" },
  { color: "#7dd3fc", backgroundColor: "rgba(14, 165, 233, 0.12)", borderColor: "rgba(56, 189, 248, 0.35)" },
  { color: "#f0abfc", backgroundColor: "rgba(217, 70, 239, 0.12)", borderColor: "rgba(232, 121, 249, 0.35)" },
];

function getTagStyle(label: string) {
  const hash = Array.from(label).reduce(
    (value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
    0
  );
  return TAG_COLORS[hash % TAG_COLORS.length];
}

const POINT_TIER_STYLES: Record<string, { className: string; icon: string }> = {
  "Tier 1": { className: "tierOne", icon: "✦" },
  "Tier 2": { className: "tierTwo", icon: "✧" },
  "Tier 3": { className: "tierThree", icon: "◆" },
  "Tier 4": { className: "tierFour", icon: "◇" },
  "Tier 5": { className: "tierFive", icon: "●" },
  Starter: { className: "tierStarter", icon: "○" },
};

function getBuilderHandle(github: string | null, name: string) {
  if (github) {
    try {
      const value = github.startsWith("http")
        ? github
        : `https://github.com/${github.replace(/^@/, "")}`;
      const handle = new URL(value).pathname.split("/").filter(Boolean)[0];
      if (handle) return `@${handle}`;
    } catch {
    }
  }

  return `@${name.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}

export default function HallOfBuildersPage() {
  const [buildersList, setBuildersList] = useState<Builder[]>([]);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "cycle" | "prs">("all");
  const [criteriaFilter, setCriteriaFilter] = useState<
    "all" | "engineering" | "research" | "community"
  >("all");

  useEffect(() => {
    async function fetchLeaderboard() {
      try {
        const res = await fetch("/api/leaderboard");
        const data = await res.json();
        if (data.leaderboard && data.leaderboard.length > 0) {
          const mapped: Builder[] = (data.leaderboard as LeaderboardEntry[]).map((item) => {
            const pointsBadge = getPointsBadge(Number(item.totalPoints || 0));
            return {
              id: item.id,
              rank: item.rank.replace("#", ""),
              name: item.name,
              avatarUrl: item.avatarUrl || null,
              handle: getBuilderHandle(item.github, item.name),
              role: item.headline || (item.isLeader ? "Club leader" : item.isDivisionLead ? "Team lead" : "Member"),
              division: item.divisionSlug || null,
              memberTags: getDisplayMemberTags(item.memberTags || []).map(getMemberTagLabel),
              points: `${item.totalPoints.toLocaleString()} pts`,
              projectCount: item.projectCount || 0,
              badge: pointsBadge.label,
              badgeTier: pointsBadge.tier,
              isAdmin: item.role === "admin",
            };
          });
          setBuildersList(mapped);
        }
      } catch (err) {
        console.error("Failed to fetch live leaderboard:", err);
      }
    }
    fetchLeaderboard();
  }, []);

  const filteredBuilders = useMemo(() => {
    return buildersList.filter((b) => {
      const q = search.toLowerCase().trim();
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.handle.toLowerCase().includes(q) ||
        b.role.toLowerCase().includes(q) ||
        (b.division?.toLowerCase().includes(q) ?? false) ||
        b.memberTags.some((tag) => tag.toLowerCase().includes(q)) ||
        (b.isAdmin && "admin".includes(q))
      );
    });
  }, [buildersList, search]);

  const filteredCriteria = useMemo(() => {
    if (criteriaFilter === "all") return CRITERIA_RULES;
    return CRITERIA_RULES.filter((c) => c.type === criteriaFilter);
  }, [criteriaFilter]);

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        {/* ── 00. Monumental Swiss Header ─────────────────────────────────────── */}
        <header className={styles.header}>
          <div className={styles.headerTop}>
            <div className={styles.headerIndex}>
              <span>00</span>
              <span>MEMBER LEADERBOARD</span>
            </div>
            <div className={styles.headerMeta}>
              <span>MEMBER PROJECTS</span>
              <span>·</span>
              <span>POINTS &amp; CONTRIBUTIONS</span>
              <span>·</span>
            </div>
          </div>

          <div className={styles.titleRow}>
            <div className={styles.titleWrap}>
              <h1 className={styles.title}>HALL OF BUILDERS</h1>
              <span className={styles.registered}>®</span>
            </div>
          </div>

          <div className={styles.headerSummaryRow}>
            <div className={styles.summaryLeftCol}>
              <p className={styles.headerSummary}>
                <span className={styles.monoIndex}>{`{1}`}</span>
                Members earn points for projects, research, events, and helping each other.
                Browse the leaderboard to see what the community is working on.
              </p>
              <div className={styles.headerJumpWrap}>
                <a href="#criteria" className={styles.jumpCriteriaLink}>
                  How points work ↓
                </a>
              </div>
            </div>
            <div className={styles.statsRoster}>
              <div className={styles.statBox}>
                <span className={styles.statNum}>{buildersList.reduce((acc: number, b) => acc + b.projectCount, 0)}</span>
                <span className={styles.statLabel}>Project contributions</span>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statNum}>{buildersList.length}</span>
                <span className={styles.statLabel}>Builders</span>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statNum}>100%</span>
                <span className={styles.statLabel}>Reviewed</span>
              </div>
            </div>
          </div>
        </header>

        {/* ── 01. Search & Filter Controls ────────────────────────────────────── */}
        <section className={styles.controlsSection}>
          <div className={styles.controlsRow}>
            {/* Search Input */}
            <div className={styles.searchWrap}>
              <span className={styles.searchPrompt}>Search</span>
              <input
                type="text"
                placeholder="Search by member name, username, or division..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={styles.searchInput}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className={styles.clearSearchBtn}
                  aria-label="Clear filter"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className={styles.tabsRow} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "all"}
                onClick={() => setActiveTab("all")}
                className={`${styles.tabBtn} ${activeTab === "all" ? styles.tabBtnActive : ""
                  }`}
              >
                All Time
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "cycle"}
                onClick={() => setActiveTab("cycle")}
                className={`${styles.tabBtn} ${activeTab === "cycle" ? styles.tabBtnActive : ""
                  }`}
              >
                This cycle
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "prs"}
                onClick={() => setActiveTab("prs")}
                className={`${styles.tabBtn} ${activeTab === "prs" ? styles.tabBtnActive : ""
                  }`}
              >
                Contributions
              </button>
            </div>
          </div>
        </section>

        {/* ── 02. Builders Roster (Swiss Brutalist Leaderboard) ────────────────── */}
        <section className={styles.rosterSection} aria-label="Builders Leaderboard">
          {/* Table Header Bar */}
          <div className={styles.tableHeader}>
            <span className={styles.thRank}>RANK</span>
            <span className={styles.thBuilder}>MEMBER</span>
            <span className={styles.thMetrics}>POINTS &amp; CONTRIBUTIONS</span>
          </div>

          {/* Roster Rows */}
          <div className={styles.rosterList}>
            {filteredBuilders.length === 0 ? (
              <div className={styles.emptyState}>
                <span className={styles.emptyPrompt}>No results found</span>
                <p className={styles.emptyText}>
                  No builders match your query &quot;{search}&quot;.
                </p>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className={styles.resetBtn}
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              filteredBuilders.map((b) => (
                <article key={b.id} className={styles.builderRow}>
                  {/* Rank Column */}
                  <div className={styles.rankCol}>
                    <span className={styles.rankBadge}>#{b.rank}</span>
                    {parseInt(b.rank, 10) <= 3 && (
                      <span className={styles.podiumBadge}>TOP</span>
                    )}
                  </div>

                  {/* Builder Identity Column */}
                  <div className={styles.builderCol}>
                    <div className={styles.nameRow}>
                      <Link href={`/profile/${b.id}`} className={styles.builderAvatarLink}>
                        <span className={styles.builderAvatar}>
                          {b.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={b.avatarUrl} alt="" />
                          ) : (
                            b.name.split(" ").map((word) => word[0]).join("").slice(0, 2).toUpperCase()
                          )}
                        </span>
                      </Link>
                      <Link href={`/profile/${b.id}`} className={styles.builderName}>{b.name}</Link>
                      {b.isAdmin && <span className={styles.adminTag}>Admin</span>}
                      <span className={styles.handleTag} style={getTagStyle(b.handle)}>{b.handle}</span>
                      {b.division && <span
                        className={styles.divPill}
                        style={{
                          color: getDivisionTheme(b.division).accent,
                          borderColor: getDivisionTheme(b.division).border,
                          background: getDivisionTheme(b.division).soft,
                        }}
                      >
                        {b.division}
                      </span>}
                      {b.memberTags.map((tag) => (
                        <span key={tag} className={styles.memberTag} style={getTagStyle(tag)}>
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className={styles.roleSubtext}>{b.role}</span>
                    <div className={styles.builderActions}>
                      <Link href={`/profile/${b.id}`}>View profile</Link>
                      <Link href={`/messages?with=${b.id}`}>Message</Link>
                    </div>
                  </div>

                  {/* Points & Stats Column */}
                  <div className={styles.metricsCol}>
                    <span className={styles.pointsNumber}>{b.points}</span>
                    <span className={styles.prsNumber}>
                      {b.projectCount} projects
                    </span>
                    <span
                      className={`${styles.builderBadge} ${styles[POINT_TIER_STYLES[b.badgeTier]?.className || "tierStarter"]}`}
                      aria-label={`${b.badgeTier}: ${b.badge}`}
                      title={`${b.badgeTier}: ${b.badge}`}
                    >
                      <span className={styles.pointsTierIcon} aria-hidden="true">
                        {POINT_TIER_STYLES[b.badgeTier]?.icon || "○"}
                      </span>
                      <span>{b.badge}</span>
                      <span className={styles.pointsTierLabel}>{b.badgeTier}</span>
                    </span>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>

        {/* ── 03. Evaluation Criteria & Point Distribution Table ──────────────── */}
        <section
          className={styles.criteriaSection}
          id="criteria"
          aria-label="How points are earned"
        >
          <div className={styles.criteriaHeaderBlock}>
            <div className={styles.criteriaHeaderTop}>
              <div className={styles.criteriaIndex}>
                <span>03</span>
                <span>HOW POINTS ARE EARNED</span>
              </div>
              <span className={styles.criteriaDocId}>Points guide</span>
            </div>

            <div className={styles.criteriaTitleRow}>
              <h2 className={styles.criteriaTitle}>HOW POINTS ARE AWARDED</h2>
              <p className={styles.criteriaSubtitle}>
                Points recognize helpful work across all teams. The list below explains what kinds of
                contributions count and how members can earn them.
              </p>
            </div>

            {/* Criteria Category Filter Tabs */}
            <div className={styles.criteriaFilterTabs} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={criteriaFilter === "all"}
                onClick={() => setCriteriaFilter("all")}
                className={`${styles.filterPill} ${
                  criteriaFilter === "all" ? styles.filterPillActive : ""
                }`}
              >
                All Criteria
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={criteriaFilter === "engineering"}
                onClick={() => setCriteriaFilter("engineering")}
                className={`${styles.filterPill} ${
                  criteriaFilter === "engineering" ? styles.filterPillActive : ""
                }`}
              >
                Systems & Engineering
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={criteriaFilter === "research"}
                onClick={() => setCriteriaFilter("research")}
                className={`${styles.filterPill} ${
                  criteriaFilter === "research" ? styles.filterPillActive : ""
                }`}
              >
                Research & Papers
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={criteriaFilter === "community"}
                onClick={() => setCriteriaFilter("community")}
                className={`${styles.filterPill} ${
                  criteriaFilter === "community" ? styles.filterPillActive : ""
                }`}
              >
                Community & Events
              </button>
            </div>
          </div>

          {/* Table Container */}
          <div className={styles.tableWrap}>
            <table className={styles.criteriaTable}>
              <thead>
                <tr className={styles.critTheadRow}>
                  <th className={styles.thCode}>TYPE</th>
                  <th className={styles.thType}>WHAT COUNTS</th>
                  <th className={styles.thStandard}>REVIEW CHECK</th>
                  <th className={styles.thDiv}>TEAM</th>
                  <th className={styles.thPts}>POINTS</th>
                </tr>
              </thead>
              <tbody>
                {filteredCriteria.map((c) => (
                  <tr key={c.id} className={styles.critTableRow}>
                    <td className={styles.tdCode}>
                      <span className={styles.codeBadge}>{c.id}</span>
                    </td>
                    <td className={styles.tdType}>
                      <span className={styles.critCategoryTitle}>{c.category}</span>
                      <p className={styles.critScopeText}>{c.scope}</p>
                    </td>
                    <td className={styles.tdStandard}>
                      <span className={styles.standardText}>{c.standard}</span>
                      {c.multiplier && (
                        <span className={styles.multiplierPill}>
                          {c.multiplier}
                        </span>
                      )}
                    </td>
                    <td className={styles.tdDiv}>
                      <div className={styles.divBadgeList}>
                        {c.divisions.map((d) => (
                          <span key={d} className={styles.divTag} style={getTagStyle(d)}>
                            {d}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className={styles.tdPts}>
                      <span className={styles.pointsPill}>{c.points}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tier Thresholds & Rank Hierarchy Cards */}
          <div className={styles.tiersContainer}>
            <div className={styles.tiersHeader}>
              <div className={styles.tiersIndexRow}>
                <span className={styles.tiersIndex}>03.1</span>
                <span className={styles.tiersIndexLabel}>POINTS LEVELS</span>
              </div>
              <h3 className={styles.tiersHeading}>WHAT EACH LEVEL MEANS</h3>
            </div>
            <div className={styles.tiersGrid}>
              {TIER_THRESHOLDS.map((t) => (
                <div key={t.badge} className={styles.tierCard}>
                  <div className={styles.tierTop}>
                    <span className={styles.tierBadgeTag}>{t.badge}</span>
                    <span className={styles.tierPtsVal}>{t.pts}</span>
                  </div>
                  <h4 className={styles.tierTitle}>{t.tier}</h4>
                  <p className={styles.tierPrivileges}>{t.privileges}</p>
                  <div className={styles.tierFooter}>
                    <span className={styles.tierCountTag}>{t.count}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 04. Verification Workflow & Submit PR Dispatch ──────────────────── */}
        <section className={styles.infoSection}>
          <div className={styles.infoCard}>
            <div className={styles.infoLeft}>
              <div className={styles.infoIndex}>
                <span>04</span>
                <span>HOW TO EARN POINTS</span>
              </div>
              <h3 className={styles.infoHeading}>
                Share your work with the team.
              </h3>
              <p className={styles.infoDesc}>
                Share a project, research, event, or review with the community. Team leads
                check contributions before points are added to the leaderboard.
              </p>
            </div>

            <div className={styles.infoRight}>
              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                className={styles.submitPrBtn}
              >
                <span>Share your work</span>
                <span>↗</span>
              </a>
              <Link href="/projects" className={styles.exploreProjectsBtn}>
                Explore projects →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
