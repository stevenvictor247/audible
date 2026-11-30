import path from "path";
import fs from "fs";

export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), "data");
export const CACHE_DIR = path.join(DATA_DIR, "cache");
export const LIBRARY_FILE = path.join(DATA_DIR, "library.json");

export function ensureDirs() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}
