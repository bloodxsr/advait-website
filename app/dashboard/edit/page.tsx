"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  UserProfile,
  DEFAULT_PROFILE,
  loadProfile,
  saveProfile,
  ProjectItem,
  CertificateItem,
} from "@/lib/profile";
import {
  getMemberTagLabel,
  getDisplayMemberTags,
  isMemberTag,
  MEMBER_TAG_OPTIONS,
  type MemberTag,
} from "@/lib/member-tags";
import { uploadWithSignedUrl } from "@/lib/client-upload";
import styles from "./edit.module.css";

interface MemberTagRequest {
  id: string;
  tag: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  reviewedAt: string | null;
}

interface ReviewableTagRequest extends MemberTagRequest {
  memberId: string;
  memberName: string;
  memberEmail: string;
}

export default function EditProfilePage() {
  const router = useRouter();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [memberTags, setMemberTags] = useState<string[]>([]);
  const [tagRequests, setTagRequests] = useState<MemberTagRequest[]>([]);
  const [selectedMemberTag, setSelectedMemberTag] = useState<MemberTag>(MEMBER_TAG_OPTIONS[0].value);
  const [tagRequestLoading, setTagRequestLoading] = useState(false);
  const [tagRequestError, setTagRequestError] = useState("");
  const [tagRequestMessage, setTagRequestMessage] = useState("");
  const [reviewQueue, setReviewQueue] = useState<ReviewableTagRequest[]>([]);
  const [canReviewDepartmentTags, setCanReviewDepartmentTags] = useState(false);
  const [reviewingRequestId, setReviewingRequestId] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [coverUploading, setCoverUploading] = useState(false);
  const [coverError, setCoverError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  // New Project Form state
  const [newProject, setNewProject] = useState<{
    name: string;
    type: "Open source" | "Individual" | "Group";
    link: string;
    desc: string;
  }>({
    name: "",
    type: "Individual",
    link: "",
    desc: "",
  });
  const [showAddProject, setShowAddProject] = useState(false);

  // New Certificate Form state
  const [newCert, setNewCert] = useState({
    name: "",
    year: "2026",
    issuer: "",
  });
  const [showAddCert, setShowAddCert] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function fetchMe() {
      try {
        const res = await fetch("/api/users/me");
        if (res.ok) {
          const data = await res.json();
          const p = data.profile;
          if (p && isMounted) {
            setMemberTags(p.memberTags || []);
            setProfile((prev) => ({
              ...prev,
              name: p.name || prev.name,
              email: p.email || prev.email,
              avatarUrl: p.avatarUrl || "",
              coverImageUrl: p.coverImageUrl || "",
              headline: p.headline || prev.headline,
              year: p.year || prev.year,
              section: p.section || prev.section,
              department: p.department || prev.department,
              bio: p.bio || prev.bio,
              techTags: p.techStack && p.techStack.length > 0 ? p.techStack : prev.techTags,
              github: p.github || prev.github,
              linkedin: p.linkedin || prev.linkedin,
              portfolio: p.portfolio || prev.portfolio,
              role: p.role === "admin" ? "admin" : "user",
            }));
          }
        } else {
          const loaded = loadProfile();
          if (isMounted) setProfile(loaded);
        }
      } catch {
        const loaded = loadProfile();
        if (isMounted) setProfile(loaded);
      }
    }
    fetchMe();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    fetch("/api/admin/tag-requests")
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (data?.canReview) {
          setCanReviewDepartmentTags(true);
          setReviewQueue((data.requests || []).filter((request: ReviewableTagRequest) => request.status === "pending"));
        }
      })
      .catch(() => {});
  }, []);

  const handleLeadReview = async (request: ReviewableTagRequest, decision: "approved" | "rejected") => {
    setReviewingRequestId(request.id);
    try {
      const response = await fetch(`/api/admin/tag-requests/${request.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not review tag request");
      setReviewQueue((current) => current.filter((item) => item.id !== request.id));
    } catch (error) {
      setTagRequestError(error instanceof Error ? error.message : "Could not review tag request");
    } finally {
      setReviewingRequestId(null);
    }
  };

  useEffect(() => {
    let isMounted = true;

    async function fetchTagRequests() {
      try {
        const response = await fetch("/api/users/me/tag-requests");
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Could not load tag requests");
        }
        if (isMounted) {
          setTagRequests(data.requests || []);
        }
      } catch (error) {
        console.error("Tag requests load error:", error);
        if (isMounted) {
          setTagRequestError(
            error instanceof Error ? error.message : "Could not load tag requests"
          );
        }
      }
    }

    fetchTagRequests();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement> | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const trimmed = tagInput.trim();
    if (!trimmed) return;
    if (!profile.techTags.includes(trimmed)) {
      setProfile({
        ...profile,
        techTags: [...profile.techTags, trimmed],
      });
    }
    setTagInput("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setProfile({
      ...profile,
      techTags: profile.techTags.filter((t) => t !== tagToRemove),
    });
  };

  const handleAddQuickTag = (tag: string) => {
    if (!profile.techTags.includes(tag)) {
      setProfile({
        ...profile,
        techTags: [...profile.techTags, tag],
      });
    }
  };

  const handleTagRequest = async () => {
    setTagRequestLoading(true);
    setTagRequestError("");
    setTagRequestMessage("");

    try {
      const response = await fetch("/api/users/me/tag-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag: selectedMemberTag }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not submit tag request");
      }

      setTagRequests((current) => [data.request, ...current]);
      setTagRequestMessage("Your request has been sent to an admin.");
    } catch (error) {
      console.error("Tag request submit error:", error);
      setTagRequestError(
        error instanceof Error ? error.message : "Could not submit tag request"
      );
    } finally {
      setTagRequestLoading(false);
    }
  };

  const selectedTagAssigned = memberTags.includes(selectedMemberTag);
  const selectedTagPending = tagRequests.some(
    (request) => request.tag === selectedMemberTag && request.status === "pending"
  );

  const handleProfileImageChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
    kind: "avatar" | "profile-cover"
  ) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const setError = kind === "avatar" ? setAvatarError : setCoverError;
    const setUploading = kind === "avatar" ? setAvatarUploading : setCoverUploading;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPEG, PNG, or WebP image.");
      input.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Images must be 5 MB or smaller.");
      input.value = "";
      return;
    }

    setUploading(true);
    try {
      const imageUrl = await uploadWithSignedUrl(file, kind);
      const field = kind === "avatar" ? "avatarUrl" : "coverImageUrl";
      setProfile((current) => ({ ...current, [field]: imageUrl }));
    } catch (error) {
      console.error("Profile image upload error:", error);
      setError(
        error instanceof Error ? error.message : "Could not upload profile image."
      );
    } finally {
      setUploading(false);
      input.value = "";
    }
  };

  const handleAddProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProject.name) return;
    const item: ProjectItem = {
      id: Date.now().toString(),
      name: newProject.name,
      type: newProject.type,
      link: newProject.link || "https://github.com",
      desc: newProject.desc,
    };
    setProfile({
      ...profile,
      projects: [...profile.projects, item],
    });
    setNewProject({ name: "", type: "Individual", link: "", desc: "" });
    setShowAddProject(false);
  };

  const handleRemoveProject = (id: string) => {
    setProfile({
      ...profile,
      projects: profile.projects.filter((p) => p.id !== id),
    });
  };

  const handleAddCertSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCert.name) return;
    const item: CertificateItem = {
      id: Date.now().toString(),
      name: newCert.name,
      year: newCert.year,
      issuer: newCert.issuer || "Advait Collective",
    };
    setProfile({
      ...profile,
      certificates: [...profile.certificates, item],
    });
    setNewCert({ name: "", year: "2026", issuer: "" });
    setShowAddCert(false);
  };

  const handleRemoveCert = (id: string) => {
    setProfile({
      ...profile,
      certificates: profile.certificates.filter((c) => c.id !== id),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.name,
          headline: profile.headline,
          bio: profile.bio,
          year: profile.year,
          section: profile.section,
          department: profile.department,
          avatarUrl: profile.avatarUrl || "",
          coverImageUrl: profile.coverImageUrl || "",
          techStack: profile.techTags,
          github: profile.github,
          linkedin: profile.linkedin,
          portfolio: profile.portfolio,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Could not save profile");
      }

      const savedProfile = payload.profile;
      const nextProfile = {
        ...profile,
        name: savedProfile?.name || profile.name,
        headline: savedProfile?.headline || "",
        bio: savedProfile?.bio || "",
        year: savedProfile?.year || "",
        section: savedProfile?.section || "",
        department: savedProfile?.department || "",
        avatarUrl: savedProfile?.avatarUrl || "",
        coverImageUrl: savedProfile?.coverImageUrl || "",
        techTags: savedProfile?.techStack || profile.techTags,
        github: savedProfile?.github || "",
        linkedin: savedProfile?.linkedin || "",
        portfolio: savedProfile?.portfolio || "",
      };

      saveProfile(nextProfile);
      setProfile(nextProfile);
      document.cookie = `advait_name=${encodeURIComponent(nextProfile.name)}; path=/; max-age=604800`;
      setSaveSuccess(true);
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 600);
    } catch (err) {
      console.error("Save error:", err);
      alert(err instanceof Error ? err.message : "Could not save profile");
      setSaveSuccess(false);
    }
  };

  const getInitials = (n: string) => {
    return n
      .split(" ")
      .map((w) => w[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <main className={styles.editPage}>
      <div className={styles.container}>
        {/* Top Breadcrumb & Action Header */}
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <Link href="/dashboard" className={styles.backLink}>
              ← Back to profile
            </Link>
            <h1 className={styles.title}>Edit Profile</h1>
            <p className={styles.subtitle}>
              Manage your personal details, academic standing, bio, skills, and portfolio items.
            </p>
            {profile.role === "admin" && (
              <span className={styles.adminBadge}>Admin</span>
            )}
          </div>
          <div className={styles.headerRight}>
            <Link href="/dashboard" className={styles.cancelBtn}>
              Cancel
            </Link>
            <button
              onClick={handleSave}
              className={styles.saveBtn}
              disabled={avatarUploading || coverUploading}
            >
              {saveSuccess ? "Saved" : "Save Changes"}
            </button>
          </div>
        </header>

        <form onSubmit={handleSave} className={styles.form}>
          {/* ── SECTION 1: BASIC INFO (LinkedIn Intro Style) ──────────────── */}
          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Basic Info</h2>
            <p className={styles.sectionDesc}>
              Your name appears on your profile and the leaderboard. Admin accounts get an Admin tag automatically.
            </p>

            <div className={styles.avatarRow}>
              <div className={styles.avatarPreview}>
                {profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatarUrl} alt={`${profile.name} profile picture`} />
                ) : (
                  <span>{getInitials(profile.name || "Member")}</span>
                )}
              </div>
              <div className={styles.avatarInfo}>
                <span className={styles.avatarLabel}>Profile Avatar</span>
                <span className={styles.avatarSub}>
                  Choose a JPEG, PNG, or WebP image up to 5 MB.
                </span>
                <input
                  ref={avatarInputRef}
                  className={styles.fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => handleProfileImageChange(event, "avatar")}
                  aria-label="Upload profile picture"
                />
                <button
                  type="button"
                  className={styles.avatarUploadButton}
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={avatarUploading}
                >
                  {avatarUploading ? "Uploading..." : profile.avatarUrl ? "Change picture" : "Upload picture"}
                </button>
                {avatarError && (
                  <span className={styles.avatarError} role="alert">{avatarError}</span>
                )}
              </div>
            </div>

            <div className={styles.coverRow}>
              <div className={styles.coverPreview}>
                {profile.coverImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.coverImageUrl} alt="" />
                )}
                <span>PUBLIC PROFILE COVER</span>
              </div>
              <div className={styles.avatarInfo}>
                <span className={styles.avatarLabel}>Profile background</span>
                <span className={styles.avatarSub}>
                  Add a wide image behind your profile header. JPEG, PNG, or WebP up to 5 MB.
                </span>
                <input
                  ref={coverInputRef}
                  className={styles.fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => handleProfileImageChange(event, "profile-cover")}
                  aria-label="Upload profile background"
                />
                <div className={styles.coverActions}>
                  <button
                    type="button"
                    className={styles.avatarUploadButton}
                    onClick={() => coverInputRef.current?.click()}
                    disabled={coverUploading}
                  >
                    {coverUploading ? "Uploading..." : profile.coverImageUrl ? "Change background" : "Upload background"}
                  </button>
                  {profile.coverImageUrl && (
                    <button
                      type="button"
                      className={styles.coverRemoveButton}
                      onClick={() => setProfile((current) => ({ ...current, coverImageUrl: "" }))}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {coverError && (
                  <span className={styles.avatarError} role="alert">{coverError}</span>
                )}
              </div>
            </div>

            <div className={styles.fieldGrid}>
              <div className={styles.fieldFull}>
                <label>Full Name *</label>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  placeholder="e.g. Bivash Kumar"
                  required
                />
              </div>

              <div className={styles.fieldFull}>
                <label>Headline</label>
                <input
                  type="text"
                  value={profile.headline}
                  onChange={(e) =>
                    setProfile({ ...profile, headline: e.target.value })
                  }
                  placeholder="e.g. Systems & AI Researcher · Member at Advait Collective"
                />
              </div>

              <div className={styles.fieldHalf}>
                <label>Year</label>
                <input
                  type="text"
                  value={profile.year}
                  onChange={(e) => setProfile({ ...profile, year: e.target.value })}
                  placeholder="e.g. 3rd Year"
                />
              </div>

              <div className={styles.fieldHalf}>
                <label>Section</label>
                <input
                  type="text"
                  value={profile.section}
                  onChange={(e) =>
                    setProfile({ ...profile, section: e.target.value })
                  }
                  placeholder="e.g. Section B"
                />
              </div>

              <div className={styles.fieldFull}>
                <label>Department</label>
                <input
                  type="text"
                  value={profile.department}
                  onChange={(e) =>
                    setProfile({ ...profile, department: e.target.value })
                  }
                  placeholder="e.g. Computer Science & Engineering"
                />
              </div>
            </div>
          </section>

          {/* ── SECTION 2: ABOUT / BIO ────────────────────────────────────── */}
          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>About</h2>
            <p className={styles.sectionDesc}>
              Write a short summary about yourself, what you are building, research interests, and goals.
            </p>

            <div className={styles.fieldFull}>
              <textarea
                rows={4}
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                placeholder="A short bio: interests, goals, what you build..."
              />
            </div>
          </section>

          {/* ── SECTION 3: SKILLS & TECH STACK ────────────────────────────── */}
          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Skills &amp; Tech Stack</h2>
            <p className={styles.sectionDesc}>
              Add technologies, languages, and frameworks you work with.
            </p>

            <div className={styles.tagsContainer}>
              {profile.techTags.map((tag) => (
                <span key={tag} className={styles.tagPill}>
                  {tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className={styles.removeTagBtn}
                    title="Remove skill"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>

            <div className={styles.addTagInputRow}>
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                placeholder="Type a skill and press Enter..."
              />
              <button
                type="button"
                onClick={handleAddTag}
                className={styles.addTagBtn}
              >
                + Add
              </button>
            </div>

            <div className={styles.quickTagsGroup}>
              <span className={styles.quickTagsLabel}>Quick suggestions:</span>
              {["Next.js", "Rust", "Python", "PyTorch", "Docker", "TypeScript", "CUDA", "Go"].map(
                (qt) => (
                  <button
                    type="button"
                    key={qt}
                    onClick={() => handleAddQuickTag(qt)}
                    className={styles.quickTagBtn}
                  >
                    + {qt}
                  </button>
                )
              )}
            </div>
          </section>

          {/* ── SECTION 4: MEMBER TAG REQUESTS ──────────────────────────── */}
          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Member tags</h2>
            <p className={styles.sectionDesc}>
              Request a department tag for admin review. An approved department tag also marks you as an Advait Member.
            </p>

            {memberTags.length > 0 && (
              <div className={styles.tagRequestCurrent}>
                <span className={styles.quickTagsLabel}>Your approved tags</span>
                <div className={styles.tagsContainer}>
                  {getDisplayMemberTags(memberTags).map((tag) => (
                    <span key={tag} className={styles.tagPill}>
                      {getMemberTagLabel(tag)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.tagRequestForm}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="member-tag-select">
                  Choose a tag
                </label>
                <select
                  id="member-tag-select"
                  className={styles.tagRequestSelect}
                  value={selectedMemberTag}
                  onChange={(event) => {
                    if (isMemberTag(event.target.value)) {
                      setSelectedMemberTag(event.target.value);
                    }
                    setTagRequestError("");
                    setTagRequestMessage("");
                  }}
                >
                  {MEMBER_TAG_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <span className={styles.tagRequestDescription}>
                  {MEMBER_TAG_OPTIONS.find((option) => option.value === selectedMemberTag)?.description}
                </span>
              </div>
              <button
                type="button"
                className={styles.tagRequestButton}
                onClick={handleTagRequest}
                disabled={tagRequestLoading || selectedTagAssigned || selectedTagPending}
              >
                {tagRequestLoading
                  ? "Sending..."
                  : selectedTagAssigned
                  ? "Already awarded"
                  : selectedTagPending
                  ? "Request pending"
                  : "Request tag"}
              </button>
            </div>

            {tagRequestError && (
              <p className={styles.tagRequestError} role="alert">{tagRequestError}</p>
            )}
            {tagRequestMessage && (
              <p className={styles.tagRequestSuccess} role="status">{tagRequestMessage}</p>
            )}

            <div className={styles.tagRequestHistory}>
              <h3 className={styles.inlineFormHeading}>Request history</h3>
              {tagRequests.length === 0 ? (
                <p className={styles.tagRequestEmpty}>You have not requested any tags yet.</p>
              ) : (
                <ul className={styles.tagRequestList}>
                  {tagRequests.map((request) => (
                    <li key={request.id} className={styles.tagRequestItem}>
                      <span>{getMemberTagLabel(request.tag)}</span>
                      <span className={`${styles.tagRequestStatus} ${
                        request.status === "pending"
                          ? styles.tagRequestPending
                          : request.status === "approved"
                          ? styles.tagRequestApproved
                          : styles.tagRequestRejected
                      }`}>
                        {request.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {canReviewDepartmentTags && (
            <section className={styles.card}>
              <h2 className={styles.sectionTitle}>Department tag inbox</h2>
              <p className={styles.sectionDesc}>
                {profile.role === "admin"
                  ? "As an admin, you can review department tag requests across every division."
                  : "As a division lead, you can review requests for your own department only."}
              </p>
              {reviewQueue.length === 0 ? (
                <p className={styles.tagRequestEmpty}>No department tag requests are waiting for review.</p>
              ) : (
                <div className={styles.leadReviewList}>
                  {reviewQueue.map((request) => (
                    <div key={request.id} className={styles.leadReviewItem}>
                      <div><strong>{request.memberName}</strong><span>{request.memberEmail} · {getMemberTagLabel(request.tag)}</span></div>
                      <div className={styles.leadReviewActions}>
                        <button type="button" className={styles.leadRejectBtn} disabled={reviewingRequestId === request.id} onClick={() => handleLeadReview(request, "rejected")}>Reject</button>
                        <button type="button" className={styles.leadApproveBtn} disabled={reviewingRequestId === request.id} onClick={() => handleLeadReview(request, "approved")}>Approve</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ── SECTION 5: PROJECTS ────────────────────────────────────── */}
          <section className={styles.card}>
            <div className={styles.cardTitleRow}>
              <div>
                <h2 className={styles.sectionTitle}>Projects</h2>
                <p className={styles.sectionDesc}>
                  Showcase projects and repositories you have created or contributed to.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddProject(!showAddProject)}
                className={styles.addItemBtn}
              >
                {showAddProject ? "Cancel" : "+ Add Project"}
              </button>
            </div>

            {/* Current Projects List */}
            <div className={styles.itemsList}>
              {profile.projects.map((proj) => (
                <div key={proj.id} className={styles.itemRow}>
                  <div className={styles.itemLeft}>
                    <div className={styles.itemTitleGroup}>
                      <span className={styles.itemName}>{proj.name}</span>
                      <span className={styles.itemBadge}>{proj.type}</span>
                    </div>
                    {proj.desc && <p className={styles.itemSummary}>{proj.desc}</p>}
                    <a
                      href={proj.link}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.itemExternalLink}
                    >
                      {proj.link} ↗
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveProject(proj.id)}
                    className={styles.itemDeleteBtn}
                    title="Remove project"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>

            {/* Inline Add Project Form */}
            {showAddProject && (
              <div className={styles.inlineFormBox}>
                <h3 className={styles.inlineFormHeading}>New Project</h3>
                <div className={styles.fieldGrid}>
                  <div className={styles.fieldHalf}>
                    <label>Project Name *</label>
                    <input
                      type="text"
                      value={newProject.name}
                      onChange={(e) =>
                        setNewProject({ ...newProject, name: e.target.value })
                      }
                      placeholder="e.g. AetherSwarm Engine"
                      required
                    />
                  </div>

                  <div className={styles.fieldHalf}>
                    <label>Project Type</label>
                    <select
                      value={newProject.type}
                      onChange={(e) =>
                        setNewProject({
                          ...newProject,
                          type: e.target.value as "Open source" | "Individual" | "Group",
                        })
                      }
                    >
                      <option value="Individual">Individual</option>
                      <option value="Open source">Open source</option>
                      <option value="Group">Group</option>
                    </select>
                  </div>

                  <div className={styles.fieldFull}>
                    <label>GitHub or Project Link</label>
                    <input
                      type="url"
                      value={newProject.link}
                      onChange={(e) =>
                        setNewProject({ ...newProject, link: e.target.value })
                      }
                      placeholder="https://github.com/..."
                    />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Short Description</label>
                    <input
                      type="text"
                      value={newProject.desc}
                      onChange={(e) =>
                        setNewProject({ ...newProject, desc: e.target.value })
                      }
                      placeholder="e.g. Distributed multi-agent framework for edge nodes."
                    />
                  </div>
                </div>

                <div className={styles.inlineFormActions}>
                  <button
                    type="button"
                    onClick={() => setShowAddProject(false)}
                    className={styles.cancelBtn}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddProjectSubmit}
                    className={styles.saveBtn}
                  >
                    Add Project
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* ── SECTION 5: CERTIFICATES & LICENSES ─────────────────────────── */}
          <section className={styles.card}>
            <div className={styles.cardTitleRow}>
              <div>
                <h2 className={styles.sectionTitle}>Certificates</h2>
                <p className={styles.sectionDesc}>
                  Add certifications, hackathon awards, and verified achievements.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCert(!showAddCert)}
                className={styles.addItemBtn}
              >
                {showAddCert ? "Cancel" : "+ Add Certificate"}
              </button>
            </div>

            <div className={styles.itemsList}>
              {profile.certificates.map((cert) => (
                <div key={cert.id} className={styles.itemRow}>
                  <div className={styles.itemLeft}>
                    <span className={styles.itemName}>{cert.name}</span>
                    <span className={styles.itemSubtext}>
                      {cert.issuer ? `${cert.issuer} · ` : ""}
                      {cert.year}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveCert(cert.id)}
                    className={styles.itemDeleteBtn}
                    title="Remove certificate"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>

            {/* Inline Add Certificate Form */}
            {showAddCert && (
              <div className={styles.inlineFormBox}>
                <h3 className={styles.inlineFormHeading}>New Certificate</h3>
                <div className={styles.fieldGrid}>
                  <div className={styles.fieldHalf}>
                    <label>Certificate Title *</label>
                    <input
                      type="text"
                      value={newCert.name}
                      onChange={(e) =>
                        setNewCert({ ...newCert, name: e.target.value })
                      }
                      placeholder="e.g. AWS Certified Solutions Architect"
                      required
                    />
                  </div>

                  <div className={styles.fieldHalf}>
                    <label>Year</label>
                    <input
                      type="text"
                      value={newCert.year}
                      onChange={(e) =>
                        setNewCert({ ...newCert, year: e.target.value })
                      }
                      placeholder="2026"
                    />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Issuing Organization</label>
                    <input
                      type="text"
                      value={newCert.issuer}
                      onChange={(e) =>
                        setNewCert({ ...newCert, issuer: e.target.value })
                      }
                      placeholder="e.g. Amazon Web Services / Advait"
                    />
                  </div>
                </div>

                <div className={styles.inlineFormActions}>
                  <button
                    type="button"
                    onClick={() => setShowAddCert(false)}
                    className={styles.cancelBtn}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCertSubmit}
                    className={styles.saveBtn}
                  >
                    Add Certificate
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* ── SECTION 6: CONTACT & WEB LINKS ────────────────────────────── */}
          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Contact &amp; Links</h2>
            <p className={styles.sectionDesc}>
              Provide social channels and links where members can find your work.
            </p>

            <div className={styles.fieldGrid}>
              <div className={styles.fieldHalf}>
                <label>GitHub Profile</label>
                <input
                  type="url"
                  value={profile.github}
                  onChange={(e) =>
                    setProfile({ ...profile, github: e.target.value })
                  }
                  placeholder="https://github.com/username"
                />
              </div>

              <div className={styles.fieldHalf}>
                <label>LinkedIn Profile</label>
                <input
                  type="url"
                  value={profile.linkedin}
                  onChange={(e) =>
                    setProfile({ ...profile, linkedin: e.target.value })
                  }
                  placeholder="https://linkedin.com/in/username"
                />
              </div>

              <div className={styles.fieldFull}>
                <label>Portfolio / Personal Website</label>
                <input
                  type="url"
                  value={profile.portfolio}
                  onChange={(e) =>
                    setProfile({ ...profile, portfolio: e.target.value })
                  }
                  placeholder="https://yourwebsite.com"
                />
              </div>
            </div>
          </section>

          {/* ── STICKY BOTTOM ACTIONS (FLOATING PILL) ────────────────────── */}
          <div className={styles.stickyBottomBar}>
            <div className={styles.stickyInner}>
              <div className={styles.noticeGroup}>
                <span className={styles.noticeDot} />
                <span className={styles.unsavedNotice}>
                  Save your changes before leaving
                </span>
              </div>
              <div className={styles.stickyActions}>
                <Link href="/dashboard" className={styles.cancelBtn}>
                  Cancel
                </Link>
                <button type="submit" className={styles.saveBtn}>
                  {saveSuccess ? "Saved" : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
