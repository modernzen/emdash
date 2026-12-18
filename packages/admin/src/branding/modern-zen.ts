/**
 * Modern Zen white-label branding for the admin UI.
 *
 * Defaults live here so site config can stay a thin override. `modernZenAdmin()`
 * returns an object you can pass to `emdash({ admin })`. Known admin fields
 * (`logo`, `siteName`, `footerLabel`, `favicon`) flow through EmDash as they
 * always have. Extra fields (`clientName`, `clientMode`, `accentColor`,
 * `supportUrl`, and the rest) travel on the same object and are read by the
 * admin SPA.
 *
 * ```js
 * import { modernZenAdmin } from "@emdash-cms/admin/branding";
 *
 * emdash({
 *   admin: modernZenAdmin({
 *     clientName: "Harbor Ledger",
 *     logoUrl: "/brand/logo.svg",
 *     accentColor: "#1f6f5b",
 *     clientMode: true,
 *   }),
 * });
 * ```
 */

export const MODERN_ZEN_DEFAULTS = {
	brandName: "Modern Zen",
	productName: "Modern Zen CMS",
	supportLabel: "Modern Zen Support",
	supportUrl: "https://modernzen.co",
	accentColor: "#1f6f5b",
	clientMode: false,
} as const;

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SAFE_PATH = /^\/(?!\/)/;

/** Square sage mark used as the admin favicon when a site does not set one. */
export const MODERN_ZEN_FAVICON = `data:image/svg+xml,${encodeURIComponent(
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="#1f6f5b"/><path d="M8 16.5h16" stroke="#f4f1ea" stroke-width="2.5" stroke-linecap="round"/></svg>`,
)}`;

/** Options a site passes when it wants Modern Zen branding with its own name and logo. */
export interface ModernZenAdminOptions {
	brandName?: string;
	productName?: string;
	supportLabel?: string;
	supportUrl?: string;
	/** Bookkeeper (or other client) name, shown as the admin wordmark. */
	clientName?: string;
	/** Client logo. A root-relative path or an http(s) URL. */
	logoUrl?: string;
	/** Admin accent. A `#rgb` or `#rrggbb` color. */
	accentColor?: string;
	/**
	 * Hide the plugin manager, marketplace, and developer registry.
	 * Content, media, and settings stay available.
	 */
	clientMode?: boolean;
	favicon?: string;
	footerLabel?: string | false;
	hiddenNavItems?: string[];
	/** Legacy alias for `logoUrl`. */
	logo?: string;
	/** Legacy display name. `clientName` wins when both are set. */
	siteName?: string;
}

/**
 * Branding carried on the admin config and the admin manifest.
 * Every field is optional so older configs and partial overrides still type-check.
 */
export interface AdminBranding {
	logo?: string;
	siteName?: string;
	footerLabel?: string | false;
	favicon?: string;
	hiddenNavItems?: string[];
	brandName?: string;
	productName?: string;
	supportLabel?: string;
	supportUrl?: string;
	clientName?: string;
	logoUrl?: string;
	accentColor?: string;
	clientMode?: boolean;
}

/** Branding after defaults and safety checks. The admin UI reads this shape. */
export interface ResolvedAdminBranding {
	logo?: string;
	logoUrl?: string;
	siteName: string;
	brandName: string;
	productName: string;
	supportLabel: string;
	supportUrl: string;
	clientName?: string;
	accentColor: string;
	clientMode: boolean;
	favicon?: string;
	footerLabel: string | false;
	hiddenNavItems?: string[];
}

function trimmed(value: string | undefined): string | undefined {
	const next = value?.trim();
	return next ? next : undefined;
}

function safeHttpUrl(value: string | undefined, fallback: string): string {
	const candidate = trimmed(value);
	if (!candidate) return fallback;
	try {
		const url = new URL(candidate);
		if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
	} catch {
		// Fall through to the default.
	}
	return fallback;
}

function safeAssetUrl(value: string | undefined): string | undefined {
	const candidate = trimmed(value);
	if (!candidate) return undefined;
	if (SAFE_PATH.test(candidate)) return candidate;
	if (candidate.startsWith("data:image/svg+xml,") || candidate.startsWith("data:image/svg+xml;")) {
		return candidate;
	}
	try {
		const url = new URL(candidate);
		if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
	} catch {
		// Drop anything that is not a path or an http(s) URL.
	}
	return undefined;
}

function safeAccent(value: string | undefined): string {
	const candidate = trimmed(value);
	return candidate && HEX_COLOR.test(candidate) ? candidate : MODERN_ZEN_DEFAULTS.accentColor;
}

/** Fill Modern Zen defaults and drop unsafe logo, color, and support URL values. */
export function resolveAdminBranding(input?: Partial<AdminBranding> | null): ResolvedAdminBranding {
	const brandName = trimmed(input?.brandName) || MODERN_ZEN_DEFAULTS.brandName;
	const productName = trimmed(input?.productName) || MODERN_ZEN_DEFAULTS.productName;
	const clientName = trimmed(input?.clientName);
	const siteName = clientName || trimmed(input?.siteName) || productName;
	const logoUrl = safeAssetUrl(input?.logoUrl) || safeAssetUrl(input?.logo);
	const footerLabel =
		input?.footerLabel === undefined || input.footerLabel === "" ? brandName : input.footerLabel;

	return {
		brandName,
		productName,
		supportLabel: trimmed(input?.supportLabel) || MODERN_ZEN_DEFAULTS.supportLabel,
		supportUrl: safeHttpUrl(input?.supportUrl, MODERN_ZEN_DEFAULTS.supportUrl),
		clientName,
		logoUrl,
		logo: logoUrl,
		siteName,
		accentColor: safeAccent(input?.accentColor),
		clientMode: input?.clientMode === true,
		favicon: safeAssetUrl(input?.favicon),
		footerLabel,
		hiddenNavItems: input?.hiddenNavItems,
	};
}

/**
 * Admin config for `emdash({ admin })`.
 * Sets the display name, favicon, and footer from Modern Zen defaults,
 * then applies the site's client name, logo, and `clientMode`.
 */
export function modernZenAdmin(options: ModernZenAdminOptions = {}): ResolvedAdminBranding {
	const resolved = resolveAdminBranding(options);
	return {
		...resolved,
		favicon: resolved.favicon ?? MODERN_ZEN_FAVICON,
	};
}

const ADMIN_BASE = /^\/_emdash\/admin(?=\/|$)/;
const TRAILING_SLASHES = /\/+$/;

/** Router path with the admin base removed, so `/_emdash/admin/plugins` and `/plugins` match. */
export function normalizeAdminPath(pathname: string): string {
	const stripped = pathname.replace(ADMIN_BASE, "") || "/";
	const path = stripped.startsWith("/") ? stripped : `/${stripped}`;
	return path.length > 1 ? path.replace(TRAILING_SLASHES, "") : path;
}

/** Plugin manager, marketplace, and developer registry routes. */
export function isDeveloperAdminPath(pathname: string): boolean {
	const path = normalizeAdminPath(pathname);
	return (
		path === "/plugins-manager" ||
		path.startsWith("/plugins-manager/") ||
		path.startsWith("/plugins/registry") ||
		path.startsWith("/plugins/marketplace") ||
		path.startsWith("/themes/marketplace")
	);
}
