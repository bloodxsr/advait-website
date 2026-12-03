"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./messages.module.css";

interface Conversation {
  memberId: string;
  memberName: string;
  memberAvatarUrl: string | null;
  lastMessage: string;
  createdAt: string;
  unreadCount: number;
}

interface ThreadMessage {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

interface Thread {
  member: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
  messages: ThreadMessage[];
}

function initials(name: string) {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatMessageDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function MessagesClient({
  initialRecipientId,
}: {
  initialRecipientId: string;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(initialRecipientId);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [thread, setThread] = useState<Thread | null>(null);
  const [draft, setDraft] = useState("");
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [error, setError] = useState("");
  const [mobileInboxOpen, setMobileInboxOpen] = useState(!initialRecipientId);
  const endOfThreadRef = useRef<HTMLDivElement>(null);

  const loadInbox = useCallback(async () => {
    const response = await fetch("/api/messages", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Could not load your inbox.");
    }
    setConversations(data.conversations || []);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/messages", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Could not load your inbox.");
        }
        if (!active) return;
        const inbox = data.conversations || [];
        setConversations(inbox);
        if (!initialRecipientId && inbox.length > 0) {
          setSelectedId((current) => current || inbox[0].memberId);
          setMobileInboxOpen(false);
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load your inbox.");
        }
      } finally {
        if (active) setLoadingInbox(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [initialRecipientId]);

  useEffect(() => {
    if (!selectedId) return;

    let active = true;
    async function loadThread() {
      setLoadingThread(true);
      setError("");
      try {
        const response = await fetch(`/api/messages?with=${encodeURIComponent(selectedId)}`, {
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Could not open this conversation.");
        }
        if (active) {
          setThread(data.thread);
          await loadInbox();
        }
      } catch (loadError) {
        if (active) {
          setThread(null);
          setError(loadError instanceof Error ? loadError.message : "Could not open this conversation.");
        }
      } finally {
        if (active) setLoadingThread(false);
      }
    }

    loadThread();
    return () => {
      active = false;
    };
  }, [loadInbox, selectedId]);

  useEffect(() => {
    endOfThreadRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [thread?.messages]);

  const openConversation = (memberId: string) => {
    setSelectedId(memberId);
    setDraft("");
    setError("");
    setMobileInboxOpen(false);
    router.replace(`/messages?with=${encodeURIComponent(memberId)}`, { scroll: false });
  };

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !selectedId || sending) return;

    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: selectedId, body }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not send message.");
      }
      setThread((current) =>
        current
          ? { ...current, messages: [...current.messages, data.message] }
          : current
      );
      setDraft("");
      await loadInbox();
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  const handleBlock = async () => {
    if (!activeThread || blocking || !window.confirm(`Block ${activeThread.member.name}?`)) {
      return;
    }

    setBlocking(true);
    setError("");
    try {
      const response = await fetch("/api/messages/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: activeThread.member.id }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not block this member.");
      }

      setThread(null);
      setSelectedId("");
      setMobileInboxOpen(true);
      router.replace("/messages", { scroll: false });
      await loadInbox();
    } catch (blockError) {
      setError(blockError instanceof Error ? blockError.message : "Could not block this member.");
    } finally {
      setBlocking(false);
    }
  };

  const activeThread = thread?.member.id === selectedId ? thread : null;
  const unreadTotal = conversations.reduce(
    (total, conversation) => total + conversation.unreadCount,
    0
  );

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.headingCopy}>
            <Link href="/dashboard" className={styles.backLink}>
              ← Dashboard
            </Link>
            <span className={styles.eyebrow}>ADVAIT COLLECTIVE / PRIVATE CHANNEL</span>
            <h1>
              Messages<span>.</span>
            </h1>
            <p>A quieter place to connect with the people building alongside you.</p>
          </div>
          <div className={styles.headerMeta}>
            <span className={styles.secureMark}>
              <span /> PRIVATE BY DEFAULT
            </span>
            <div className={styles.headerCount}>
              <strong>{conversations.length.toString().padStart(2, "0")}</strong>
              <span>CONVERSATIONS</span>
            </div>
          </div>
        </header>

        <section
          className={`${styles.messagingLayout} ${
            mobileInboxOpen ? styles.mobileInboxOpen : styles.mobileThreadOpen
          }`}
          aria-label="Messages"
        >
          <aside className={styles.inbox}>
            <div className={styles.inboxHeading}>
              <div>
                <span className={styles.sectionEyebrow}>YOUR SPACE</span>
                <h2>Inbox</h2>
              </div>
              <span className={styles.inboxCount}>
                {unreadTotal > 0 ? `${unreadTotal} new` : "ALL CAUGHT UP"}
              </span>
            </div>
            {loadingInbox ? (
              <div className={styles.inboxState}>
                <span className={styles.stateMark}>···</span>
                <p>Loading your conversations</p>
              </div>
            ) : conversations.length === 0 ? (
              <div className={styles.inboxState}>
                <span className={styles.stateMark}>01</span>
                <p>Your conversations will appear here.</p>
                <span>Visit a member profile and start a conversation.</span>
              </div>
            ) : (
              <div className={styles.conversationList}>
                {conversations.map((conversation) => (
                  <button
                    key={conversation.memberId}
                    type="button"
                    className={`${styles.conversation} ${
                      selectedId === conversation.memberId ? styles.conversationActive : ""
                    }`}
                    onClick={() => openConversation(conversation.memberId)}
                    aria-current={selectedId === conversation.memberId ? "true" : undefined}
                  >
                    <span className={styles.avatarFrame}>
                      <span className={styles.avatar}>
                        {conversation.memberAvatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={conversation.memberAvatarUrl} alt="" />
                        ) : (
                          initials(conversation.memberName)
                        )}
                      </span>
                      {conversation.unreadCount > 0 && <span className={styles.unreadDot} />}
                    </span>
                    <span className={styles.conversationCopy}>
                      <span className={styles.conversationTopline}>
                        <span className={styles.conversationName}>{conversation.memberName}</span>
                        {conversation.unreadCount > 0 && (
                          <span className={styles.unreadBadge}>{conversation.unreadCount}</span>
                        )}
                      </span>
                      <span className={styles.lastMessage}>{conversation.lastMessage}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </aside>

          <section className={styles.threadPanel} aria-label="Conversation">
            {error && <p className={styles.error} role="alert">{error}</p>}
            {!selectedId ? (
              <div className={styles.threadEmpty}>
                <span className={styles.emptyGlyph}>+</span>
                <span className={styles.sectionEyebrow}>A NOTE TO A FELLOW BUILDER</span>
                <h2>Good work starts with a conversation.</h2>
                <p>Choose someone from your inbox, or visit a member profile to send the first message.</p>
                <Link href="/team" className={styles.discoverLink}>
                  Explore the team <span>↗</span>
                </Link>
              </div>
            ) : loadingThread && !activeThread ? (
              <div className={styles.threadEmpty}>
                <span className={styles.loadingMark} />
                <p>Opening your conversation…</p>
              </div>
            ) : activeThread ? (
              <>
                <header className={styles.threadHeader}>
                  <button
                    className={styles.mobileBack}
                    type="button"
                    onClick={() => setMobileInboxOpen(true)}
                    aria-label="Back to inbox"
                  >
                    ←
                  </button>
                  <span className={styles.avatarFrame}>
                    <span className={styles.avatar}>
                      {activeThread.member.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={activeThread.member.avatarUrl} alt="" />
                      ) : (
                        initials(activeThread.member.name)
                      )}
                    </span>
                  </span>
                  <div className={styles.threadIdentity}>
                    <span className={styles.sectionEyebrow}>CONVERSATION WITH</span>
                    <h2>{activeThread.member.name}</h2>
                  </div>
                  <Link href={`/profile/${activeThread.member.id}`} className={styles.profileLink}>
                    View profile <span>↗</span>
                  </Link>
                  <button
                    className={styles.blockButton}
                    type="button"
                    onClick={handleBlock}
                    disabled={blocking}
                  >
                    {blocking ? "Blocking…" : "Block"}
                  </button>
                </header>
                <div className={styles.conversationNotice}>
                  <span className={styles.lockMark}>⌑</span>
                  <span>Private conversation</span>
                  <span className={styles.noticeRule} />
                  <span>Only you and {activeThread.member.name.split(" ")[0]} can see these messages.</span>
                </div>
                <div className={styles.messageList}>
                  {activeThread.messages.length === 0 ? (
                    <div className={styles.firstMessage}>
                        <span className={styles.firstMessageMark}>+</span>
                      <p>This is the beginning of your conversation.</p>
                      <span>Say hello to get things started.</span>
                    </div>
                  ) : (
                    activeThread.messages.map((message) => (
                      <article
                        key={message.id}
                        className={`${styles.message} ${
                          message.senderId === activeThread.member.id ? styles.messageIncoming : styles.messageOutgoing
                        }`}
                      >
                        <span className={styles.messageSender}>
                          {message.senderId === activeThread.member.id ? activeThread.member.name : "YOU"}
                        </span>
                        <p>{message.body}</p>
                        <time dateTime={message.createdAt}>{formatMessageDate(message.createdAt)}</time>
                      </article>
                    ))
                  )}
                  <div ref={endOfThreadRef} />
                </div>
                <form className={styles.composer} onSubmit={handleSend}>
                  <label className={styles.srOnly} htmlFor="message-draft">Write a message</label>
                  <textarea
                    id="message-draft"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Write a message…"
                    maxLength={4000}
                    rows={2}
                  />
                  <div className={styles.composerFooter}>
                    <span className={styles.composerHint}>
                      <span className={styles.enterMark}>↵</span>
                      {draft.length}/4000
                    </span>
                    <button type="submit" disabled={sending || !draft.trim()}>
                      {sending ? "Sending…" : "Send message"}
                      <span>↗</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className={styles.threadEmpty}>
                <span className={styles.emptyGlyph}>—</span>
                <h2>Conversation unavailable</h2>
                <p>That member could not be found.</p>
              </div>
            )}
          </section>
        </section>
      </div>
    </main>
  );
}
