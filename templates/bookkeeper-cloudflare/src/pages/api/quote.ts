import type { APIRoute } from "astro";

import { confirmationMessage, validateQuote } from "../../lib/quote.mjs";

export const prerender = false;

const MAX_BODY = 20_000;

function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json; charset=utf-8" },
	});
}

async function webhookUrl(): Promise<string | undefined> {
	try {
		const { env } = await import("cloudflare:workers");
		const value = (env as { QUOTE_WEBHOOK_URL?: string }).QUOTE_WEBHOOK_URL;
		if (typeof value !== "string" || !value.trim()) return undefined;
		const url = new URL(value.trim());
		if (url.protocol === "https:") return url.toString();
	} catch {
		return undefined;
	}
	return undefined;
}

export const POST: APIRoute = async ({ request }) => {
	const raw = await request.text();
	if (raw.length > MAX_BODY) {
		return json({ ok: false, errors: { form: "That request is too long." } }, 413);
	}
	let body: unknown;
	try {
		body = JSON.parse(raw);
	} catch {
		return json({ ok: false, errors: { form: "Send the quote as JSON." } }, 400);
	}

	const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
	if (typeof record.companyWebsite === "string" && record.companyWebsite.trim()) {
		return json({
			ok: true,
			message: "Thanks. We'll email a quote confirmation shortly.",
		});
	}

	const result = validateQuote(body);
	if (!result.ok || !result.value) {
		return json(
			{ ok: false, errors: result.errors ?? { form: "Check the form and try again." } },
			400,
		);
	}

	const hook = await webhookUrl();
	if (hook) {
		try {
			await fetch(hook, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(result.value),
			});
		} catch (error) {
			console.error("[quote] webhook failed", error instanceof Error ? error.name : "Error");
		}
	}

	return json({ ok: true, message: confirmationMessage(result.value) });
};
