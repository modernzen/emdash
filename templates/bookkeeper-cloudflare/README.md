# Bookkeeper site on Cloudflare

A five-page bookkeeper site on Astro, EmDash, and Cloudflare Workers. The admin is the Modern Zen white-label in client mode, so a client can edit services, photos, and FAQs without the plugin registry in the way.

The example practice is Harbor Ledger. It is fictional. Replace the copy and the theme tokens before you deploy a real client.

## What you get

| Page            | Path               | What the client edits                                            |
| --------------- | ------------------ | ---------------------------------------------------------------- |
| Home            | `/`                | Practice profile: hero, trust points, three steps, closing note  |
| Services        | `/services`        | Services collection, plus the scope note on the practice profile |
| About           | `/about`           | Founder story, pillars, portrait                                 |
| FAQ             | `/faq`             | FAQ collection, rendered as an accordion                         |
| Request a quote | `/request-a-quote` | The form is fixed. Answers are validated by `POST /api/quote`    |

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

1. **Public theme.** Edit the token block at the top of `src/styles/tokens.css`. It sets background, text, primary accent, secondary accent, the serif heading font, and the sans body font. Font files are loaded in `astro.config.mjs` (`Fraunces` and `Source Sans 3`). Change the `name` there if you want a different face, then point the token fallbacks at it.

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

`clientMode` hides the plugin manager, the marketplace, and the developer registry. Content, media, and settings stay in the sidebar. The wordmark uses the client name. Under it, the admin still says Modern Zen CMS, and the sidebar links to [Modern Zen Support](https://modernzen.co).

`logoUrl` is a root-relative path or an `http(s)` URL. `accentColor` is a `#rgb` or `#rrggbb` color for the admin accent. Leave it unset to keep the Modern Zen sage. Match it to `--bk-primary` when the admin should use the client's accent.

Other overrides on `modernZenAdmin()`: `brandName`, `productName`, `supportLabel`, `supportUrl`, `favicon`, and `footerLabel`.

## Quote requests

`src/pages/api/quote.ts` checks the quote, then returns a confirmation the form shows on the page. The message names the visitor's email. If they collect sales tax or need a seller's permit, the confirmation says those filings are outside the practice.

Set `QUOTE_WEBHOOK_URL` to an `https://` endpoint when a mailer should receive the JSON. Wrangler vars and `.dev.vars` both work. Leave it unset locally. Do not commit a URL that contains a credential. `.env.example` lists the name.

## Deploy

Create the D1 database and R2 bucket, put their ids in `wrangler.jsonc`, then:

```bash
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare deploy
```

That runs `astro build` and `wrangler deploy`. The worker entry is `src/worker.ts`, which re-exports the EmDash Cloudflare worker, including the D1, R2, and co-editing room bindings from `wrangler.jsonc`.

## Checks

```bash
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare test
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare typecheck
```
