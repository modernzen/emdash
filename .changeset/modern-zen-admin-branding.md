---
"@emdash-cms/admin": minor
"emdash": minor
---

Adds Modern Zen as the admin's default brand and a `modernZenAdmin()` helper for client sites.

The sign-in screen, sidebar wordmark, browser title, favicon, and accent fall back to Modern Zen CMS. A site passes its own name and logo through `admin` config:

```js
import { modernZenAdmin } from "@emdash-cms/admin/branding";

emdash({
	admin: modernZenAdmin({
		clientName: "Harbor Ledger",
		logoUrl: "/brand/logo.svg",
		clientMode: true,
	}),
});
```

`clientMode` hides the plugin manager, marketplace, and developer registry. Content, media, and settings stay available. The sidebar links to Modern Zen Support. Invite and sign-in emails include that support line.

Set `siteName` to keep a different wordmark. The previous EmDash mark remains in the package for callers that render `LogoLockup` directly.
