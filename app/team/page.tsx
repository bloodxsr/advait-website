"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getDivisionTheme } from "@/lib/division-theme";
import styles from "./team.module.css";

interface DivisionLeader {
  id: string;
  profileId?: string;
  name: string;
  initials: string;
  role: string;
  divisionCode: string;
  divisionName: string;
  yearDept: string;
  desc: string;
  image: string;
  quote: string;
  deliverable: string;
  num: string;
}

interface TeamMember {
  id: string;
  name: string;
  role: "user" | "admin";
  year: string | null;
  department: string | null;
  bio: string | null;
  avatarUrl: string | null;
  memberTags: string[];
  divisionSlug: string | null;
  isDivisionLead: boolean;
  isLeader: boolean;
}

interface TeamDivision {
  id: string;
  name: string;
  slug: string;
  desc: string;
}

const VP_AND_TECH_LEAD = [
  {
    id: "vice-president",
    name: "Vice President",
    role: "Vice President",
    desc: "Helps teams work together and keeps club activities moving.",
    quote: "A good team makes room for everyone to contribute.",
    image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "tech-lead",
    name: "Aarav",
    role: "Tech Lead",
    desc: "Created and maintains the Advait website and its core features.",
    quote: "Keep it simple, make it useful, and keep it working.",
    image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80",
  },
];

const DIVISION_DESCRIPTIONS: Record<string, { what: string; not: string }> = {
  RED: {
    what: "Builds software, explores new technology, and works on research projects.",
    not: "Outreach, event planning, visual design, or game production.",
  },
  OPS: {
    what: "Connects with partners, shares club news, and welcomes new members.",
    not: "Building software, running research projects, or making games.",
  },
  EVED: {
    what: "Plans Hacknights, workshops, talks, meetups, and project launches.",
    not: "Everyday software work or the club's visual design.",
  },
  Creatives: {
    what: "Creates the club's look, social posts, posters, photos, and stories.",
    not: "Building software, making games, or running research projects.",
  },
  GameVeda: {
    what: "Makes games, simulations, 3D projects, and other interactive experiences.",
    not: "Club promotion, event planning, or general outreach.",
  },
};

const CLUB_LEADER = {
  id: "",
  profileId: undefined as string | undefined,
  name: "Aditya B. Ray",
  isAdmin: true,
  initials: "AB",
  role: "Club Leader",
  titleBadge: "CLUB LEADER",
  yearDept: "Club leader",
  term: "Club leadership",
  bio: "Helps the club stay focused, support its members, and turn ideas into useful projects.",
  quote: "The best work happens when people build together.",
  image:
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80",
  oversight: ["RED", "OPS", "EVED", "Creatives", "GameVeda"],
};

const DIVISION_LEADERS: DivisionLeader[] = [
  {
    id: "lead-red",
    num: "01",
    name: "Devin Reyes",
    initials: "DR",
    role: "Division Lead",
    divisionCode: "RED",
    divisionName: "Research & Engineering Division",
    yearDept: "Year 3 · Computer Science & Engineering",
    desc: "Builds software and tries new ideas through hands-on projects.",
    quote: "Learn by making something real.",
    deliverable: "Current RED project",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "lead-ops",
    num: "02",
    name: "Ananya Sharma",
    initials: "AS",
    role: "Division Lead",
    divisionCode: "OPS",
    divisionName: "Outreach, PR & Sponsorships",
    yearDept: "Year 3 · Information Technology",
    desc: "Builds partnerships and helps more people discover the club.",
    quote: "Good connections help good ideas travel.",
    deliverable: "Current OPS project",
    image:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "lead-eved",
    num: "03",
    name: "Rohan Mehta",
    initials: "RM",
    role: "Division Lead",
    divisionCode: "EVED",
    divisionName: "Events & Ventures Execution Division",
    yearDept: "Year 4 · Electronics & Communication",
    desc: "Brings people together for Hacknights, workshops, and talks.",
    quote: "Make time to meet, share, and try things.",
    deliverable: "Current EVED project",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "lead-creatives",
    num: "04",
    name: "Isha Verma",
    initials: "IV",
    role: "Division Lead",
    divisionCode: "Creatives",
    divisionName: "Creatives & Social Media",
    yearDept: "Year 3 · Media Informatics & Design",
    desc: "Shapes the club's visual style and shares what members are making.",
    quote: "Good design makes ideas easier to understand.",
    deliverable: "Current Creatives project",
    image:
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "lead-gameveda",
    num: "05",
    name: "Vikramaditya Bose",
    initials: "VB",
    role: "Division Lead",
    divisionCode: "GameVeda",
    divisionName: "Game Development Division",
    yearDept: "Year 3 · Computer Science & Engineering",
    desc: "Creates games and interactive projects for people to explore.",
    quote: "Play is another way to learn.",
    deliverable: "Current GameVeda project",
    image:
      "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=600&q=80",
  },
];

function TeamAvatar({
  src,
  alt,
  initials,
  className,
}: {
  src?: string;
  alt: string;
  initials: string;
  className: string;
}) {
  const [hasError, setHasError] = useState(false);

  return (
    <div className={className}>
      {src && !hasError ? (
        <img
          src={src}
          alt={alt}
          className={styles.avatarImg}
          onError={() => setHasError(true)}
          loading="lazy"
        />
      ) : (
        <span className={styles.fallbackInitials}>{initials}</span>
      )}
    </div>
  );
}

export default function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [divisionsList, setDivisionsList] = useState<TeamDivision[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        const [memRes, divRes] = await Promise.all([
          fetch("/api/members"),
          fetch("/api/divisions"),
        ]);
        const memData = await memRes.json();
        const divData = await divRes.json();

        if (memData.members) setMembers(memData.members);
        if (divData.divisions) setDivisionsList(divData.divisions);
      } catch (err) {
        console.error("Failed to load team data:", err);
      }
    }
    loadData();
  }, []);

  // Leadership assignments are the source of truth. Legacy flags keep old data visible.
  const dbLeader = members.find((m) => m.memberTags.includes("club-leader"))
    ?? members.find((m) => m.isLeader)
    ?? members.find((m) => m.role === "admin");
  const leaderObj = dbLeader
    ? {
        id: dbLeader.id,
        profileId: dbLeader.id,
        name: dbLeader.name,
        initials: dbLeader.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase(),
        role: "Club Leader",
        titleBadge: "CLUB LEADER",
        yearDept: `${dbLeader.year || "Term"} · ${dbLeader.department || "AI & Distributed Systems"}`,
        term: "Club leadership",
        bio: dbLeader.bio || CLUB_LEADER.bio,
        quote: dbLeader.bio || CLUB_LEADER.quote,
        isAdmin: dbLeader.role === "admin",
        image: dbLeader.avatarUrl || "",
        oversight: ["RED", "OPS", "EVED", "Creatives", "GameVeda"],
      }
    : CLUB_LEADER;

  const executiveRoles = VP_AND_TECH_LEAD.map((placeholder) => {
    const leadershipTag = placeholder.id === "vice-president" ? "vice-president" : "technical-lead";
    const member = members.find((candidate) => candidate.memberTags.includes(leadershipTag));

    return {
      ...placeholder,
      profileId: member?.id,
      name: member?.name || placeholder.name,
      initials: member
        ? member.name.split(" ").map((word) => word[0]).join("").slice(0, 2).toUpperCase()
        : placeholder.id === "vice-president" ? "VP" : "TL",
      yearDept: member
        ? `${member.year || "Advait"} · ${member.department || "Leadership"}`
        : "Appointment pending",
      desc: member?.bio || placeholder.desc,
      quote: member?.bio || placeholder.quote,
      image: member?.avatarUrl || "",
    };
  });

  // Build division leaders: assignment tags are preferred, then legacy lead flags.
  const leadersList = divisionsList.length > 0
    ? divisionsList.map((div, i) => {
        const leadUser = members.find((m) => m.memberTags.includes(`lead-${div.slug.toLowerCase()}`))
          ?? members.find((m) => m.divisionSlug === div.slug && m.isDivisionLead);
        return {
          id: div.id,
          profileId: leadUser?.id,
          num: String(i + 1).padStart(2, "0"),
          name: leadUser ? leadUser.name : `Lead · ${div.slug}`,
          initials: leadUser
            ? leadUser.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()
            : div.slug.slice(0, 2).toUpperCase(),
          role: "Division Lead",
          divisionCode: div.slug,
          divisionName: div.name,
          yearDept: leadUser?.year ? `${leadUser.year} · ${leadUser.department || "Member"}` : "Division lead",
          desc: div.desc,
          quote: leadUser?.bio || DIVISION_LEADERS[i % DIVISION_LEADERS.length]?.quote || "",
          deliverable: `${div.slug} project`,
          image: leadUser?.avatarUrl || DIVISION_LEADERS[i % DIVISION_LEADERS.length]?.image || "",
        };
      })
    : DIVISION_LEADERS;
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        {/* ── 00. Monumental Swiss Header ─────────────────────────────────────── */}
        <header className={styles.header}>
          <div className={styles.headerTop}>
            <div className={styles.headerIndex}>
              <span>00</span>
              <span>OUR TEAM</span>
            </div>
            <div className={styles.headerMeta}>
              <span>·</span>
              <span>5 TEAMS</span>
              <span>·</span>
              <span>WORKING TOGETHER</span>
            </div>
          </div>

          <div className={styles.titleRow}>
            <div className={styles.titleWrap}>
              <h1 className={styles.title}>OUR TEAM</h1>
            </div>
          </div>

          <div className={styles.headerSummaryRow}>
            <div className={styles.statsRoster}>
              <div className={styles.statBox}>
                <span className={styles.statNum}>{leaderObj.profileId ? "01" : "—"}</span>
                <span className={styles.statLabel}>Club Leader</span>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statNum}>{String(leadersList.filter((leader) => leader.profileId).length).padStart(2, "0")}</span>
                <span className={styles.statLabel}>Division Leads</span>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statNum}>{members.length || "—"}</span>
                <span className={styles.statLabel}>Active Contributors</span>
              </div>
            </div>
          </div>
        </header>

        {/* ── 01. Club Leader Dossier ─────────────────────────────────────────── */}
        <section className={styles.section} aria-label="Executive Stewardship">
          <div className={styles.sectionHeader}>
            <div className={styles.sectionIndex}>
              <span>01</span>
              <span>CLUB LEADER</span>
            </div>
            <span className={styles.sectionMeta}>
              Leads the club and supports every team
            </span>
          </div>

          <div className={styles.leaderCard}>
            <div className={styles.leaderMedia}>
              <TeamAvatar
                src={leaderObj.image}
                alt={leaderObj.name}
                initials={leaderObj.initials}
                className={styles.leaderAvatar}
              />
              <div className={styles.mediaMeta}>
                <span className={styles.mediaTag}>Club leader</span>
                <span className={styles.mediaStatus}>Current team</span>
              </div>
            </div>

            <div className={styles.leaderInfo}>
              <div className={styles.leaderHeader}>
                <div>
                  <div className={styles.badgeRow}>
                    <span className={styles.roleBadge}>
                      {leaderObj.titleBadge}
                    </span>
                    <span className={styles.termBadge}>{leaderObj.term}</span>
                  </div>
                  <h2 className={styles.leaderName}>
                    {leaderObj.name}
                    {"isAdmin" in leaderObj && leaderObj.isAdmin && (
                      <span className={styles.adminTag}>Admin</span>
                    )}
                  </h2>
                  <p className={styles.leaderDept}>{leaderObj.yearDept}</p>
                </div>
              </div>

              <p className={styles.leaderBio}>{leaderObj.bio}</p>
              <blockquote className={styles.personQuote}>{leaderObj.quote}</blockquote>

              <div className={styles.oversightBlock}>
                <span className={styles.oversightTitle}>
                  Teams they support:
                </span>
                <div className={styles.oversightBadges}>
                  {leaderObj.oversight.map((code) => (
                    <span key={code} className={styles.oversightPill}>
                      {code}
                    </span>
                  ))}
                </div>
              </div>

              <div className={styles.leaderFooter}>
                <span className={styles.contactHint}>
                  Contact:
                </span>
                {leaderObj.profileId ? (
                <Link
                  href={`/profile/${leaderObj.profileId}`}
                  className={styles.contactBtn}
                >
                  leader@advait.collective ↗
                </Link>
                ) : (
                  <span className={styles.contactHint}>Appointment pending</span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── Leadership Roles ─────────────────────────────────────────────── */}
        <section className={styles.section} aria-label="Vice President and Tech Lead">
          <div className={styles.sectionHeader}>
            <div className={styles.sectionIndex}>
              <span>Leadership</span>
            </div>
            <span className={styles.sectionMeta}>Club support · Website and technology</span>
          </div>
          <div className={styles.divisionGrid}>
            {executiveRoles.map((person) => (
              <article key={person.id} className={styles.divisionCard}>
                <div className={styles.cardTop}>
                  <span className={styles.roleTag}>{person.role}</span>
                </div>
                <div className={styles.cardMediaRow}>
                  <TeamAvatar
                    src={person.image}
                    alt={person.name}
                    initials={person.initials}
                    className={styles.divisionAvatar}
                  />
                  <div className={styles.nameBlock}>
                    <h3 className={styles.divisionCardName}>{person.name}</h3>
                    <span className={styles.divisionDept}>{person.yearDept}</span>
                  </div>
                </div>
                <div className={styles.divisionDetails}>
                  <p className={styles.divisionDesc}>{person.desc}</p>
                  <blockquote className={styles.personQuote}>{person.quote}</blockquote>
                  {person.profileId && (
                    <Link href={`/profile/${person.profileId}`} className={styles.divisionLink}>
                      <span>View profile</span><span>↗</span>
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ── 02. Division Leaders Grid ───────────────────────────────────────── */}
        <section className={styles.section} aria-label="Division Leaders">
          <div className={styles.sectionHeader}>
            <div className={styles.sectionIndex}>
              <span>02</span>
              <span>TEAM LEADS / DIVISIONS</span>
            </div>
            <span className={styles.sectionMeta}>
              5 teams with a clear focus
            </span>
          </div>

          <div className={styles.divisionSections}>
            {leadersList.map((leader, index) => {
              const theme = getDivisionTheme(leader.divisionCode);
              const copy = DIVISION_DESCRIPTIONS[leader.divisionCode] || {
                what: leader.desc,
                not: "Work handled by another Advait division.",
              };

              return (
                <section
                  key={leader.id}
                  className={styles.divisionSection}
                  style={{
                    borderTopColor: theme.accent,
                    background: `linear-gradient(135deg, ${theme.soft}, transparent 72%)`,
                  } as React.CSSProperties}
                  aria-labelledby={`division-${leader.divisionCode}`}
                >
                  <div className={styles.divisionSectionHeader}>
                    <div>
                      <span className={styles.divisionSectionCode}>{leader.divisionCode}</span>
                      <h3 id={`division-${leader.divisionCode}`} className={styles.divisionFullName}>
                        {leader.divisionName}
                      </h3>
                    </div>
                    <span className={styles.divisionSectionIndex}>0{index + 1}</span>
                  </div>

                  <div className={styles.divisionSectionGrid}>
                    <article className={styles.divisionCard}>
                      <div className={styles.cardTop}>
                        <span className={styles.roleTag}>{leader.role}</span>
                      </div>
                      <div className={styles.cardMediaRow}>
                        <TeamAvatar
                          src={leader.image}
                          alt={leader.name}
                          initials={leader.initials}
                          className={styles.divisionAvatar}
                        />
                        <div className={styles.nameBlock}>
                          <h3 className={styles.divisionCardName}>{leader.name}</h3>
                          <span className={styles.divisionDept}>{leader.yearDept}</span>
                        </div>
                      </div>
                      <blockquote className={styles.personQuote}>{leader.quote}</blockquote>
                      <div className={styles.cardFooter}>
                        <div className={styles.deliverableWrap}>
                          <span className={styles.deliverableLabel}>Current project</span>
                          <span className={styles.deliverableVal}>{leader.deliverable}</span>
                        </div>
                        {leader.profileId && (
                          <Link href={`/profile/${leader.profileId}`} className={styles.divisionLink}>
                            <span>View profile</span>
                            <span>↗</span>
                          </Link>
                        )}
                      </div>
                    </article>

                    <article className={styles.scopeCard}>
                      <div className={styles.scopeBlock}>
                        <span className={styles.scopeLabel}>What this team works on</span>
                        <p>{copy.what}</p>
                      </div>
                      <div className={styles.scopeBlock}>
                        <span className={styles.scopeLabel}>Handled by other teams</span>
                        <p>{copy.not}</p>
                      </div>
                    </article>
                  </div>
                </section>
              );
            })}
          </div>
        </section>

        {/* ── 03. Connect / Stewardship Inquiries ─────────────────────────────── */}
      </div>
    </main>
  );
}
