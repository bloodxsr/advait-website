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
  const [error, setError] = useState("");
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

  const activeThread = thread?.member.id === selectedId ? thread : null;

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>MEMBER DIRECT MESSAGES</span>
            <h1>Messages</h1>
            <p>Private conversations between members.</p>
          </div>
        </header>

        <section className={styles.messagingLayout} aria-label="Messages">
          <aside className={styles.inbox}>
            <div className={styles.inboxHeading}>
              <h2>Inbox</h2>
              <span>{conversations.length}</span>
            </div>
            {loadingInbox ? (
              <p className={styles.emptyState}>Loading conversations…</p>
            ) : conversations.length === 0 ? (
              <p className={styles.emptyState}>Your conversations will appear here.</p>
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
                  >
                    <span className={styles.avatar}>
                      {conversation.memberAvatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={conversation.memberAvatarUrl} alt="" />
                      ) : (
                        initials(conversation.memberName)
                      )}
                    </span>
                    <span className={styles.conversationCopy}>
                      <span className={styles.conversationName}>{conversation.memberName}</span>
                      <span className={styles.lastMessage}>{conversation.lastMessage}</span>
                    </span>
                    {conversation.unreadCount > 0 && (
                      <span className={styles.unreadBadge}>{conversation.unreadCount}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </aside>

          <section className={styles.threadPanel} aria-label="Conversation">
            {error && <p className={styles.error} role="alert">{error}</p>}
            {!selectedId ? (
              <div className={styles.threadEmpty}>
                <h2>No conversation selected</h2>
                <p>Open a member profile and choose Message to start a conversation.</p>
              </div>
            ) : loadingThread && !activeThread ? (
              <div className={styles.threadEmpty}>Opening conversation…</div>
            ) : activeThread ? (
              <>
                <header className={styles.threadHeader}>
                  <span className={styles.avatar}>
                    {activeThread.member.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={activeThread.member.avatarUrl} alt="" />
                    ) : (
                      initials(activeThread.member.name)
                    )}
                  </span>
                  <div>
                    <h2>{activeThread.member.name}</h2>
                    <Link href={`/profile/${activeThread.member.id}`}>View profile</Link>
                  </div>
                </header>
                <div className={styles.messageList}>
                  {activeThread.messages.length === 0 ? (
                    <p className={styles.emptyState}>Say hello to start the conversation.</p>
                  ) : (
                    activeThread.messages.map((message) => (
                      <article
                        key={message.id}
                        className={`${styles.message} ${
                          message.senderId === activeThread.member.id ? styles.messageIncoming : styles.messageOutgoing
                        }`}
                      >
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
                    <span>{draft.length}/4000</span>
                    <button type="submit" disabled={sending || !draft.trim()}>
                      {sending ? "Sending…" : "Send"}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className={styles.threadEmpty}>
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
