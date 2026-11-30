"use client";
import { useEffect, useState } from "react";
import DataTable from "./DataTable";

const DS = { player_season: "Players — season", player_week: "Players — by week", team_season: "Teams — season", schedule: "Schedule & results" } as const;
const COLS: Record<string, string[]> = {
  player_season: ["player_display_name", "position", "recent_team", "games", "passing_yards", "passing_tds", "passing_interceptions", "passing_epa", "carries", "rushing_yards", "rushing_tds", "receptions", "targets", "receiving_yards", "receiving_tds", "target_share", "def_sacks", "def_interceptions", "fantasy_points_ppr"],
  player_week: ["player_display_name", "position", "team", "week", "opponent_team", "passing_yards", "passing_tds", "rushing_yards", "rushing_tds", "receptions", "receiving_yards", "receiving_tds", "fantasy_points_ppr"],
  team_season: ["team", "games", "passing_yards", "passing_tds", "passing_interceptions", "passing_epa", "rushing_yards", "rushing_tds", "rushing_epa", "def_sacks", "def_interceptions", "penalties"],
  schedule: ["week", "gameday", "away_team", "away_score", "home_team", "home_score", "spread_line", "total_line", "roof", "away_qb_name", "home_qb_name"],
};
const DEFAULT_SORT: Record<string, string> = { player_season: "fantasy_points_ppr", player_week: "fantasy_points_ppr", team_season: "passing_yards", schedule: "week" };
const NOW = new Date();
const CUR = NOW.getMonth() >= 8 ? NOW.getFullYear() : NOW.getFullYear() - 1;
const YEARS = Array.from({ length: CUR - 2018 + 1 }, (_, i) => CUR - i);

export default function NflTab() {
  const [dataset, setDataset] = useState<keyof typeof DS>("player_season");
  const [season, setSeason] = useState(CUR);
  const [position, setPosition] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState(DEFAULT_SORT.player_season);
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { setSort(DEFAULT_SORT[dataset]); setDir(dataset === "schedule" ? "asc" : "desc"); }, [dataset]);
  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true); setErr("");
      const p = new URLSearchParams({ dataset, season: String(season), sort, dir, limit: "200" });
      if (q) p.set("q", q);
      if (position && dataset.startsWith("player")) p.set(["DL", "LB", "DB"].includes(position) ? "position_group" : "position", position);
      try {
        const r = await fetch(`/api/nfl?${p}`, { signal: ctl.signal });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setData(j);
      } catch (e: any) { if (e.name !== "AbortError") { setErr(e.message); setData(null); } }
      setLoading(false);
    }, 250);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [dataset, season, position, q, sort, dir]);

  return (
    <div>
      <div className="controls">
        <select value={dataset} onChange={(e) => setDataset(e.target.value as any)}>{Object.entries(DS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select value={season} onChange={(e) => setSeason(+e.target.value)}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
        {dataset.startsWith("player") && (
          <select value={position} onChange={(e) => setPosition(e.target.value)}>
            <option value="">All positions</option>{["QB", "RB", "WR", "TE", "K", "DL", "LB", "DB"].map((p) => <option key={p}>{p}</option>)}
          </select>
        )}
        <input placeholder="Search player / team…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="note">Source: nflverse (free, open data). {data && `${data.total} rows, showing ${data.returned}. `}{loading && "Loading…"} Click a column to sort. Ask Audible to chart anything here.</div>
      {err && <div className="err">{err}</div>}
      {data && <DataTable rows={data.rows} columns={COLS[dataset].filter((c) => data.columns.includes(c))} sort={sort} dir={dir}
        firstIsPlayer={dataset.startsWith("player")}
        onSort={(c) => { if (c === sort) setDir(dir === "asc" ? "desc" : "asc"); else { setSort(c); setDir("desc"); } }} />}
    </div>
  );
}
