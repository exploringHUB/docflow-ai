# DocFlow AI — Invoice & Expense-to-Accounting Autopilot

Pick an invoice, catch the mistakes, and get a clean spreadsheet, in three steps on one screen. Each run also writes a ready-to-send message and estimates the time saved.

**Live demo:** https://docflow-ai-umber.vercel.app

Built as a portfolio demo by [Andrew Yao](https://www.linkedin.com/in/andrew-yao-ai/). The sample companies and invoices are fictional.

## Run it locally (1 minute)

You need [Node.js](https://nodejs.org) 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. No key, account or database is needed: without an API key the app runs in **Demo Mode**.

## Demo Mode and Live AI

| | Demo Mode (default) | Live AI |
|---|---|---|
| Turned on by | No `ANTHROPIC_API_KEY` | `ANTHROPIC_API_KEY` is set |
| Reads the document | Built-in parser | Claude |
| Audit | Your rules, in code | Your rules, in code |
| Message draft | Template filled from the findings | Claude, based on the same findings |
| Cost | $0 | Your Anthropic API usage |

Demo Mode isn't canned. The samples and anything you paste go through the same parser, so you can edit a sample and see the result change. It handles common layouts well, but unusual ones (such as a PDF table pasted with one cell per line) need Live AI.

To turn on Live AI, copy `.env.example` to `.env.local`, set `ANTHROPIC_API_KEY`, and restart. If Claude can't be reached, the run falls back to the built-in parser and says so on screen.

| Variable | Default |
|---|---|
| `ANTHROPIC_API_KEY` | empty (Demo Mode) |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-6` |
| `ANTHROPIC_EFFORT` | `low` |

## Deploy free on Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New > Project** and import the repository. Keep the detected settings.
3. Click **Deploy**.

After that, every push to `main` updates the live site automatically.

Vercel's Hobby plan is free for personal, non-commercial use. Leave `ANTHROPIC_API_KEY` unset on a public link to keep it at $0. If you do add a key, set a spend limit in the Claude Console first: the built-in limit of 10 runs a minute per visitor is only a light safeguard.

## How it works

1. **Extract**: vendor, invoice number, dates, PO, currency, totals and line items.
2. **Audit**: unit prices, duplicates, arithmetic, approval limit, PO and required details. This is plain code, so the same invoice and rules always give the same answer.
3. **Export and draft**: a CSV for Xero or QuickBooks and a one-page PDF report (made in the browser with [jsPDF](https://github.com/parallax/jsPDF)), plus a vendor email when something is wrong or an internal note when it isn't.
4. **Impact**: minutes saved per document, multiplied by your monthly volume.

Prices are only compared when the currencies match, and the approval limit applies in the invoice's own currency.

**Before importing a CSV for real**, check the suggested account and tax codes against your own chart of accounts. For Xero, use Bills to pay > Import. For QuickBooks Online, map the columns in the bill import screen.

**The savings are estimates.** The assumptions are in `src/lib/impact.ts`; change them to match your own process.

### API

`POST /api/process-invoice` with `{ "text": "...", "rules": { ... } }` returns the full result as JSON. Add `Accept: application/x-ndjson` to stream each step. The request format is in `src/lib/schema.ts` and the default rules are in `src/lib/samples.ts`.

## Checks

```bash
npm run check
```

Runs the type check, linter, tests and production build.
