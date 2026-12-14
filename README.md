# Spendwise — Zambia Mobile Money Expense Tracker

Spendwise turns MTN Zambia mobile-money SMS messages into searchable transactions, reviewable categories and monthly spending summaries. The web application is built with React and Vite; the local API and import pipeline use Node.js.

All amounts are stored as integer ngwee (for example, `900` means ZMW 9.00). Monthly calculations use the `Africa/Lusaka` timezone.

## Current capabilities

- Parse supported MTN payments, received-money messages and withdrawals.
- Deduplicate transactions by provider and transaction reference; hold missing-ID and conflicting messages for review.
- Categorise Airtime and Mobile Data, apply merchant keyword suggestions, and remember user-confirmed merchant rules.
- Optionally request AI category suggestions for otherwise uncategorised payments. AI suggestions remain unconfirmed and can never block an SMS import.
- Review and correct categories, including applying a confirmed merchant choice to similar pending payments.
- Browse transactions and view monthly summaries through the web application.
- Keep a local JSON data store with atomic file replacement.

## Requirements

- Node.js 22.12+ (Node.js 24 LTS is recommended).
- npm.

## Install and run the tests

From the repository root:

```powershell
npm ci
npm test
```

## Run the web application locally

Open two PowerShell terminals.

Terminal 1 — start the API:

```powershell
cd path\to\Mobile_money-expense-tracker
npm run start:server
```

Terminal 2 — start the Vite development server:

```powershell
cd path\to\Mobile_money-expense-tracker\web
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). Vite proxies `/api` requests to the API at `http://127.0.0.1:3001`.

To build the frontend and serve it from the Node API instead:

```powershell
cd path\to\Mobile_money-expense-tracker\web
npm install
npm run build

cd ..
npm run start:server
```

The API serves `web/dist` automatically when that folder exists.

## Optional AI suggestions

AI categorisation is disabled by default. To enable it, set the Anthropic API key in the API terminal before starting the server:

```powershell
$env:ANTHROPIC_API_KEY = "your-key"
npm run start:server
```

You can optionally set `ANTHROPIC_MODEL` to override the default model. The AI request is limited to a masked merchant/counterparty name and an amount in ZMW; the full SMS, transaction reference, balance and phone numbers are not sent. Suggestions are always marked as requiring user review.

## Local data and privacy

The application stores transactions and learned merchant rules in the ignored `private\` directory. Do not commit real SMS messages, transaction exports, API keys or personal financial data. Use fictional fixtures when sharing logs or screenshots.

**Important:** this is currently a local, single-user prototype. The API has no authentication or user separation and binds to `127.0.0.1` by default. Do not expose it directly to the public internet or use it as a multi-user hosted service. PostgreSQL persistence, authentication, account ownership, backups and deployment hardening are later phases.

## Project structure

| Path | Purpose |
| --- | --- |
| `src/mtn.js` | MTN SMS parsing and validation |
| `src/categorizer.js` | Transaction type, merchant and learned-rule categorisation |
| `src/merchantRules.js` | Merchant normalisation, keyword suggestions and learned rules |
| `src/deduplicator.js` | Duplicate and conflict handling |
| `src/importService.js` | SMS import pipeline |
| `src/storage.js` | Atomic JSON transaction storage |
| `src/reviewService.js` | Category review and merchant-rule learning |
| `src/summaryService.js` | ZMW and Lusaka-timezone summaries |
| `src/aiCategorizer.js` | Optional privacy-limited AI suggestions |
| `server/` | HTTP API and static frontend server |
| `web/` | React/Vite web application |
| `tests/` | Vitest tests and fictional fixtures |

## Useful commands

```powershell
npm test
npm start                 # Legacy CLI import workflow
npm run review            # Legacy CLI category review
npm run summary           # Legacy CLI summary
npm run start:server      # Local HTTP API
npm run dev:web           # Vite development server
npm run build:web         # Production frontend build
```
