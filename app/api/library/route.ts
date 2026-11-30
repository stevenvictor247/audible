import fs from "fs";
import { LIBRARY_FILE, DATA_DIR } from "@/lib/paths";

export const runtime = "nodejs";

type Item = { id: string; kind: "chart" | "analysis"; title: string; createdAt: string; spec?: unknown; text?: string; question?: string; tags?: string[] };

function read(): Item[] {
  try { return JSON.parse(fs.readFileSync(LIBRARY_FILE, "utf8")); } catch { return []; }
}
function write(items: Item[]) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LIBRARY_FILE, JSON.stringify(items, null, 2));
}

export async function GET() { return Response.json(read()); }

export async function POST(req: Request) {
  const body = await req.json();
  const item: Item = {
    id: crypto.randomUUID(),
    kind: body.kind === "chart" ? "chart" : "analysis",
    title: String(body.title ?? "Untitled").slice(0, 200),
    createdAt: new Date().toISOString(),
    spec: body.spec, text: body.text, question: body.question, tags: body.tags,
  };
  write([item, ...read()]);
  return Response.json(item);
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  write(read().filter((i) => i.id !== id));
  return Response.json({ ok: true });
}
