import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 3001);
// There is no login yet, so listen on this computer only unless told otherwise.
const host = process.env.HOST ?? "127.0.0.1";

const dist = fileURLToPath(new URL("../web/dist/", import.meta.url));

const ai = process.env.ANTHROPIC_API_KEY
  ? {
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.ANTHROPIC_MODEL || undefined
    }
  : null;

createApp({ ai, staticDir: existsSync(dist) ? dist : null }).listen(port, host, () => {
  console.log(`API listening on http://${host}:${port}`);
  console.log(ai ? "AI categorization: on" : "AI categorization: off (set ANTHROPIC_API_KEY)");
});
