# Harbor Ledger bookkeeper template

Astro site on EmDash, deployed as a Cloudflare Worker. The admin uses `modernZenAdmin({ clientMode: true })`.

## Commands

```bash
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare dev
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare seed:build
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare test
pnpm --filter @emdash-cms/template-bookkeeper-cloudflare typecheck
```

Admin: `http://localhost:4321/_emdash/admin`.

## Content

| File                     | Role                                               |
| ------------------------ | -------------------------------------------------- |
| `seed/client.json`       | The copy a new client replaces                     |
| `scripts/build-seed.mjs` | Writes `seed/seed.json` from `client.json`         |
| `src/styles/tokens.css`  | Background, text, accents, and font tokens         |
| `astro.config.mjs`       | D1, R2, fonts, and Modern Zen admin branding       |
| `src/pages/api/quote.ts` | Quote validation, D1 lead insert, optional webhook |
| `d1/crm.sql`             | `crm_leads` schema. Also created on first use      |
| `src/crm/`               | Leads & Clients admin page (client mode)           |

Collections: `practice` (one entry, slug `profile`), `services`, `faqs`.

Pages are server-rendered. Do not add `getStaticPaths()` for CMS content. Image fields are objects; render them with `<Image image={...} />` from `emdash/ui`.

Quote requests must not include a real client's address book or credentials. `QUOTE_WEBHOOK_URL` stays empty in git. Leads are rows in D1 table `crm_leads`, not CMS entries. The admin page is the `bookkeeper-crm` plugin and stays in the sidebar when `clientMode` is true.
