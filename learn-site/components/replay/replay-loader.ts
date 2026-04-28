import fs from "node:fs/promises";
import { ReplayDataSchema, type ReplayData } from "./replay-types";

export function validateReplay(data: unknown): ReplayData {
  return ReplayDataSchema.parse(data);
}

export async function loadReplay(absPath: string): Promise<ReplayData> {
  const raw = await fs.readFile(absPath, "utf8");
  const json = JSON.parse(raw);
  return validateReplay(json);
}
