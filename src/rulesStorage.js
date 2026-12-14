import { readFile, mkdir, writeFile, rename, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { privateFolder } from "./storage.js";

const rulesFile = new URL("rules.json", privateFolder);

export async function loadRules() {
  try {
    const rules = JSON.parse(await readFile(rulesFile, "utf8"));
    return Array.isArray(rules) ? rules : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

// Call inside withStorageLock so it cannot interleave with transaction writes.
export async function saveRules(rules) {
  await mkdir(privateFolder, { recursive: true });
  const temporaryFile = new URL(`rules-${randomUUID()}.tmp`, privateFolder);

  try {
    await writeFile(temporaryFile, JSON.stringify(rules, null, 2) + "\n", {
      encoding: "utf8", flag: "wx", mode: 0o600
    });
    await rename(temporaryFile, rulesFile);
  } finally {
    await rm(temporaryFile, { force: true });
  }
}
