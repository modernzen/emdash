import {
	STAGES,
	countByStage,
	deleteLead,
	getLead,
	insertLead,
	leadsToCsv,
	listLeads,
	normalizeManualLead,
	normalizePatch,
	openLeadDatabase,
	updateLead,
} from "./crm-db.mjs";

const EDITOR = 40;
const MAX_BODY = 40_000;

function json(body, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "private, no-store",
		},
	});
}

export function authorizeCrm(request, locals) {
	const user = locals?.user;
	if (!user || user.disabled) {
		return json({ ok: false, error: "Sign in to manage leads." }, 401);
	}
	const role = typeof user.role === "number" ? user.role : 0;
	if (role < EDITOR) {
		return json({ ok: false, error: "You do not have access to leads." }, 403);
	}
	const method = request.method.toUpperCase();
	if (method !== "GET" && method !== "HEAD" && request.headers.get("X-EmDash-Request") !== "1") {
		return json({ ok: false, error: "Missing required header." }, 403);
	}
	return null;
}

function stageParam(value) {
	if (value == null || value === "" || value === "all") return undefined;
	if (!STAGES.includes(value)) return false;
	return value;
}

async function readJson(request) {
	const raw = await request.text();
	if (!raw) return { ok: true, value: {} };
	if (raw.length > MAX_BODY) return { ok: false, error: "That request is too long.", status: 413 };
	try {
		const value = JSON.parse(raw);
		if (typeof value !== "object" || value === null || Array.isArray(value)) {
			return { ok: false, error: "Send the body as a JSON object.", status: 400 };
		}
		return { ok: true, value };
	} catch {
		return { ok: false, error: "Send the body as JSON.", status: 400 };
	}
}

async function database(locals) {
	const db = await openLeadDatabase(locals);
	if (!db) return { error: json({ ok: false, error: "The lead database is not available." }, 500) };
	return { db };
}

function filters(url) {
	const stage = stageParam(url.searchParams.get("stage"));
	if (stage === false) return { error: json({ ok: false, error: "Choose a valid stage." }, 400) };
	const q = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
	return { stage, q };
}

export async function handleLeadsCollection(context) {
	const denied = authorizeCrm(context.request, context.locals);
	if (denied) return denied;
	const method = context.request.method.toUpperCase();
	const opened = await database(context.locals);
	if (opened.error) return opened.error;
	try {
		if (method === "GET") {
			const query = filters(context.url);
			if (query.error) return query.error;
			const [leads, counts] = await Promise.all([
				listLeads(opened.db, { stage: query.stage, q: query.q ? query.q : undefined }),
				countByStage(opened.db),
			]);
			return json({ ok: true, leads, counts });
		}
		if (method === "POST") {
			const body = await readJson(context.request);
			if (!body.ok) return json({ ok: false, error: body.error }, body.status);
			const parsed = normalizeManualLead(body.value);
			if (!parsed.ok) return json({ ok: false, errors: parsed.errors }, 400);
			const lead = await insertLead(opened.db, parsed.value);
			return json({ ok: true, lead }, 201);
		}
		return json({ ok: false, error: "Method not allowed." }, 405);
	} catch (error) {
		console.error("[crm] leads failed", error instanceof Error ? error.name : "Error");
		return json(
			{
				ok: false,
				error: method === "GET" ? "Couldn't load leads." : "Couldn't save that change.",
			},
			500,
		);
	}
}

export async function handleLeadItem(context) {
	const denied = authorizeCrm(context.request, context.locals);
	if (denied) return denied;
	const id = typeof context.params?.id === "string" ? context.params.id : "";
	if (!id || id.length > 80) return json({ ok: false, error: "Lead not found." }, 404);
	const method = context.request.method.toUpperCase();
	const opened = await database(context.locals);
	if (opened.error) return opened.error;
	try {
		if (method === "GET") {
			const lead = await getLead(opened.db, id);
			if (!lead) return json({ ok: false, error: "Lead not found." }, 404);
			return json({ ok: true, lead });
		}
		if (method === "PATCH") {
			const body = await readJson(context.request);
			if (!body.ok) return json({ ok: false, error: body.error }, body.status);
			const parsed = normalizePatch(body.value);
			if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);
			const lead = await updateLead(opened.db, id, parsed.value);
			if (!lead) return json({ ok: false, error: "Lead not found." }, 404);
			return json({ ok: true, lead });
		}
		if (method === "DELETE") {
			const removed = await deleteLead(opened.db, id);
			if (!removed) return json({ ok: false, error: "Lead not found." }, 404);
			return json({ ok: true });
		}
		return json({ ok: false, error: "Method not allowed." }, 405);
	} catch (error) {
		console.error("[crm] lead failed", error instanceof Error ? error.name : "Error");
		return json(
			{
				ok: false,
				error: method === "GET" ? "Couldn't load that lead." : "Couldn't save that change.",
			},
			500,
		);
	}
}

export async function handleLeadExport(context) {
	const denied = authorizeCrm(context.request, context.locals);
	if (denied) return denied;
	if (context.request.method.toUpperCase() !== "GET") {
		return json({ ok: false, error: "Method not allowed." }, 405);
	}
	const query = filters(context.url);
	if (query.error) return query.error;
	const opened = await database(context.locals);
	if (opened.error) return opened.error;
	try {
		const leads = await listLeads(opened.db, {
			stage: query.stage,
			q: query.q ? query.q : undefined,
			limit: 5000,
		});
		return new Response(leadsToCsv(leads), {
			headers: {
				"content-type": "text/csv; charset=utf-8",
				"content-disposition": 'attachment; filename="leads.csv"',
				"cache-control": "private, no-store",
			},
		});
	} catch (error) {
		console.error("[crm] export failed", error instanceof Error ? error.name : "Error");
		return json({ ok: false, error: "Couldn't export leads." }, 500);
	}
}
