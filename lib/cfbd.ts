// CollegeFootballData.com — free API but needs a (free) key: https://collegefootballdata.com/key
const BASE = "https://api.collegefootballdata.com";

export const hasCfbdKey = () => !!process.env.CFBD_API_KEY;

export async function cfbd(pathAndQuery: string) {
  const key = process.env.CFBD_API_KEY;
  if (!key) throw new Error("CFBD_API_KEY is not set. Get a free key at https://collegefootballdata.com/key and add it to .env.local");
  const res = await fetch(`${BASE}${pathAndQuery}`, { headers: { Authorization: `Bearer ${key}` }, next: { revalidate: 600 } });
  if (!res.ok) throw new Error(`CFBD ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

// Whitelisted endpoints so the model can't call arbitrary paths.
export const CFBD_ENDPOINTS: Record<string, string> = {
  team_season_stats: "/stats/season",   // year, team?, conference?
  player_season_stats: "/stats/player/season", // year, team?, conference?, category?
  games: "/games",                      // year, week?, team?, conference?, seasonType?
  rankings: "/rankings",                // year, week?, seasonType?
  team_records: "/records",             // year, team?, conference?
  sp_ratings: "/ratings/sp",            // year, team?
  elo_ratings: "/ratings/elo",          // year, team?, conference?
  recruiting_teams: "/recruiting/teams",// year, team?
  advanced_team_stats: "/stats/season/advanced", // year, team?
};

export async function cfbdQuery(endpoint: string, params: Record<string, string | number | undefined>) {
  const path = Object.hasOwn(CFBD_ENDPOINTS, endpoint) ? CFBD_ENDPOINTS[endpoint] : undefined;
  if (!path) throw new Error(`Unknown CFBD endpoint "${endpoint}". Valid: ${Object.keys(CFBD_ENDPOINTS).join(", ")}`);
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") p.set(k, String(v));
  return cfbd(`${path}?${p}`);
}
