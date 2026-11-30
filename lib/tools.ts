import { DATASETS, runQuery, type DatasetName } from "./nfl";
import * as espn from "./espn";
import { cfbdQuery, CFBD_ENDPOINTS } from "./cfbd";

// Tool definitions sent to Claude. Two are "display" tools (chart/image): the server just
// acknowledges them and the browser renders them from the tool_use input.
export const TOOLS = [
  {
    name: "query_nfl_data",
    description:
      "Query free nflverse NFL datasets (no key needed). Datasets: " +
      Object.entries(DATASETS).map(([k, v]) => `${k} = ${v.desc}`).join("; ") +
      ". Filter with exact-match `filters` (e.g. {position:'QB'}, {team:'KC'}), substring `search` on player/team names, sort, limit (max 500), and pick `columns`. " +
      "Key player columns: player_display_name, position, recent_team (season) / team (week), games, passing_yards, passing_tds, passing_interceptions, passing_epa, passing_cpoe, completions, attempts, carries, rushing_yards, rushing_tds, rushing_epa, receptions, targets, receiving_yards, receiving_tds, receiving_epa, target_share, air_yards_share, wopr, def_sacks, def_interceptions, fantasy_points_ppr, headshot_url; weekly adds week, opponent_team. " +
      "Team columns use team abbreviations (KC, SF...). Schedule columns: week, gameday, home_team, away_team, home_score, away_score, spread_line, total_line, roof, home_qb_name, away_qb_name, home_coach, away_coach. Call with `describe_columns: true` to list every column of a dataset.",
    input_schema: {
      type: "object",
      properties: {
        dataset: { type: "string", enum: Object.keys(DATASETS) },
        season: { type: "integer", description: "NFL season year, e.g. 2025 (the season that starts in Sept 2025)" },
        filters: { type: "object", additionalProperties: { type: ["string", "number"] } },
        search: { type: "string" },
        sort_by: { type: "string" },
        descending: { type: "boolean", description: "default true" },
        limit: { type: "integer" },
        columns: { type: "array", items: { type: "string" } },
        describe_columns: { type: "boolean" },
      },
      required: ["dataset", "season"],
    },
  },
  {
    name: "espn_live",
    description:
      "Live/current football info from ESPN's public endpoints (no key): scoreboard (scores + betting lines for a week), standings, rankings (college polls: AP, Coaches, CFP), news, team (team id/logo lookup). league is 'nfl' or 'college-football'.",
    input_schema: {
      type: "object",
      properties: {
        league: { type: "string", enum: ["nfl", "college-football"] },
        view: { type: "string", enum: ["scoreboard", "standings", "rankings", "news", "team"] },
        week: { type: "integer" },
        seasontype: { type: "integer", description: "2 = regular season, 3 = postseason" },
        year: { type: "integer" },
        team: { type: "string", description: "for view=team" },
      },
      required: ["league", "view"],
    },
  },
  {
    name: "query_cfb_data",
    description:
      "College football stats from CollegeFootballData.com (needs the user's free CFBD_API_KEY; if it errors about a missing key, tell the user how to add it and fall back to espn_live). Endpoints: " +
      Object.keys(CFBD_ENDPOINTS).join(", ") +
      ". params are query params like {year, team, conference, week, category, seasonType}. Results can be large; always narrow by team/conference/week.",
    input_schema: {
      type: "object",
      properties: {
        endpoint: { type: "string", enum: Object.keys(CFBD_ENDPOINTS) },
        params: { type: "object", additionalProperties: { type: ["string", "number"] } },
        max_rows: { type: "integer", description: "truncate result list (default 60)" },
      },
      required: ["endpoint", "params"],
    },
  },
  {
    name: "show_chart",
    description:
      "Render a chart in the chat for the user. Use it whenever numbers are being compared, ranked, or trended — a good answer usually includes one. " +
      "`data` is an array of row objects. For bar/line: `x` is the category/x key, `series` lists the numeric keys to plot (up to 4). For scatter: `x` and a single series key are both numeric; set `label_key` to name each point. " +
      "Only plot numbers you actually retrieved with the data tools — never invent values.",
    input_schema: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["bar", "hbar", "line", "scatter"] },
        title: { type: "string" },
        subtitle: { type: "string", description: "source/season note, e.g. 'nflverse, 2025 regular season'" },
        x: { type: "string" },
        series: { type: "array", items: { type: "string" } },
        label_key: { type: "string" },
        x_label: { type: "string" },
        y_label: { type: "string" },
        data: { type: "array", items: { type: "object" } },
      },
      required: ["type", "title", "x", "series", "data"],
    },
  },
  {
    name: "show_image",
    description:
      "Show an image in the chat (player headshot via headshot_url from the nflverse data, team logo from ESPN, etc.). Only use URLs returned by the data tools.",
    input_schema: {
      type: "object",
      properties: { url: { type: "string" }, caption: { type: "string" } },
      required: ["url"],
    },
  },
] as const;

export const DISPLAY_TOOLS = new Set(["show_chart", "show_image"]);

function trunc(v: unknown, max = 24000) {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > max ? s.slice(0, max) + `\n...[truncated ${s.length - max} chars; narrow your query]` : s;
}

export async function executeTool(name: string, input: any): Promise<{ content: string; is_error?: boolean }> {
  try {
    if (DISPLAY_TOOLS.has(name)) return { content: "Displayed to the user." };

    if (name === "query_nfl_data") {
      const dataset = input.dataset as DatasetName;
      if (!Object.hasOwn(DATASETS, dataset)) return { content: `Unknown dataset ${dataset}`, is_error: true };
      const r = await runQuery({ ...input, dataset, limit: input.limit ?? 25 });
      if (input.describe_columns) return { content: trunc({ columns: r.columns, total_rows: r.total }) };
      return { content: trunc({ total_matching: r.total, returned: r.returned, rows: r.rows }) };
    }

    if (name === "espn_live") {
      const league = input.league;
      switch (input.view) {
        case "scoreboard": return { content: trunc(await espn.scoreboard(league, input)) };
        case "standings": return { content: trunc(await espn.standings(league, input.year)) };
        case "rankings": return league === "nfl" ? { content: "ESPN rankings are college-only; use standings for the NFL.", is_error: true } : { content: trunc(await espn.rankings()) };
        case "news": return { content: trunc(await espn.news(league)) };
        case "team": return { content: trunc((await espn.teamInfo(league, input.team ?? "")) ?? "Team not found") };
      }
      return { content: "Unknown view", is_error: true };
    }

    if (name === "query_cfb_data") {
      const data = await cfbdQuery(input.endpoint, input.params ?? {});
      const max = input.max_rows ?? 60;
      const out = Array.isArray(data) ? { total: data.length, rows: data.slice(0, max) } : data;
      return { content: trunc(out) };
    }

    return { content: `Unknown tool ${name}`, is_error: true };
  } catch (e: any) {
    return { content: `Tool error: ${e?.message ?? e}`, is_error: true };
  }
}
