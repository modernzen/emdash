import type { ResolvedPlugin } from "emdash";
import { definePlugin } from "emdash";

const pages = [{ path: "/", label: "Leads & Clients", icon: "users" }];

export interface BookkeeperCrmOptions {
	adminEntry?: string;
}

export function createPlugin(options: BookkeeperCrmOptions = {}): ResolvedPlugin {
	return definePlugin({
		id: "bookkeeper-crm",
		displayName: "Leads & Clients",
		description: "Quote intake and the client pipeline.",
		version: "1.0.0",
		admin: {
			entry: options.adminEntry ?? "bookkeeper-crm/admin",
			pages,
		},
	});
}
