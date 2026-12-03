"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type ReviewItem = { id: string; type: "projects" | "posts" | "resources"; title: string; description?: string | null; createdAt: string };

export default function DivisionReviewPage() {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [message, setMessage] = useState("Loading your division review queue…");
  useEffect(() => { fetch("/api/reviews").then(async (response) => {
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load review queue");
    setItems(data.items); setMessage(data.items.length ? "" : "No submissions in your division are waiting for review.");
  }).catch((error) => setMessage(error.message)); }, []);
  const review = async (item: ReviewItem, decision: "approved" | "rejected") => {
    const note = decision === "rejected" ? window.prompt("Reason for rejection (optional):") : "";
    if (note === null) return;
    const response = await fetch(`/api/admin/approvals/${item.type}/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, note }) });
    const data = await response.json();
    if (!response.ok) { setMessage(data.error || "Could not review this item."); return; }
    setItems((current) => current.filter((candidate) => candidate.id !== item.id));
  };
  return <main style={{ minHeight: "100vh", padding: "110px max(24px, 8vw)", background: "#080808", color: "#fff" }}>
    <Link href="/dashboard" style={{ color: "#c4b5fd" }}>← Dashboard</Link>
    <p style={{ color: "#a1a1aa", fontFamily: "monospace", marginTop: 32 }}>DIVISION REVIEW QUEUE</p>
    <h1 style={{ fontSize: "clamp(30px, 5vw, 54px)", margin: "0 0 24px" }}>Review your team&apos;s work</h1>
    {message && <p style={{ color: "#fcd34d" }}>{message}</p>}
    <div style={{ display: "grid", gap: 14, maxWidth: 850 }}>{items.map((item) => <article key={item.id} style={{ padding: 22, border: "1px solid #303038", borderRadius: 10, background: "#111113" }}>
      <small style={{ color: "#c4b5fd", fontFamily: "monospace" }}>{item.type.slice(0, -1).toUpperCase()}</small><h2 style={{ margin: "8px 0" }}>{item.title}</h2><p style={{ color: "#a1a1aa" }}>{item.description || "No description provided."}</p>
      <button onClick={() => review(item, "approved")} style={{ marginRight: 10, padding: "9px 14px", background: "#14532d", color: "#fff", border: 0, borderRadius: 5 }}>Approve</button><button onClick={() => review(item, "rejected")} style={{ padding: "9px 14px", background: "#7f1d1d", color: "#fff", border: 0, borderRadius: 5 }}>Reject</button>
    </article>)}</div>
  </main>;
}
