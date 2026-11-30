import { runQuery, latestSeason, DATASETS, type DatasetName } from "@/lib/nfl";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const dataset = (u.searchParams.get("dataset") ?? "player_season") as DatasetName;
  if (!Object.hasOwn(DATASETS, dataset)) return Response.json({ error: "bad dataset" }, { status: 400 });
  const season = Number(u.searchParams.get("season")) || (await latestSeason());
  const filters: Record<string, string> = {};
  for (const k of ["position", "position_group", "recent_team", "team", "week", "game_type"]) {
    const v = u.searchParams.get(k);
    if (v) filters[k] = v;
  }
  try {
    const r = await runQuery({
      dataset, season, filters,
      search: u.searchParams.get("q") ?? undefined,
      sort_by: u.searchParams.get("sort") ?? undefined,
      descending: u.searchParams.get("dir") !== "asc",
      limit: Number(u.searchParams.get("limit")) || 100,
    });
    return Response.json({ season, ...r });
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
