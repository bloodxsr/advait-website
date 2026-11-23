"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getDivisionTheme } from "@/lib/division-theme";
import styles from "./team.module.css";

interface DivisionLeader {
  id: string;
  name: string;
  initials: string;
  role: string;
  divisionCode: string;
  divisionName: string;
  yearDept: string;
  desc: string;
  image: string;
  deliverable: string;
  num: string;
}

const VP_AND_TECH_LEAD = [
  {
    id: "vice-president",
    name: "Vice President",
    role: "Vice President",
    desc: "Coordinates divisions, governance, and collective operations.",
  },
  {
    id: "tech-lead",
    name: "Aarav",
    role: "Tech Lead",
    desc: "Created and maintains the Advait website, platforms, and engineering systems.",
  },
];

const DIVISION_DESCRIPTIONS: Record<string, { what: string; not: string }> = {
  RED: {
    what: "AI systems, software, research, low-level engineering, and open technical experiments.",
    not: "Marketing, event planning, visual identity, or game production.",
  },
  OPS: {
    what: "Outreach, partnerships, sponsorships, public communication, and community growth.",
    not: "Core software development, research coding, or game engineering.",
  },
  EVED: {
    what: "Hacknights, workshops, talks, salons, events, and project launches.",
    not: "Routine research implementation or visual brand design.",
  },
  Creatives: {
    what: "Brand identity, website visuals, social media, posters, photography, and storytelling.",
    not: "Backend engineering, game development, or academic research.",
  },
  GameVeda: {
    what: "Games, simulations, 3D worlds, graphics, physics, and interactive experiences.",
    not: "Brand campaigns, event operations, or general outreach.",
  },
};

const CLUB_LEADER = {
  id: "",
  name: "Aditya B. Ray",
  initials: "AB",
  role: "Club Leader",
  titleBadge: "EXECUTIVE STEWARD",
  yearDept: "Year 4 · Computer Science & Engineering",
  term: "Active Term 2026",
  bio: "Advancing autonomous systems, open architectures, and empowering our builders to ship world-class systems with clarity and care. Directing research across distributed consensus, WebGPU compute shaders, and deep generative models.",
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
    desc: "Low-level kernel runtimes, edge model quantization, distributed multi-agent consensus protocols, and WebGPU compute shaders.",
    deliverable: "AetherSwarm Engine v0.9",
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
    desc: "Institutional partnerships, open-source developer grants, tech ecosystem alliances, and external public communications.",
    deliverable: "Open Dev Grant Registry",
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
    desc: "Flagship hackathons, architecture salons, technical workshop cohorts, demo days, and early-stage venture incubator spinouts.",
    deliverable: "Quarterly Tech Salons",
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
    desc: "Brutalist design systems, generative visual identity, editorial typography, product UX architecture, and community dispatches.",
    deliverable: "Advait Stencil Identity System",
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
    desc: "Unreal Engine 5 architectures, procedural physics engines, custom HLSL render passes, and next-gen interactive virtual environments.",
    deliverable: "Procedural Terrain Voxel Engine",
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
  const [members, setMembers] = useState<any[]>([]);
  const [divisionsList, setDivisionsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Leader from DB (or fallback to seeded admin)
  const dbLeader = members.find((m) => m.isLeader || m.role === "admin");
  const leaderObj = dbLeader
    ? {
        id: dbLeader.id,
        name: dbLeader.name,
        initials: dbLeader.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase(),
        role: "Club Leader",
        titleBadge: "EXECUTIVE STEWARD",
        yearDept: `${dbLeader.year || "Term"} · ${dbLeader.department || "AI & Distributed Systems"}`,
        term: "Active Term 2026",
        bio: dbLeader.bio || CLUB_LEADER.bio,
        image: dbLeader.avatarUrl || CLUB_LEADER.image,
        oversight: ["RED", "OPS", "EVED", "Creatives", "GameVeda"],
      }
    : CLUB_LEADER;

  // Build division leaders: match real division lead from DB or division info
  const leadersList = divisionsList.length > 0
    ? divisionsList.map((div, i) => {
        const leadUser = members.find(
          (m) => m.divisionSlug === div.slug && m.isDivisionLead
        );
        return {
          id: div.id,
          num: String(i + 1).padStart(2, "0"),
          name: leadUser ? leadUser.name : `Lead · ${div.slug}`,
          initials: leadUser
            ? leadUser.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()
            : div.slug.slice(0, 2).toUpperCase(),
          role: "Division Lead",
          divisionCode: div.slug,
          divisionName: div.name,
          yearDept: leadUser?.year ? `${leadUser.year} · ${leadUser.department || "Engineering"}` : "Active Term · 2026",
          desc: div.desc,
          deliverable: `${div.slug} Core Artifact`,
          image: leadUser?.avatarUrl || DIVISION_LEADERS[i % DIVISION_LEADERS.length]?.image,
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
              <span>STEWARDSHIP / DIRECTORY</span>
            </div>
            <div className={styles.headerMeta}>
              <span>·</span>
              <span>5 WORKING GROUPS</span>
              <span>·</span>
              <span>AUTONOMOUS EXECUTION</span>
            </div>
          </div>

          <div className={styles.titleRow}>
            <div className={styles.titleWrap}>
              <h1 className={styles.title}>STEWARDSHIP</h1>
              <span className={styles.registered}>®</span>
            </div>
          </div>

          <div className={styles.headerSummaryRow}>
            <div className={styles.statsRoster}>
              <div className={styles.statBox}>
                <span className={styles.statNum}>01</span>
                <span className={styles.statLabel}>Club Leader</span>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statNum}>05</span>
                <span className={styles.statLabel}>Division Leads</span>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statNum}>100+</span>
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
              <span>EXECUTIVE STEWARDSHIP</span>
            </div>
            <span className={styles.sectionMeta}>
              Collective Leadership · General Direction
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
                <span className={styles.mediaTag}>[00 · LEAD]</span>
                <span className={styles.mediaStatus}>ACTIVE STEWARD</span>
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
                  <h2 className={styles.leaderName}>{leaderObj.name}</h2>
                  <p className={styles.leaderDept}>{leaderObj.yearDept}</p>
                </div>
              </div>

              <p className={styles.leaderBio}>{leaderObj.bio}</p>

              <div className={styles.oversightBlock}>
                <span className={styles.oversightTitle}>
                  Divisions Under Oversight:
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
                  For governance inquiries:
                </span>
                <a
                  href="mailto:leader@advait.collective"
                  className={styles.contactBtn}
                >
                  leader@advait.collective ↗
                </a>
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
            <span className={styles.sectionMeta}>Executive support · Engineering systems</span>
          </div>
          <div className={styles.divisionGrid}>
            {VP_AND_TECH_LEAD.map((person, index) => (
              <article key={person.id} className={styles.divisionCard}>
                <div className={styles.cardTop}>
                  <span className={styles.roleTag}>{person.role}</span>
                </div>
                <div className={styles.cardMediaRow}>
                  <div className={styles.divisionAvatar}>
                    <span className={styles.fallbackInitials}>
                      {index === 0 ? "VP" : "AR"}
                    </span>
                  </div>
                  <div className={styles.nameBlock}>
                    <h3 className={styles.divisionCardName}>{person.name}</h3>
                    <span className={styles.divisionDept}>ADVAIT Leadership</span>
                  </div>
                </div>
                <div className={styles.divisionDetails}>
                  <p className={styles.divisionDesc}>{person.desc}</p>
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
              <span>DIVISION LEADS / WORKING GROUPS</span>
            </div>
            <span className={styles.sectionMeta}>
              5 Autonomous Working Units · 2026 Term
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
                      <div className={styles.cardFooter}>
                        <div className={styles.deliverableWrap}>
                          <span className={styles.deliverableLabel}>Current Artifact</span>
                          <span className={styles.deliverableVal}>{leader.deliverable}</span>
                        </div>
                        <Link href={`/profile/${leader.id}`} className={styles.divisionLink}>
                          <span>Artifact · Profile</span>
                          <span>↗</span>
                        </Link>
                      </div>
                    </article>

                    <article className={styles.scopeCard}>
                      <div className={styles.scopeBlock}>
                        <span className={styles.scopeLabel}>This division does</span>
                        <p>{copy.what}</p>
                      </div>
                      <div className={styles.scopeBlock}>
                        <span className={styles.scopeLabel}>Outside this division</span>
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
