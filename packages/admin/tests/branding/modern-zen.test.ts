import { describe, expect, it } from "vitest";

import {
	isDeveloperAdminPath,
	modernZenAdmin,
	MODERN_ZEN_DEFAULTS,
	resolveAdminBranding,
} from "../../src/branding/modern-zen.js";

describe("resolveAdminBranding", () => {
	it("fills Modern Zen defaults when nothing is configured", () => {
		const branding = resolveAdminBranding();
		expect(branding.brandName).toBe(MODERN_ZEN_DEFAULTS.brandName);
		expect(branding.productName).toBe("Modern Zen CMS");
		expect(branding.siteName).toBe("Modern Zen CMS");
		expect(branding.supportLabel).toBe("Modern Zen Support");
		expect(branding.supportUrl).toBe("https://modernzen.co");
		expect(branding.clientMode).toBe(false);
		expect(branding.accentColor).toBe("#1f6f5b");
	});

	it("shows the client name and keeps Modern Zen as the product", () => {
		const branding = resolveAdminBranding({
			clientName: "Harbor Ledger",
			logoUrl: "/brand/logo.svg",
			accentColor: "#245C48",
			clientMode: true,
		});
		expect(branding.siteName).toBe("Harbor Ledger");
		expect(branding.clientName).toBe("Harbor Ledger");
		expect(branding.productName).toBe("Modern Zen CMS");
		expect(branding.logoUrl).toBe("/brand/logo.svg");
		expect(branding.accentColor).toBe("#245C48");
		expect(branding.clientMode).toBe(true);
	});

	it("drops unsafe logo and support values", () => {
		const branding = resolveAdminBranding({
			logoUrl: "javascript:alert(1)",
			supportUrl: "notaurl",
			accentColor: "red",
		});
		expect(branding.logoUrl).toBeUndefined();
		expect(branding.supportUrl).toBe("https://modernzen.co");
		expect(branding.accentColor).toBe("#1f6f5b");
	});

	it("lets an explicit site name stand when no client name is set", () => {
		expect(resolveAdminBranding({ siteName: "Acme" }).siteName).toBe("Acme");
	});
});

describe("modernZenAdmin", () => {
	it("returns admin config a site can pass to emdash()", () => {
		const admin = modernZenAdmin({ clientName: "Harbor Ledger", clientMode: true });
		expect(admin.siteName).toBe("Harbor Ledger");
		expect(admin.logo).toBeUndefined();
		expect(admin.footerLabel).toBe("Modern Zen");
		expect(admin.favicon?.startsWith("data:image/svg+xml")).toBe(true);
		expect(admin.clientMode).toBe(true);
	});
});

describe("isDeveloperAdminPath", () => {
	it("matches marketplace and registry routes with or without the admin base", () => {
		expect(isDeveloperAdminPath("/plugins-manager")).toBe(true);
		expect(isDeveloperAdminPath("/plugins/registry/did/pkg")).toBe(true);
		expect(isDeveloperAdminPath("/_emdash/admin/plugins/marketplace")).toBe(true);
		expect(isDeveloperAdminPath("/themes/marketplace/theme")).toBe(true);
		expect(isDeveloperAdminPath("/content/services")).toBe(false);
		expect(isDeveloperAdminPath("/settings")).toBe(false);
	});
});
