import Anthropic from "@anthropic-ai/sdk";
import { TOOLS, DISPLAY_TOOLS, executeTool } from "@/lib/tools";
import { systemWithDate } from "@/lib/system";

export const runtime = "nodejs";
export const maxDuration = 300;

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const EFFORT = process.env.CLAUDE_EFFORT || "high";
const MAX_TURNS = 10;
const MAX_MESSAGES = 40;
const MAX_CHARS = 8000;

const STATUS: Record<string, (i: any) => string> = {
  query_nfl_data: (i) => `Pulling NFL ${String(i.dataset ?? "").replace("_", " ")} data (${i.season})…`,
  espn_live: (i) => `Checking ESPN ${i.view}…`,
  query_cfb_data: (i) => `Querying CollegeFootballData ${i.endpoint}…`,
};

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "ANTHROPIC_API_KEY is not set. Copy .env.example to .env.local and add your key." }, { status: 500 });
  }
  // Optional shared secret so a public deployment can't burn your API key.
  if (process.env.ACCESS_TOKEN && req.headers.get("x-access-token") !== process.env.ACCESS_TOKEN) {
    return Response.json({ error: "Access token required (ACCESS_TOKEN is set on the server)." }, { status: 401 });
  }
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad JSON" }, { status: 400 }); }
  const incoming = body?.messages;
  if (!Array.isArray(incoming) || !incoming.length || incoming.length > MAX_MESSAGES ||
      incoming.some((m: any) => (m?.role !== "user" && m?.role !== "assistant") || typeof m?.content !== "string" || m.content.length > MAX_CHARS)) {
    return Response.json({ error: `messages must be 1-${MAX_MESSAGES} items of {role, content<=${MAX_CHARS} chars}` }, { status: 400 });
  }
  const client = new Anthropic();
  const messages: Anthropic.MessageParam[] = incoming.map((m: any) => ({ role: m.role, content: m.content }));

  const enc = new TextEncoder();
  let closed = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => { if (closed) return; try { controller.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`)); } catch { closed = true; } };
      try {
        let finished = false;
        for (let turn = 0; turn < MAX_TURNS && !closed; turn++) {
          const params: any = {
            model: MODEL,
            max_tokens: 16000,
            system: systemWithDate(),
            tools: TOOLS,
            messages,
            output_config: { effort: EFFORT },
            cache_control: { type: "ephemeral" },
          };
          if (/opus-5|fable|sonnet-5-5/.test(MODEL)) {
            params.betas = ["server-side-fallback-2026-07-01"];
            params.fallbacks = "default";
          }
          const s = (client.beta.messages as any).stream(params, { signal: req.signal });
          let first = true;
          s.on("text", (d: string) => { send({ t: "text", d: first && turn > 0 ? "\n\n" + d : d }); first = false; });
          const msg: Anthropic.Message = await s.finalMessage();

          if (msg.stop_reason === "refusal") { send({ t: "text", d: "\n\n_(That request was declined by the model's safety filters.)_" }); finished = true; break; }
          if (msg.stop_reason === "max_tokens") send({ t: "text", d: "\n\n_(Response hit the length limit.)_" });

          // After a server-side fallback, blocks before the last `fallback` block that the new model
          // can't read (thinking / tool_use) must be dropped, along with their tool results.
          let content: any[] = msg.content as any[];
          const lastFb = content.map((b) => b.type).lastIndexOf("fallback");
          if (lastFb > 0) content = content.filter((b, i) => i >= lastFb || !["thinking", "redacted_thinking", "tool_use"].includes(b.type));
          messages.push({ role: "assistant", content });
          if (msg.stop_reason === "pause_turn") continue;

          const uses = content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
          if (!uses.length || msg.stop_reason !== "tool_use") { finished = true; break; }

          const results = await Promise.all(uses.map(async (u) => {
            if (DISPLAY_TOOLS.has(u.name)) send({ t: "display", name: u.name, input: u.input });
            else send({ t: "status", d: STATUS[u.name]?.(u.input) ?? `Running ${u.name}…` });
            const r = await executeTool(u.name, u.input);
            return { type: "tool_result", tool_use_id: u.id, content: r.content, ...(r.is_error ? { is_error: true } : {}) } as Anthropic.ToolResultBlockParam;
          }));
          messages.push({ role: "user", content: results });
        }
        if (!finished && !closed) send({ t: "text", d: "\n\n_(Stopped after too many tool steps — ask a narrower question.)_" });
        send({ t: "done" });
      } catch (e: any) {
        if (!closed) send({ t: "error", d: e instanceof Anthropic.APIError ? `Claude API error ${e.status}: ${e.message}` : String(e?.message ?? e) });
      } finally {
        if (!closed) { closed = true; try { controller.close(); } catch {} }
      }
    },
    cancel() { closed = true; },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" } });
}
