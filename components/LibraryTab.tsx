"use client";
import { useEffect, useState } from "react";
import Chart, { type ChartSpec } from "./Chart";

export interface LibItem { id: string; kind: "chart" | "analysis"; title: string; createdAt: string; spec?: ChartSpec; text?: string; question?: string }

export default function LibraryTab({ refreshKey }: { refreshKey: number }) {
  const [items, setItems] = useState<LibItem[]>([]);
  const [filter, setFilter] = useState<"all" | "chart" | "analysis">("all");
  const load = () => fetch("/api/library").then((r) => r.json()).then(setItems).catch(() => {});
  useEffect(() => { load(); }, [refreshKey]);
  const del = async (id: string) => { await fetch(`/api/library?id=${id}`, { method: "DELETE" }); load(); };
  const shown = items.filter((i) => filter === "all" || i.kind === filter);
  return (
    <div>
      <div className="controls">
        <select value={filter} onChange={(e) => setFilter(e.target.value as any)}><option value="all">All</option><option value="chart">Graphs</option><option value="analysis">Analyses</option></select>
        <span className="note">Saved to <code>library.json</code> in your data folder. Use ★ in the chat to add items.</span>
      </div>
      {!shown.length && <div className="note">Nothing saved yet. Ask Audible a question, then star a chart or answer.</div>}
      <div style={{ display: "grid", gap: 12 }}>
        {shown.map((i) => (
          <div key={i.id} className="card lib-item">
            <h4>{i.title}</h4>
            <div className="meta">{i.kind} · {new Date(i.createdAt).toLocaleString()}{i.question ? ` · “${i.question.slice(0, 80)}”` : ""}</div>
            {i.kind === "chart" && i.spec && <Chart spec={i.spec} />}
            {i.kind === "analysis" && <div style={{ whiteSpace: "pre-wrap" }}>{i.text}</div>}
            <button className="btn ghost sm" onClick={() => del(i.id)}>Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
