import * as espn from "@/lib/espn";
import { cfbdQuery, hasCfbdKey } from "@/lib/cfbd";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const view = u.searchParams.get("view") ?? "rankings";
  const num = (k: string) => (u.searchParams.get(k) ? Number(u.searchParams.get(k)) : undefined);
  try {
    switch (view) {
      case "rankings": return Response.json(await espn.rankings());
      case "scoreboard": return Response.json(await espn.scoreboard("college-football", { week: num("week"), year: num("year"), seasontype: num("seasontype") }));
      case "standings": return Response.json(await espn.standings("college-football", num("year")));
      case "news": return Response.json(await espn.news("college-football", 15));
      case "cfbd": {
        if (!hasCfbdKey()) return Response.json({ error: "CFBD_API_KEY not set — add a free key from collegefootballdata.com/key to .env.local" }, { status: 400 });
        const params: Record<string, string> = {};
        u.searchParams.forEach((v, k) => { if (k !== "view" && k !== "endpoint") params[k] = v; });
        const rows = await cfbdQuery(u.searchParams.get("endpoint") ?? "team_season_stats", params);
        return Response.json(Array.isArray(rows) ? rows.slice(0, 500) : rows);
      }
    }
    return Response.json({ error: "bad view" }, { status: 400 });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
