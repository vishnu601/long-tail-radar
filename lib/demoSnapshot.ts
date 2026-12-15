import { readFile } from "node:fs/promises";
import path from "node:path";

const SNAPSHOT_DIR = path.join(process.cwd(), "data", "demo-snapshot");

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "1";
}

export async function readSnapshot<T>(fileName: string): Promise<T> {
  const raw = await readFile(path.join(SNAPSHOT_DIR, fileName), "utf-8");
  return JSON.parse(raw) as T;
}
