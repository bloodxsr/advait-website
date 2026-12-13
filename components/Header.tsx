"use client";

import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import styles from "./Header.module.css";

interface HeaderNotification {
  id: string;
  kind: "submission" | "social" | "member-tag";
  title: string;
  body: string;
  href: string;
  createdAt: string;
  readAt: string | null;
}

const publicLinks = [
  { href: "/projects", label: "Projects", tag: "Explore", num: "01" },
  { href: "/hall-of-builders", label: "Hall of Builders", tag: "Leaderboard", num: "02" },
  { href: "/team", label: "Meet our Team", tag: "Team", num: "03" },
  { href: "/hall-of-flames", label: "Hall of Flames", tag: "Archive", num: "04" },
  { href: "/resources", label: "Resources", tag: "Library", num: "06" },
];

const socialLink = { href: "/events", label: "Advait's Social", tag: "Events & Social", num: "05" };

const memberLinks = [
  ...publicLinks,
  socialLink,
  { href: "/messages", label: "Messages", tag: "Inbox", num: "10" },
  { href: "/publish", label: "Submit Work", tag: "Submit", num: "07" },
  { href: "/dashboard", label: "Dashboard", tag: "Personal", num: "08" },
];

const adminLinks = [
  ...publicLinks,
  socialLink,
  { href: "/messages", label: "Messages", tag: "Inbox", num: "10" },
  { href: "/publish", label: "Publish", tag: "Publish", num: "07" },
  { href: "/dashboard", label: "Dashboard", tag: "Personal", num: "08" },
  { href: "/admin", label: "Admin Portal", tag: "Admin", num: "09" },
];

const leadLinks = [
  ...publicLinks,
  socialLink,
  { href: "/messages", label: "Messages", tag: "Inbox", num: "10" },
  { href: "/publish", label: "Publish", tag: "Publish", num: "07" },
  { href: "/dashboard", label: "Dashboard", tag: "Personal", num: "08" },
  { href: "/admin", label: "Division Portal", tag: "Lead", num: "09" },
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [educationalOpen, setEducationalOpen] = useState(false);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isDivisionLead, setIsDivisionLead] = useState(false);
  const [notifications, setNotifications] = useState<HeaderNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const pathname = usePathname();
  const router = useRouter();
  const headerRef = useRef<HTMLElement>(null);
  const isLoginPage = pathname === "/login";

  // Check login session cookie & user role on mount and route changes
  useEffect(() => {
    let isMounted = true;
    const checkAuth = async () => {
      try {
        const res = await fetch("/api/auth/session");
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            if (data.user) {
              setIsLoggedIn(true);
              const admin = data.user.role === "admin";
              setIsAdmin(admin);
              if (admin) {
                setIsDivisionLead(false);
              } else {
                const profileResponse = await fetch("/api/users/me");
                const profileData = profileResponse.ok ? await profileResponse.json() : null;
                if (isMounted) {
                  setIsDivisionLead(Boolean(profileData?.profile?.memberTags?.some((tag: string) => tag.startsWith("lead-"))));
                }
              }
            } else {
              setIsLoggedIn(false);
              setIsAdmin(false);
              setIsDivisionLead(false);
            }
          }
        } else {
          if (isMounted) {
            setIsLoggedIn(false);
            setIsAdmin(false);
            setIsDivisionLead(false);
          }
        }
      } catch {
        if (isMounted) {
          setIsLoggedIn(false);
          setIsAdmin(false);
          setIsDivisionLead(false);
        }
      }
    };
    checkAuth();
    return () => {
      isMounted = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!isLoggedIn) return;

    let active = true;
    const loadNotifications = async () => {
      try {
        const response = await fetch("/api/notifications", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Could not load notifications.");
        }
        if (active) {
          setNotifications(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
          setNotificationError("");
        }
      } catch (error) {
        if (active) {
          setNotificationError(
            error instanceof Error ? error.message : "Could not load notifications."
          );
        }
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadNotifications();
    };

    void loadNotifications();
    const intervalId = window.setInterval(refreshWhenVisible, 45_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [isLoggedIn]);

  // Handle scroll and outside clicks
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setNotificationsOpen(false);
      }
    };

    const handleOutsideClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setNotificationsOpen(false);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("keydown", handleEscape);
    document.addEventListener("click", handleOutsideClick);
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("click", handleOutsideClick);
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch { }
    document.cookie = "advait_session=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 UTC";
    document.cookie = "advait_session_active=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 UTC";
    document.cookie = "advait_name=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 UTC";
    document.cookie = "advait_role=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 UTC";
    setIsLoggedIn(false);
    setIsAdmin(false);
    setIsDivisionLead(false);
    setNotifications([]);
    setUnreadCount(0);
    setNotificationsOpen(false);
    setMenuOpen(false);
    setEducationalOpen(false);
    setCommunityOpen(false);
    window.location.href = "/";
  };

  const handleNotificationClick = async (notification: HeaderNotification) => {
    if (!notification.readAt) {
      try {
        const response = await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationId: notification.id }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Could not mark notification as read.");
        }
        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
          )
        );
        setUnreadCount((current) => Math.max(0, current - 1));
      } catch (error) {
        setNotificationError(
          error instanceof Error ? error.message : "Could not mark notification as read."
        );
        return;
      }
    }

    setNotificationsOpen(false);
    router.push(notification.href);
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not mark notifications as read.");
      }
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => ({ ...item, readAt })));
      setUnreadCount(0);
      setNotificationError("");
    } catch (error) {
      setNotificationError(
        error instanceof Error ? error.message : "Could not mark notifications as read."
      );
    }
  };

  const navLinks = isLoggedIn ? (isAdmin ? adminLinks : isDivisionLead ? leadLinks : memberLinks) : publicLinks;
  const educationalLinks = navLinks.filter(
    (link) => link.href === "/projects" || link.href === "/resources"
  );
  const communityLinks = navLinks.filter(
    (link) => link.href === "/hall-of-builders" || link.href === "/hall-of-flames"
  );
  const directLinks = navLinks.filter(
    (link) =>
      link.href !== "/projects" &&
      link.href !== "/resources" &&
      link.href !== "/hall-of-builders" &&
      link.href !== "/hall-of-flames"
  );
  const educationalActive = educationalLinks.some((link) => pathname === link.href);
  const communityActive = communityLinks.some((link) => pathname === link.href);
  const topLevelRouteCount = 2 + directLinks.length;

  const handleNavGlowMove = (event: React.MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  };

  return (
    <header
      ref={headerRef}
      className={`${styles.header} ${scrolled && !isLoginPage ? styles.scrolled : ""} ${
        isLoginPage ? styles.loginHeader : ""
      }`}
    >
      <div className={styles.inner}>
        {/* Brand — Signature Advait Liquid Logo */}
        <Link
          className={styles.brand}
          href="/"
          aria-label="Advait Home"
          onClick={() => setMenuOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/advait-logo.png"
            alt="ADVAIT"
            className={styles.brandLogoImg}
            decoding="async"
            fetchPriority="high"
          />
        </Link>

        {/* Center Tagline (fades out smoothly as capsule shrinks) */}
        <span className={styles.descriptor}>
          Association of Developers and Visionaries in AI &amp; Tech.
        </span>

        {/* Action Controls */}
        <div className={styles.actions}>
          {isLoginPage ? (
            <Link className={styles.signInBtn} href="/">
              ← Home
            </Link>
          ) : (
            <>
              {/* Menu Trigger Button */}
              <button
                type="button"
                className={`${styles.menuBtn} ${menuOpen ? styles.menuBtnActive : ""}`}
                onClick={() => setMenuOpen(!menuOpen)}
                aria-expanded={menuOpen}
                aria-label="Toggle navigation menu"
              >
                <span className={styles.menuBars} aria-hidden="true">
                  <span className={menuOpen ? styles.barOpen1 : styles.bar1} />
                  <span className={menuOpen ? styles.barOpen2 : styles.bar2} />
                </span>
                <span className={styles.menuLabel}>Menu</span>
              </button>

              {isLoggedIn && (
                <button
                  type="button"
                  className={styles.notificationButton}
                  onClick={() => {
                    setMenuOpen(false);
                    setNotificationsOpen((open) => !open);
                  }}
                  aria-label={
                    unreadCount > 0
                      ? `Notifications, ${unreadCount} unread`
                      : "Notifications"
                  }
                  aria-expanded={notificationsOpen}
                  aria-controls="header-notifications"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
                  </svg>
                  {unreadCount > 0 && (
                    <span className={styles.notificationCount}>
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>
              )}

              {/* Login / Member Action */}
              {isLoggedIn ? (
                <button
                  type="button"
                  className={styles.signOutBtn}
                  onClick={handleSignOut}
                  title="Sign out of collective"
                >
                  Sign out
                </button>
              ) : (
                <>
                  <Link className={styles.signInBtn} href="/login?mode=signin">
                    Sign in
                  </Link>
                  <Link className={styles.joinBtn} href="/login?mode=join">
                    Join
                  </Link>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {isLoggedIn && (
        <section
          id="header-notifications"
          className={`${styles.notificationPanel} ${
            notificationsOpen ? styles.notificationPanelOpen : ""
          }`}
          aria-label="Notifications"
          aria-hidden={!notificationsOpen}
        >
          <div className={styles.notificationHeader}>
            <div>
              <strong>Notifications</strong>
              <span>{unreadCount ? `${unreadCount} unread` : "You're all caught up"}</span>
            </div>
            {unreadCount > 0 && (
              <button type="button" onClick={handleMarkAllNotificationsRead}>
                Mark all read
              </button>
            )}
          </div>
          {notificationError && (
            <p className={styles.notificationError} role="alert">{notificationError}</p>
          )}
          {notifications.length === 0 ? (
            <p className={styles.notificationEmpty}>Updates about your submissions and Social will appear here.</p>
          ) : (
            <div className={styles.notificationList}>
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  className={`${styles.notificationItem} ${
                    notification.readAt ? "" : styles.notificationUnread
                  }`}
                  onClick={() => void handleNotificationClick(notification)}
                >
                  <span className={styles.notificationItemTop}>
                    <strong>{notification.title}</strong>
                    {!notification.readAt && <span className={styles.notificationUnreadDot} />}
                  </span>
                  <span className={styles.notificationBody}>{notification.body}</span>
                  <time dateTime={notification.createdAt}>
                    {new Date(notification.createdAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </time>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Dropdown Menu (Anchored beneath capsule / bar) */}
      <div
        className={`${styles.dropdown} ${menuOpen ? styles.dropdownOpen : ""}`}
        role="menu"
        aria-hidden={!menuOpen}
      >
        <div className={styles.dropdownHeader}>
          <div className={styles.dropdownStatus}>
            <span
              className={isLoggedIn ? styles.dotActive : styles.dotPublic}
              aria-hidden="true"
            />
            <span className={styles.dropdownTitle}>
              {isLoggedIn ? "MEMBER DIRECTORY" : "ROSTER INDEX / 2026"}
            </span>
          </div>
          <span className={styles.dropdownBadge}>
            {isLoggedIn ? "Verified" : `${topLevelRouteCount} Routes`}
          </span>
        </div>

        <div className={styles.menuLinks}>
          <div className={styles.menuGroup}>
            <button
              type="button"
              className={`${styles.menuGroupTrigger} ${educationalActive ? styles.menuItemActive : ""}`}
              aria-expanded={educationalOpen}
              onMouseMove={handleNavGlowMove}
              onClick={() => setEducationalOpen((open) => !open)}
            >
              <span className={styles.itemNumber}>01</span>
              <span className={styles.itemLabel}>Educational</span>
              <span className={styles.itemTag}>Learning &amp; Work</span>
              <span className={`${styles.itemArrow} ${educationalOpen ? styles.itemArrowOpen : ""}`}>⌄</span>
            </button>
            <div className={`${styles.subMenu} ${educationalOpen ? styles.subMenuOpen : ""}`}>
              {educationalLinks.map((link, index) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`${styles.menuItem} ${styles.subMenuItem} ${isActive ? styles.menuItemActive : ""}`}
                    role="menuitem"
                    onMouseMove={handleNavGlowMove}
                    onClick={() => {
                      setMenuOpen(false);
                      setEducationalOpen(false);
                    }}
                  >
                    <span className={styles.itemNumber}>{String(index + 1).padStart(2, "0")}</span>
                    <span className={styles.itemLabel}>{link.label}</span>
                    <span className={styles.itemTag}>{link.tag}</span>
                    <span className={styles.itemArrow}>↗</span>
                  </Link>
                );
              })}
            </div>
          </div>
          <div className={styles.menuGroup}>
            <button
              type="button"
              className={`${styles.menuGroupTrigger} ${communityActive ? styles.menuItemActive : ""}`}
              aria-expanded={communityOpen}
              onMouseMove={handleNavGlowMove}
              onClick={() => setCommunityOpen((open) => !open)}
            >
              <span className={styles.itemNumber}>02</span>
              <span className={styles.itemLabel}>Community</span>
              <span className={styles.itemTag}>Recognition &amp; Archive</span>
              <span className={`${styles.itemArrow} ${communityOpen ? styles.itemArrowOpen : ""}`}>⌄</span>
            </button>
            <div className={`${styles.subMenu} ${communityOpen ? styles.subMenuOpen : ""}`}>
              {communityLinks.map((link, index) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`${styles.menuItem} ${styles.subMenuItem} ${isActive ? styles.menuItemActive : ""}`}
                    role="menuitem"
                    onMouseMove={handleNavGlowMove}
                    onClick={() => {
                      setMenuOpen(false);
                      setCommunityOpen(false);
                    }}
                  >
                    <span className={styles.itemNumber}>{String(index + 1).padStart(2, "0")}</span>
                    <span className={styles.itemLabel}>{link.label}</span>
                    <span className={styles.itemTag}>{link.tag}</span>
                    <span className={styles.itemArrow}>↗</span>
                  </Link>
                );
              })}
            </div>
          </div>
          {directLinks.map((link, index) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`${styles.menuItem} ${isActive ? styles.menuItemActive : ""}`}
                role="menuitem"
                onMouseMove={handleNavGlowMove}
                onClick={() => setMenuOpen(false)}
              >
                <span className={styles.itemNumber}>{String(index + 3).padStart(2, "0")}</span>
                <span className={styles.itemLabel}>{link.label}</span>
                <span className={styles.itemTag}>{link.tag}</span>
                <span className={styles.itemArrow}>↗</span>
              </Link>
            );
          })}
        </div>

        <div className={styles.dropdownFooter}>
          <span className={styles.dropdownFooterText}>
            Advait Collective · Autonomous Systems &amp; Open Architecture
          </span>
        </div>
      </div>
    </header>
  );
}
