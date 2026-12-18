import { fileURLToPath } from "node:url";

import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { modernZenAdmin } from "@emdash-cms/admin/branding";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";
import { Features } from "lightningcss";

import client from "./seed/client.json" with { type: "json" };
import { bookkeeperCrm } from "./src/crm/descriptor.mjs";

export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	vite: {
		css: {
			// Keep light-dark() native so token overrides are not rewritten to
			// prefers-color-scheme only. See templates/marketing-cloudflare.
			lightningcss: { exclude: Features.LightDark },
		},
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			admin: modernZenAdmin({
				clientName: client.businessName,
				clientMode: true,
			}),
			plugins: [
				bookkeeperCrm({
					entrypoint: fileURLToPath(new URL("./src/crm/plugin.ts", import.meta.url)),
					adminEntry: fileURLToPath(new URL("./src/crm/admin.tsx", import.meta.url)),
				}),
			],
		}),
	],
	fonts: [
		{
			provider: fontProviders.google(),
			name: "Source Sans 3",
			cssVariable: "--font-sans",
			weights: [400, 500, 600, 700],
			fallbacks: ["sans-serif"],
		},
		{
			provider: fontProviders.google(),
			name: "Fraunces",
			cssVariable: "--font-serif",
			weights: [400, 600],
			styles: ["normal", "italic"],
			fallbacks: ["serif"],
		},
	],
	devToolbar: { enabled: false },
});
