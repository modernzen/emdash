import { insertQuoteLead, openLeadDatabase, readWebhookUrl } from "./crm-db.mjs";
import { confirmationMessage, validateQuote } from "./quote.mjs";

const MAX_BODY = 20_000;

function json(body, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json; charset=utf-8" },
	});
}

/**
 * Validate a quote, store it as a new lead, then forward to the optional webhook.
 * The lead is written before the webhook so a failed or unset hook cannot drop it.
 */
export async function handleQuotePost(context) {
	const raw = await context.request.text();
	if (raw.length > MAX_BODY) {
		return json({ ok: false, errors: { form: "That request is too long." } }, 413);
	}
	let body;
	try {
		body = JSON.parse(raw);
	} catch {
		return json({ ok: false, errors: { form: "Send the quote as JSON." } }, 400);
	}

	const record = typeof body === "object" && body !== null ? body : {};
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

	const db = await openLeadDatabase(context.locals);
	if (!db) {
		return json(
			{ ok: false, errors: { form: "We couldn't save your request. Please try again." } },
			500,
		);
	}
	try {
		await insertQuoteLead(db, result.value);
	} catch (error) {
		console.error("[quote] save failed", error instanceof Error ? error.name : "Error");
		return json(
			{ ok: false, errors: { form: "We couldn't save your request. Please try again." } },
			500,
		);
	}

	const hook = await readWebhookUrl(context.locals);
	if (hook) {
		const send = context.fetch ?? fetch;
		try {
			await send(hook, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(result.value),
			});
		} catch (error) {
			console.error("[quote] webhook failed", error instanceof Error ? error.name : "Error");
		}
	}

	return json({ ok: true, message: confirmationMessage(result.value) });
}
