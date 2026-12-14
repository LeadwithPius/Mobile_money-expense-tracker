import { createServer as createHttpServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { importMessages } from "../src/importService.js";
import { loadTransactions } from "../src/storage.js";
import { loadRules } from "../src/rulesStorage.js";
import { reviewTransaction, ReviewError, transactionId } from "../src/reviewService.js";
import { summarizeTransactions } from "../src/summaryService.js";
import { createAiEnricher } from "../src/aiCategorizer.js";
import { PAYMENT_CATEGORIES, RECEIVED_CATEGORIES } from "../src/categories.js";

const MAX_BODY = 1_000_000;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(payload);
}

async function readJson(req) {
  let size = 0;
  const chunks = [];

  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, "Request is too large.");
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }
}

// Strips internals the UI does not need and adds a stable id.
function publicTransaction(t) {
  return {
    id: transactionId(t),
    type: t.type,
    amount: t.amount,
    fee: t.fee,
    counterparty: t.counterparty,
    occurredAt: t.occurredAt,
    category: t.category,
    categorySource: t.categorySource,
    aiConfidence: t.aiConfidence ?? null,
    needsCategoryReview: t.needsCategoryReview,
    countsAsExpense: t.countsAsExpense
  };
}

async function serveStatic(staticDir, pathname, res) {
  const root = resolve(staticDir);
  const requested = normalize(join(root, pathname === "/" ? "index.html" : pathname));

  if (requested !== root && !requested.startsWith(root + sep)) {
    throw new HttpError(403, "Forbidden.");
  }

  let file = requested;

  try {
    if (!(await stat(file)).isFile()) throw new Error();
  } catch {
    file = join(root, "index.html"); // single-page app fallback
  }

  let content;
  try {
    content = await readFile(file);
  } catch {
    throw new HttpError(404, "Not found.");
  }

  res.writeHead(200, {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    "cache-control": file.endsWith("sw.js") ? "no-cache" : "public, max-age=300"
  });
  res.end(content);
}

export function createApp({ ai = null, staticDir = null } = {}) {
  const enrich = createAiEnricher(ai);

  async function route(req, res) {
    const url = new URL(req.url, "http://localhost");
    const { pathname } = url;

    if (!pathname.startsWith("/api/")) {
      if (staticDir && req.method === "GET") {
        return serveStatic(staticDir, decodeURIComponent(pathname), res);
      }
      throw new HttpError(404, "Not found.");
    }

    if (req.method === "GET" && pathname === "/api/health") {
      return send(res, 200, { ok: true, aiEnabled: Boolean(enrich) });
    }

    if (req.method === "GET" && pathname === "/api/categories") {
      return send(res, 200, {
        payment: PAYMENT_CATEGORIES,
        received: RECEIVED_CATEGORIES
      });
    }

    if (req.method === "POST" && pathname === "/api/import") {
      const { text } = await readJson(req);
      if (typeof text !== "string" || !text.trim()) {
        throw new HttpError(400, "Paste at least one message.");
      }
      const rules = await loadRules();
      const result = await importMessages(text, { rules, enrich });
      return send(res, 200, {
        messagesRead: result.messagesRead,
        added: result.added,
        duplicates: result.duplicates,
        failed: result.failed,
        needsReview: result.needsReview,
        aiApplied: result.aiApplied,
        aiError: result.aiError,
        addedTransactions: result.addedTransactions.map(publicTransaction)
      });
    }

    if (req.method === "GET" && pathname === "/api/transactions") {
      const all = await loadTransactions();
      const list = all
        .map(publicTransaction)
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
      return send(res, 200, { transactions: list });
    }

    if (req.method === "PATCH" && pathname.startsWith("/api/transactions/")) {
      const id = decodeURIComponent(pathname.slice("/api/transactions/".length));
      const body = await readJson(req);
      const result = await reviewTransaction({
        id,
        category: body.category,
        countsAsExpense: body.countsAsExpense,
        applyToSimilar: body.applyToSimilar !== false
      });
      return send(res, 200, {
        transaction: publicTransaction(result.transaction),
        similarUpdated: result.similarUpdated
      });
    }

    if (req.method === "GET" && pathname === "/api/summary") {
      const month = url.searchParams.get("month") || undefined;
      let summary;
      try {
        summary = summarizeTransactions(await loadTransactions(), { month });
      } catch (error) {
        throw new HttpError(400, error.message);
      }
      return send(res, 200, summary);
    }

    throw new HttpError(404, "Not found.");
  }

  return createHttpServer(async (req, res) => {
    try {
      await route(req, res);
    } catch (error) {
      if (error instanceof HttpError) return send(res, error.status, { error: error.message });
      if (error instanceof ReviewError) return send(res, 400, { error: error.message });
      console.error("Request failed:", error.message);
      send(res, 500, { error: "Something went wrong." });
    }
  });
}
