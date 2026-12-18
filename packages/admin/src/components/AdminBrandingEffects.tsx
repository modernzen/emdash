import * as React from "react";

import { MODERN_ZEN_FAVICON } from "../branding/modern-zen.js";
import { useAdminBranding } from "../lib/admin-branding-context.js";

const STOCK_FAVICON_MARK = "paint0_linear_50_99";

function iconLink(): HTMLLinkElement {
	const existing = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
	if (existing) return existing;
	const link = document.createElement("link");
	link.rel = "icon";
	document.head.appendChild(link);
	return link;
}

/** Applies the accent color and replaces the stock favicon once branding is known. */
export function AdminBrandingEffects() {
	const { accentColor, favicon } = useAdminBranding();

	React.useEffect(() => {
		document.documentElement.style.setProperty("--color-kumo-brand", accentColor);
		const link = iconLink();
		const current = link.getAttribute("href") ?? "";
		const stock = current.includes(STOCK_FAVICON_MARK);
		if (favicon) {
			if (current !== favicon) link.href = favicon;
			return;
		}
		if (!current || stock) link.href = MODERN_ZEN_FAVICON;
	}, [accentColor, favicon]);

	return null;
}
