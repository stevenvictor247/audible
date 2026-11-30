import fs from "fs";
import path from "path";
import { parseCsv } from "./csv";
import { CACHE_DIR, ensureDirs } from "./paths";

// nflverse-data: free, open NFL data (play-by-play derived stats, schedules, players).
// https://github.com/nflverse/nflverse-data/releases
const BASE = "https://github.com/nflverse/nflverse-data/releases/download";
const TTL_MS = 6 * 60 * 60 * 1000;

export type Row = Record<string, string | number>;

export const DATASETS = {
  player_season: { desc: "NFL player season totals (regular season): passing, rushing, receiving, defense, kicking, EPA, CPOE, target share, WOPR", file: (s: number) => `stats_player/stats_player_reg_${s}.csv` },
  player_week: { desc: "NFL player game-by-game (weekly) stats", file: (s: number) => `stats_player/stats_player_week_${s}.csv` },
  team_season: { desc: "NFL team season totals (offense/defense components, EPA)", file: (s: number) => `stats_team/stats_team_reg_${s}.csv` },
  schedule: { desc: "NFL schedule and results with scores, spreads, totals, weather, QBs, coaches (all seasons 1999+)", file: (_s: number) => `schedules/games.csv` },
} as const;
export type DatasetName = keyof typeof DATASETS;

const mem = new Map<string, { at: number; rows: Row[] }>();

function coerce(rows: Record<string, string>[]): Row[] {
  return rows.map((r) => {
    const o: Row = {};
    for (const k in r) {
      const v = r[k];
      if (v === "" || v === "NA") o[k] = "";
      else if (/^-?\d+(\.\d+)?$/.test(v) && !/^0\d/.test(v)) o[k] = Number(v);
      else o[k] = v;
    }
    return o;
  });
}

async function download(rel: string): Promise<string> {
  ensureDirs();
  const cacheFile = path.join(CACHE_DIR, rel.replace(/\//g, "__"));
  try {
    const st = fs.statSync(cacheFile);
    if (Date.now() - st.mtimeMs < TTL_MS) return fs.readFileSync(cacheFile, "utf8");
  } catch {}
  const res = await fetch(`${BASE}/${rel}`, { redirect: "follow", signal: AbortSignal.timeout(60000) });
  if (!res.ok) {
    if (fs.existsSync(cacheFile)) return fs.readFileSync(cacheFile, "utf8"); // stale beats nothing
    throw new Error(`nflverse ${rel} -> HTTP ${res.status} (season may not exist yet)`);
  }
  const text = await res.text();
  fs.writeFileSync(cacheFile + ".tmp", text);
  fs.renameSync(cacheFile + ".tmp", cacheFile);
  return text;
}

export async function loadDataset(name: DatasetName, season: number): Promise<Row[]> {
  season = Math.trunc(Number(season));
  if (!Number.isFinite(season) || season < 1999 || season > new Date().getFullYear() + 1) throw new Error(`Invalid season ${season}`);
  const def = DATASETS[name];
  const rel = def.file(season);
  const key = `${name}:${season}`;
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.rows;
  let rows = coerce(parseCsv(await download(rel)));
  if (name === "schedule") rows = rows.filter((r) => Number(r.season) === season);
  mem.set(key, { at: Date.now(), rows });
  return rows;
}

export interface Query {
  dataset: DatasetName;
  season: number;
  filters?: Record<string, string | number>; // exact match (case-insensitive for strings)
  search?: string; // substring match on player_display_name / team / teams
  sort_by?: string;
  descending?: boolean;
  limit?: number;
  columns?: string[];
}

export async function runQuery(q: Query) {
  let rows = await loadDataset(q.dataset, q.season);
  const allColumns = rows.length ? Object.keys(rows[0]) : [];
  if (q.filters) {
    for (const [k, v] of Object.entries(q.filters)) {
      if (!allColumns.includes(k)) throw new Error(`Unknown filter column "${k}". Use describe_columns to list columns.`);
      rows = rows.filter((r) => String(r[k]).toLowerCase() === String(v).toLowerCase());
    }
  }
  if (q.search) {
    const s = q.search.toLowerCase();
    rows = rows.filter((r) =>
      ["player_display_name", "player_name", "team", "recent_team", "home_team", "away_team", "home_qb_name", "away_qb_name"].some((c) =>
        String(r[c] ?? "").toLowerCase().includes(s),
      ),
    );
  }
  if (q.sort_by && allColumns.includes(q.sort_by)) {
    const dir = q.descending === false ? 1 : -1;
    rows = [...rows].sort((a, b) => {
      const x = a[q.sort_by!], y = b[q.sort_by!];
      if (x === "" && y !== "") return 1;
      if (y === "" && x !== "") return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * dir;
    });
  }
  const total = rows.length;
  rows = rows.slice(0, Math.max(1, Math.min(Number(q.limit) || 25, 500)));
  if (q.columns?.length) {
    const keep = q.columns.filter((c) => allColumns.includes(c));
    rows = rows.map((r) => Object.fromEntries(keep.map((c) => [c, r[c]])));
  }
  return { total, returned: rows.length, columns: q.columns?.length ? q.columns : allColumns, rows };
}

export async function latestSeason(): Promise<number> {
  const now = new Date();
  let y = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1; // season starts Sept
  for (; y > 2018; y--) {
    try {
      const rows = await loadDataset("team_season", y);
      if (rows.length) return y;
    } catch {}
  }
  return 2024;
}
