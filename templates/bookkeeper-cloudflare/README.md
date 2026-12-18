# Bookkeeper site on Cloudflare

A five-page bookkeeper site on Astro, EmDash, and Cloudflare Workers. The admin is the Modern Zen white-label in client mode, so a client can edit services, photos, and FAQs without the plugin registry in the way.

The example practice is Harbor Ledger. It is fictional. Replace the copy and the theme tokens before you deploy a real client.

## What you get

| Page            | Path                                     | What the client edits                                                                        |
| --------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------- |
| Home            | `/`                                      | Practice profile: hero, trust points, three steps, closing note                              |
| Services        | `/services`                              | Services collection, plus the scope note on the practice profile                             |
| About           | `/about`                                 | Founder story, pillars, portrait                                                             |
| FAQ             | `/faq`                                   | FAQ collection, rendered as an accordion                                                     |
| Request a quote | `/request-a-quote`                       | The form is fixed. Answers are validated by `POST /api/quote` and saved to the lead pipeline |
| Leads & Clients | `/_emdash/admin/plugins/bookkeeper-crm/` | Quote intake and the client pipeline. Editors and admins only                                |

Home and Services include `AccountingService` JSON-LD. FAQ includes `FAQPage` JSON-LD.

## Local development

From the repo root, install once, then start this template:

```bash
pnpm install
pnpm --filter @emdash-cms/admin build
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare dev
```

The admin build is required in this monorepo because the template imports `@emdash-cms/admin/branding` from `dist`. Open the site at `http://localhost:4321` and the admin at `http://localhost:4321/_emdash/admin`.

On first launch, EmDash seeds `seed/seed.json`. To apply the seed again later:

```bash
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare exec emdash seed
```

## Rebrand a client

Two files carry the brand.

1. **Public theme.** Edit the token block at the top of `src/styles/tokens.css`. It sets background, text, primary accent, secondary accent, the serif heading font, and the sans body font. Font files are loaded in `astro.config.mjs` (`Fraunces` and `Source Sans 3`). Change the `name` there if you want a different face, then point the token fallbacks at it. Replace `public/favicon.svg` with the client's mark.

2. **Content.** Edit `seed/client.json`. It holds the business name, hero, services, founder story, scope note, and FAQs. Rebuild the EmDash seed and apply it:

```bash
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare seed:build
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare exec emdash seed
```

`astro.config.mjs` reads `businessName` from that JSON and passes it to the admin:

```js
import { modernZenAdmin } from "@emdash-cms/admin/branding";
import client from "./seed/client.json" with { type: "json" };

emdash({
	admin: modernZenAdmin({
		clientName: client.businessName,
		clientMode: true,
		// logoUrl: "/brand/logo.svg",
		// accentColor: "#1f6f5b",
	}),
});
```

`clientMode` hides the plugin manager, the marketplace, and the developer registry. Content, media, settings, and **Leads & Clients** stay in the sidebar. The wordmark uses the client name. Under it, the admin still says Modern Zen CMS, and the sidebar links to [Modern Zen Support](https://modernzen.co).

`logoUrl` is a root-relative path or an `http(s)` URL. `accentColor` is a `#rgb` or `#rrggbb` color for the admin accent. Leave it unset to keep the Modern Zen sage. Match it to `--bk-primary` when the admin should use the client's accent.

Other overrides on `modernZenAdmin()`: `brandName`, `productName`, `supportLabel`, `supportUrl`, `favicon`, and `footerLabel`.

## Quote requests

`src/pages/api/quote.ts` checks the quote, stores a lead with `stage` set to `new`, then returns a confirmation the form shows on the page. The message names the visitor's email. If they collect sales tax or need a seller's permit, the confirmation says those filings are outside the practice.

Set `QUOTE_WEBHOOK_URL` to an `https://` endpoint when a mailer should receive the JSON. Wrangler vars and `.dev.vars` both work. Leave it unset locally. Do not commit a URL that contains a credential. `.env.example` lists the name. The lead is saved before the webhook runs. If the webhook fails, or the variable is unset, the lead is still in D1.

The honeypot field is not stored.

## Leads and clients

The admin sidebar item **Leads & Clients** is the pipeline. It stays visible with `clientMode: true`. The plugin manager and the registry stay hidden. Sign in through the admin. Anonymous requests to `/api/crm/leads` and `/api/crm/export` get `401`. A signed-in contributor gets `403`. Editors and admins can use the pipeline.

The pipeline counts leads in `New`, `Contacted`, `Quote sent`, `Active client`, and `Archived`. Filter by stage, or search by name, email, or business name. Open a lead to read the questionnaire and edit the stage, quoted setup fee, quoted monthly fee, next follow-up, and internal notes. Archive keeps the row. Delete removes it. **Add lead** is for a referral. **Export CSV** downloads the list you are looking at.

Leads live in the same D1 database as the CMS, in `crm_leads`. The first quote or CRM request creates the table and its indexes. To create them before that request, from this directory:

```bash
wrangler d1 execute bookkeeper-site --local --file=./d1/crm.sql
wrangler d1 execute bookkeeper-site --remote --file=./d1/crm.sql
```

`d1/crm.sql` matches the statements the site runs itself.

## Deploy a client

Harbor Ledger is fictional. Replace it before you deploy.

1. **Theme.** Edit the token block at the top of `src/styles/tokens.css`. Replace `public/favicon.svg`. To show a logo in the admin, set `logoUrl` in the `modernZenAdmin()` call in `astro.config.mjs` to a root-relative path or an `https://` URL, and set `accentColor` to the same hex as `--bk-primary` when the admin should use it.

2. **Copy.** Edit `seed/client.json` (business name, hero, services, founder, scope note, FAQs). Keep the example fictional until you are ready to publish. Rebuild and apply the seed:

```bash
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare seed:build
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare exec emdash seed
```

3. **D1 and R2.** Create the database and the media bucket, then put the database id in `wrangler.jsonc` (`d1_databases[0].database_id`). This template uses `wrangler.jsonc`, not a separate `wrangler.toml`. The binding names stay `DB` and `MEDIA`.

```bash
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare exec wrangler d1 create bookkeeper-site
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare exec wrangler r2 bucket create bookkeeper-media
```

4. **Lead table.** Optional before the first request. See [Leads and clients](#leads-and-clients). Run the `--remote` command after the database id is in `wrangler.jsonc`.

5. **Webhook.** Leave `QUOTE_WEBHOOK_URL` unset, or set an `https://` URL with `wrangler secret` or a var that is not committed.

6. **Deploy.**

```bash
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare deploy
```

That runs `astro build` and `wrangler deploy`. The worker entry is `src/worker.ts`, which re-exports the EmDash Cloudflare worker, including the D1, R2, and co-editing room bindings from `wrangler.jsonc`. The first admin visit runs EmDash migrations. The first quote or CRM visit creates `crm_leads` if you skipped step 4.

## Checks

```bash
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare test
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare typecheck
```
