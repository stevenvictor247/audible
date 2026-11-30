// ESPN's public (undocumented) site API. No key. Unofficial and may change — treat as best-effort.
const SITE = "https://site.api.espn.com/apis/site/v2/sports/football";
const WEB = "https://site.web.api.espn.com/apis/v2/sports/football";

export type League = "nfl" | "college-football";

async function j(url: string) {
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error(`ESPN ${res.status} for ${url}`);
  return res.json();
}

export async function scoreboard(league: League, opts: { week?: number; seasontype?: number; year?: number; groups?: number } = {}) {
  const p = new URLSearchParams();
  if (opts.week) p.set("week", String(opts.week));
  if (opts.seasontype) p.set("seasontype", String(opts.seasontype));
  if (opts.year) p.set("dates", String(opts.year));
  if (league === "college-football") p.set("groups", String(opts.groups ?? 80)); // 80 = FBS
  p.set("limit", "200");
  const d = await j(`${SITE}/${league}/scoreboard?${p}`);
  return {
    week: d.week?.number,
    season: d.season?.year,
    games: (d.events ?? []).map((e: any) => {
      const c = e.competitions?.[0];
      const teams = (c?.competitors ?? []).map((t: any) => ({
        name: t.team?.displayName,
        abbr: t.team?.abbreviation,
        logo: t.team?.logo,
        score: t.score,
        rank: t.curatedRank?.current && t.curatedRank.current < 99 ? t.curatedRank.current : undefined,
        record: t.records?.[0]?.summary,
        homeAway: t.homeAway,
        winner: t.winner,
      }));
      return {
        id: e.id,
        date: e.date,
        status: e.status?.type?.shortDetail,
        venue: c?.venue?.fullName,
        odds: c?.odds?.[0]?.details,
        teams,
      };
    }),
  };
}

export async function standings(league: League, season?: number) {
  const d = await j(`${WEB}/${league}/standings?${season ? `season=${season}&` : ""}level=3`);
  const out: { group: string; teams: Record<string, any>[] }[] = [];
  const walk = (node: any) => {
    if (node.standings?.entries) {
      out.push({
        group: node.name ?? node.abbreviation ?? "",
        teams: node.standings.entries.map((e: any) => {
          const stats: Record<string, any> = {};
          for (const s of e.stats ?? []) stats[s.name] = s.displayValue ?? s.value;
          return { team: e.team?.displayName, logo: e.team?.logos?.[0]?.href, wins: stats.wins, losses: stats.losses, ties: stats.ties, pct: stats.winPercent, pointsFor: stats.pointsFor, pointsAgainst: stats.pointsAgainst, diff: stats.pointDifferential, streak: stats.streak };
        }),
      });
    }
    (node.children ?? []).forEach(walk);
  };
  walk(d);
  return out;
}

export async function rankings() {
  const d = await j(`${SITE}/college-football/rankings`);
  return (d.rankings ?? []).map((r: any) => ({
    poll: r.name,
    updated: r.headline ?? r.date,
    teams: (r.ranks ?? []).map((t: any) => ({
      rank: t.current,
      previous: t.previous,
      team: t.team?.displayName ?? (t.team?.location ? `${t.team.location} ${t.team.name ?? ""}`.trim() : t.team?.name),
      logo: t.team?.logos?.[0]?.href ?? t.team?.logo,
      record: t.recordSummary,
      points: t.points,
      firstPlaceVotes: t.firstPlaceVotes,
    })),
  }));
}

export async function news(league: League, limit = 10) {
  const d = await j(`${SITE}/${league}/news?limit=${limit}`);
  return (d.articles ?? []).map((a: any) => ({ headline: a.headline, description: a.description, published: a.published, link: a.links?.web?.href }));
}

export async function teamInfo(league: League, team: string) {
  const d = await j(`${SITE}/${league}/teams?limit=1000`);
  const all = d.sports?.[0]?.leagues?.[0]?.teams?.map((t: any) => t.team) ?? [];
  const q = team.trim().toLowerCase();
  if (!q) return null;
  const t = all.find((x: any) => [x.displayName, x.abbreviation, x.nickname, x.location, x.shortDisplayName].some((s: string) => s?.toLowerCase() === q)) ??
    all.find((x: any) => x.displayName?.toLowerCase().includes(q));
  if (!t) return null;
  return { id: t.id, name: t.displayName, abbr: t.abbreviation, logo: t.logos?.[0]?.href, color: t.color };
}
