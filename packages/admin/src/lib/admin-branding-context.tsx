/**
 * Admin Branding Context
 *
 * Provides white-label branding to pre-authentication pages and the
 * authenticated shell. The server passes `admin` config from `admin.astro`.
 * Missing fields fall back to the Modern Zen defaults in `branding/modern-zen.ts`.
 */

import * as React from "react";
import { createContext, useContext } from "react";

import {
	resolveAdminBranding,
	type AdminBranding,
	type ResolvedAdminBranding,
} from "../branding/modern-zen.js";

export type { AdminBranding, ResolvedAdminBranding };

const DEFAULT_BRANDING = resolveAdminBranding();

const AdminBrandingContext = createContext<ResolvedAdminBranding>(DEFAULT_BRANDING);

export interface AdminBrandingProviderProps {
	children: React.ReactNode;
	adminBranding?: Partial<AdminBranding> | null;
}

/** Provider that resolves Modern Zen defaults with the site's overrides. */
export function AdminBrandingProvider({ children, adminBranding }: AdminBrandingProviderProps) {
	const value = React.useMemo(() => resolveAdminBranding(adminBranding), [adminBranding]);
	return <AdminBrandingContext.Provider value={value}>{children}</AdminBrandingContext.Provider>;
}

/** Resolved admin branding. Modern Zen defaults apply when a field is unset. */
export function useAdminBranding(): ResolvedAdminBranding {
	return useContext(AdminBrandingContext);
}
