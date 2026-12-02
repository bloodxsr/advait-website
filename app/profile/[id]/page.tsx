"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getDivisionTheme, getPointsBadge } from "@/lib/division-theme";
import { getDisplayMemberTags, getMemberTagLabel } from "@/lib/member-tags";
import styles from "./profile.module.css";

interface PublicMember {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  headline: string | null;
  year: string | null;
  section: string | null;
  department: string | null;
  bio: string | null;
  avatarUrl: string | null;
  coverImageUrl: string | null;
  techStack: string[];
  memberTags: string[];
  github: string | null;
  linkedin: string | null;
  portfolio: string | null;
  divisionName: string | null;
  divisionSlug: string | null;
  isDivisionLead: boolean;
  isLeader: boolean;
  totalPoints: number;
}

export default function PublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [member, setMember] = useState<PublicMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [memberId, setMemberId] = useState("");

  useEffect(() => {
    params.then(({ id }) => setMemberId(id));
  }, [params]);

  useEffect(() => {
    if (!memberId) return;
    fetch(`/api/members/${memberId}`)
      .then((response) => response.ok ? response.json() : null)
      .then((data) => setMember(data?.member || null))
      .finally(() => setLoading(false));
  }, [memberId]);

  if (loading) {
    return <main className={styles.page}><div className={styles.loading}>Loading profile</div></main>;
  }

  if (!member) {
    return (
      <main className={styles.page}>
        <div className={styles.loading}>Profile not found</div>
      </main>
    );
  }

  const theme = getDivisionTheme(member.divisionSlug);
  const badge = getPointsBadge(Number(member.totalPoints || 0));
  const initials = member.name.split(" ").map((word) => word[0]).join("").slice(0, 2).toUpperCase();
  const githubHref = member.github
    ? /^https?:\/\//i.test(member.github)
      ? member.github
      : `https://github.com/${member.github.replace(/^@/, "")}`
    : null;

  return (
    <main
      className={styles.page}
      style={{
        "--division-accent": theme.accent,
        "--division-soft": theme.soft,
        "--division-border": theme.border,
      } as React.CSSProperties}
    >
      <article className={styles.profileCard}>
        <header className={styles.banner}>
          {member.coverImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.coverImage} src={member.coverImageUrl} alt="" />
          )}
          <div className={styles.bannerShade} />
          <div className={styles.bannerGrid} />
          <Link href="/team" className={styles.backLink}>← Team</Link>
          <span className={styles.bannerLabel}>ADVAIT COLLECTIVE / MEMBER PROFILE</span>
        </header>

        <div className={styles.identity}>
          <div className={styles.avatar}>
            {member.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={member.avatarUrl} alt={member.name} />
            ) : (
              <span>{initials}</span>
            )}
          </div>

          <div className={styles.identityCopy}>
            <span className={styles.identityEyebrow}>MEMBER PROFILE</span>
            <div className={styles.nameRow}>
              <h1>{member.name}</h1>
              {member.role === "admin" && <span className={styles.adminBadge}>Admin</span>}
              {member.isDivisionLead && <span className={styles.leadBadge}>Division Lead</span>}
              {member.isLeader && <span className={styles.leadBadge}>Club Leader</span>}
            </div>
            <p>{member.headline || "Advait Collective member"}</p>
            <div className={styles.identityMeta}>
              {member.divisionName && <span>{member.divisionName}</span>}
              {member.department && <span>{member.department}</span>}
            </div>
          </div>
          <div className={styles.profileActions}>
            <Link href={`/messages?with=${member.id}`} className={styles.messageButton}>
              Message member
            </Link>
          </div>
        </div>

        <div className={styles.summaryStrip}>
          <div className={styles.stat}>
            <span>POINTS</span>
            <strong>{Number(member.totalPoints || 0)}</strong>
          </div>
          <div className={styles.stat}>
            <span>LEVEL</span>
            <strong>{badge.label}</strong>
            <small>{badge.tier}</small>
          </div>
          <div className={styles.stat}>
            <span>DIVISION</span>
            <strong>{member.divisionName || "Independent"}</strong>
          </div>
        </div>

        <div className={styles.contentGrid}>
          <div className={styles.mainColumn}>
            <section className={styles.panel}>
              <span className={styles.panelLabel}>About</span>
              <p className={styles.bio}>{member.bio || "This member has not added a bio yet."}</p>
            </section>

            {(member.department || member.year || member.section) && (
              <section className={styles.panel}>
                <span className={styles.panelLabel}>Details</span>
                <dl className={styles.meta}>
                  {member.department && <div><dt>Department</dt><dd>{member.department}</dd></div>}
                  {member.year && <div><dt>Year</dt><dd>{member.year}</dd></div>}
                  {member.section && <div><dt>Section</dt><dd>{member.section}</dd></div>}
                </dl>
              </section>
            )}
          </div>

          <aside className={styles.sidebar}>
            {member.memberTags?.length > 0 && (
              <section className={styles.panel}>
                <span className={styles.panelLabel}>Member tags</span>
                <div className={styles.tags}>
                  {getDisplayMemberTags(member.memberTags).map((tag) => (
                    <span key={tag}>{getMemberTagLabel(tag)}</span>
                  ))}
                </div>
              </section>
            )}

            {member.techStack?.length > 0 && (
              <section className={styles.panel}>
                <span className={styles.panelLabel}>Skills</span>
                <div className={styles.tags}>
                  {member.techStack.map((skill) => <span key={skill}>{skill}</span>)}
                </div>
              </section>
            )}

            {(member.github || member.linkedin || member.portfolio) && (
              <section className={styles.panel}>
                <span className={styles.panelLabel}>Links</span>
                <div className={styles.links}>
                  {githubHref && <a href={githubHref} target="_blank" rel="noreferrer">GitHub</a>}
                  {member.linkedin && <a href={member.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
                  {member.portfolio && <a href={member.portfolio} target="_blank" rel="noreferrer">Portfolio</a>}
                </div>
              </section>
            )}
          </aside>
        </div>
      </article>
    </main>
  );
}
