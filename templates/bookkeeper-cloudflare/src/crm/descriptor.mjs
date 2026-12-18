const pages = [{ path: "/", label: "Leads & Clients", icon: "users" }];

export function bookkeeperCrm({ entrypoint, adminEntry }) {
	return {
		id: "bookkeeper-crm",
		displayName: "Leads & Clients",
		description: "Quote intake and the client pipeline.",
		version: "1.0.0",
		entrypoint,
		adminEntry,
		options: { adminEntry },
		adminPages: pages,
	};
}
