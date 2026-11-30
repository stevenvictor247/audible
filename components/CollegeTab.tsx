"use client";
import { useEffect, useState } from "react";
import DataTable from "./DataTable";

const NOW = new Date();
const CUR = NOW.getMonth() >= 8 ? NOW.getFullYear() : NOW.getFullYear() - 1;
const VIEWS = { rankings: "Rankings (AP / Coaches / CFP)", scoreboard: "Scoreboard", standings: "Standings", news: "News", cfbd: "Team stats (CFBD key)" } as const;

export default function CollegeTab() {
  const [view, setView] = useState<keyof typeof VIEWS>("rankings");
  const [week, setWeek] = useState("");
  const [year, setYear] = useState(String(CUR));
  const [endpoint, setEndpoint] = useState("team_season_stats");
  const [team, setTeam] = useState("");
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const ctl = new AbortController();
    const timer = setTimeout(() => {
    setLoading(true); setErr(""); setData(null);
    const p = new URLSearchParams({ view });
    if (view === "scoreboard" && week) p.set("week", week);
    if (view !== "rankings" && view !== "news") p.set("year", year);
    if (view === "cfbd") { p.set("endpoint", endpoint); if (team) p.set("team", team); }
    fetch(`/api/cfb?${p}`, { signal: ctl.signal }).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setData(j); })
      .catch((e) => { if (e.name !== "AbortError") setErr(e.message); }).finally(() => { if (!ctl.signal.aborted) setLoading(false); });
    }, 300);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [view, week, year, endpoint, team]);

  const flat = view === "cfbd" && Array.isArray(data) ? data.map((r: any) => Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v !== "object"))) : [];
  return (
    <div>
      <div className="controls">
        <select value={view} onChange={(e) => setView(e.target.value as any)}>{Object.entries(VIEWS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        {view !== "rankings" && view !== "news" && <input style={{ width: 90 }} value={year} onChange={(e) => setYear(e.target.value)} placeholder="Year" />}
        {view === "scoreboard" && <input style={{ width: 90 }} value={week} onChange={(e) => setWeek(e.target.value)} placeholder="Week" />}
        {view === "cfbd" && <>
          <select value={endpoint} onChange={(e) => setEndpoint(e.target.value)}>{["team_season_stats", "advanced_team_stats", "player_season_stats", "team_records", "sp_ratings", "elo_ratings", "recruiting_teams", "games", "rankings"].map((x) => <option key={x}>{x}</option>)}</select>
          <input placeholder="Team (e.g. Georgia)" value={team} onChange={(e) => setTeam(e.target.value)} />
        </>}
      </div>
      <div className="note">{view === "cfbd" ? "Source: CollegeFootballData.com (free API key required)." : "Source: ESPN public endpoints (no key; unofficial)."} {loading && "Loading…"}</div>
      {err && <div className="err">{err}</div>}

      {view === "rankings" && Array.isArray(data) && data.map((poll: any) => (
        <div key={poll.poll} className="card" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: "0 0 8px" }}>{poll.poll}</h3>
          <DataTable rows={poll.teams.map((t: any) => ({ rank: t.rank, team: t.team, record: t.record, points: t.points, previous: t.previous }))} columns={["rank", "team", "record", "points", "previous"]} />
        </div>
      ))}
      {view === "scoreboard" && data?.games && (<>
        <div className="note">Week {data.week} · {data.season}</div>
        <div className="grid2">{data.games.map((g: any) => (
          <div key={g.id} className="card game">
            {g.teams.map((t: any) => (<div className="t" key={t.abbr}>{t.logo && <img src={t.logo} alt="" />}<span>{t.rank ? `#${t.rank} ` : ""}{t.name}</span><b>{t.score}</b></div>))}
            <div className="meta">{g.status}{g.odds ? ` · ${g.odds}` : ""}</div>
          </div>))}</div>
      </>)}
      {view === "standings" && Array.isArray(data) && data.map((g: any) => (
        <div key={g.group} className="card" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: "0 0 8px" }}>{g.group}</h3>
          <DataTable rows={g.teams} columns={["team", "wins", "losses", "pct", "pointsFor", "pointsAgainst"]} />
        </div>
      ))}
      {view === "news" && Array.isArray(data) && data.map((a: any) => (
        <div key={a.link} className="card" style={{ marginBottom: 10 }}><a href={a.link} target="_blank" rel="noreferrer"><b>{a.headline}</b></a><div className="note">{a.description}</div></div>
      ))}
      {view === "cfbd" && flat.length > 0 && <DataTable rows={flat} columns={Object.keys(flat[0]).slice(0, 14)} />}
    </div>
  );
}
