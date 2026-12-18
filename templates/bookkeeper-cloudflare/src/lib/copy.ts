const LINE_BREAK = /\r?\n/;

export function lines(value: unknown): string[] {
	if (typeof value !== "string") return [];
	return value
		.split(LINE_BREAK)
		.map((line) => line.trim())
		.filter(Boolean);
}

export function titledLines(value: unknown): { title: string; body: string }[] {
	return lines(value)
		.map((line) => {
			const [title, ...rest] = line.split("|");
			return { title: (title ?? "").trim(), body: rest.join("|").trim() };
		})
		.filter((item) => item.title);
}

export function jsonLd(data: unknown): string {
	return JSON.stringify(data).replaceAll("<", "\\u003c");
}

export function sortOrder(value: unknown, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
