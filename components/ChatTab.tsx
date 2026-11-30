"use client";
import { useEffect, useRef, useState } from "react";
import Chart, { type ChartSpec } from "./Chart";

type Part = { kind: "text"; text: string } | { kind: "chart"; spec: ChartSpec } | { kind: "image"; url: string; caption?: string };
interface Msg { role: "user" | "assistant"; parts: Part[]; status?: string; question?: string }

const SUGGEST = [
  "Who were the top 10 QBs by EPA per dropback last season? Chart it.",
  "Compare Mahomes and Allen's passing yards and TDs over the last 5 seasons.",
  "Which NFL teams outperformed their spread the most this year?",
  "Show me the current college football AP Top 25.",
  "Who are the top 15 receivers by target share this season?",
];

function textOf(m: Msg) { return m.parts.filter((p): p is { kind: "text"; text: string } => p.kind === "text").map((p) => p.text).join(""); }

function Rich({ text }: { text: string }) {
  // minimal **bold** support
  return <div className="txt">{text.split(/(\*\*[^*]+\*\*)/g).map((s, i) => s.startsWith("**") ? <b key={i}>{s.slice(2, -2)}</b> : <span key={i}>{s.replace(/^_\((.*)\)_$/gm, "($1)")}</span>)}</div>;
}

export default function ChatTab({ onSaved }: { onSaved: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState("");
  useEffect(() => { try { setToken(localStorage.getItem("audible_token") ?? ""); } catch {} }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs]);

  async function save(body: object) { await fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); onSaved(); }

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setErr(""); setInput(""); setBusy(true);
    const history = [...msgs, { role: "user", parts: [{ kind: "text", text }] } as Msg];
    setMsgs([...history, { role: "assistant", parts: [], status: "Thinking…", question: text }]);
    const update = (fn: (m: Msg) => void) => setMsgs((cur) => { const c = [...cur]; const last = { ...c[c.length - 1], parts: [...c[c.length - 1].parts] }; fn(last); c[c.length - 1] = last; return c; });
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { "x-access-token": token } : {}) }, body: JSON.stringify({ messages: history.map((m) => ({ role: m.role, content: textOf(m) || "(chart)" })) }) });
      if (res.status === 401) { const t = window.prompt("Access token for this Audible server:"); if (t) { try { localStorage.setItem("audible_token", t); } catch {} setToken(t); } }
      if (!res.ok || !res.body) { const j = await res.json().catch(() => ({})); throw new Error(j.error ?? `HTTP ${res.status}`); }
      const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        const chunks = buf.split("\n\n"); buf = chunks.pop() ?? "";
        for (const c of chunks) {
          if (!c.startsWith("data: ")) continue;
          const ev = JSON.parse(c.slice(6));
          if (ev.t === "text") update((m) => { const l = m.parts[m.parts.length - 1]; if (l?.kind === "text") m.parts[m.parts.length - 1] = { kind: "text", text: l.text + ev.d }; else m.parts.push({ kind: "text", text: ev.d }); m.status = undefined; });
          else if (ev.t === "status") update((m) => { m.status = ev.d; });
          else if (ev.t === "display") update((m) => { if (ev.name === "show_chart") m.parts.push({ kind: "chart", spec: ev.input }); else m.parts.push({ kind: "image", url: ev.input.url, caption: ev.input.caption }); });
          else if (ev.t === "error") throw new Error(ev.d);
        }
      }
    } catch (e: any) { setErr(e.message); }
    update((m) => { m.status = undefined; });
    setBusy(false);
  }

  return (
    <div className="chat">
      <div className="msgs">
        {!msgs.length && (
          <div className="hero">
            <h1>Ask Audible anything football</h1>
            <p>NFL and college. Real stats, charts, and context — pulled live from open data.</p>
            <div className="suggest" style={{ justifyContent: "center", marginTop: 18 }}>{SUGGEST.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => m.role === "user" ? <div key={i} className="msg user">{textOf(m)}</div> : (
          <div key={i} className="msg bot">
            {m.parts.map((p, j) => p.kind === "text" ? <Rich key={j} text={p.text} />
              : p.kind === "chart" ? <Chart key={j} spec={p.spec} onSave={() => save({ kind: "chart", title: p.spec.title, spec: p.spec, question: m.question })} />
              : <div key={j} className="img"><img src={/^https:\/\//.test(p.url) ? p.url : ""} alt={p.caption ?? ""} /><span>{p.caption}</span></div>)}
            {m.status && <div className="status">{m.status}</div>}
            {!m.status && !busy && textOf(m) && <button className="btn ghost sm" onClick={() => save({ kind: "analysis", title: (m.question ?? "Analysis").slice(0, 80), text: textOf(m), question: m.question })}>★ Save analysis</button>}
          </div>
        ))}
        {err && <div className="err">{err}</div>}
        <div ref={end} />
      </div>
      <div className="composer">
        <form onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <textarea rows={2} value={input} placeholder="Ask about any player, team, season, matchup…" onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }} />
          <button className="btn" disabled={busy || !input.trim()}>{busy ? "…" : "Send"}</button>
        </form>
      </div>
    </div>
  );
}
