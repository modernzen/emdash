/**
 * D1 store for bookkeeper leads and clients.
 *
 * The table is created on first use so a `wrangler deploy` still persists
 * quotes when the operator has not run `d1/crm.sql` by hand. Statements match
 * that file.
 */

export const STAGES = ["new", "contacted", "quote_sent", "active_client", "archived"];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FORMULA = /^[=+\-@\t\r]/;
const CSV_SPECIAL = /[",\n\r]/;
const SOURCE_BREAK = /[\r\n]/;
const YES_NO = new Set(["yes", "no", "unsure", ""]);

const SCHEMA = [
	`CREATE TABLE IF NOT EXISTS crm_leads (
		id TEXT PRIMARY KEY,
		name TEXT NOT NULL,
		email TEXT NOT NULL,
		business_name TEXT NOT NULL,
		business_type TEXT NOT NULL DEFAULT '',
		monthly_transaction_volume TEXT NOT NULL DEFAULT '',
		requested_services TEXT NOT NULL DEFAULT '[]',
		sellers_permit TEXT NOT NULL DEFAULT '',
		sales_tax TEXT NOT NULL DEFAULT '',
		account_count TEXT NOT NULL DEFAULT '',
		software TEXT NOT NULL DEFAULT '',
		project_notes TEXT NOT NULL DEFAULT '',
		stage TEXT NOT NULL DEFAULT 'new',
		quoted_setup_fee REAL,
		quoted_monthly_fee REAL,
		next_follow_up TEXT,
		internal_notes TEXT NOT NULL DEFAULT '',
		source TEXT NOT NULL DEFAULT 'quote',
		created_at TEXT NOT NULL,
		updated_at TEXT NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS idx_crm_leads_stage_created ON crm_leads (stage, created_at)`,
	`CREATE INDEX IF NOT EXISTS idx_crm_leads_created_at ON crm_leads (created_at)`,
];

const CSV_COLUMNS = [
	["name", "Name"],
	["email", "Email"],
	["businessName", "Business name"],
	["businessType", "Business type"],
	["monthlyTransactionVolume", "Monthly transaction volume"],
	["requestedServices", "Requested services"],
	["sellersPermit", "Seller's permit"],
	["salesTax", "Collects sales tax"],
	["accountCount", "Accounts to reconcile"],
	["software", "Software"],
	["projectNotes", "Project notes"],
	["stage", "Stage"],
	["quotedSetupFee", "Quoted setup fee"],
	["quotedMonthlyFee", "Quoted monthly fee"],
	["nextFollowUp", "Next follow-up"],
	["internalNotes", "Internal notes"],
	["source", "Source"],
	["createdAt", "Created at"],
	["updatedAt", "Updated at"],
];

const ready = new WeakMap();

function text(value, max) {
	if (typeof value !== "string") return "";
	return value.trim().slice(0, max);
}

function bound(db, sql, params = []) {
	const statement = db.prepare(sql);
	return params.length > 0 ? statement.bind(...params) : statement;
}

export async function ensureCrmSchema(db) {
	const existing = ready.get(db);
	if (existing) return existing;
	const pending = applySchema(db).catch((error) => {
		ready.delete(db);
		throw error;
	});
	ready.set(db, pending);
	return pending;
}

async function applySchema(db) {
	for (const sql of SCHEMA) {
		await bound(db, sql).run();
	}
}

function mapLead(row) {
	if (!row) return null;
	let services = [];
	try {
		const parsed = JSON.parse(String(row.requested_services ?? "[]"));
		services = Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
	} catch {
		services = [];
	}
	return {
		id: row.id,
		name: row.name,
		email: row.email,
		businessName: row.business_name,
		businessType: row.business_type ?? "",
		monthlyTransactionVolume: row.monthly_transaction_volume ?? "",
		requestedServices: services,
		sellersPermit: row.sellers_permit ?? "",
		salesTax: row.sales_tax ?? "",
		accountCount: row.account_count ?? "",
		software: row.software ?? "",
		projectNotes: row.project_notes ?? "",
		stage: row.stage,
		quotedSetupFee: row.quoted_setup_fee ?? null,
		quotedMonthlyFee: row.quoted_monthly_fee ?? null,
		nextFollowUp: row.next_follow_up ?? null,
		internalNotes: row.internal_notes ?? "",
		source: row.source,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

function emptyCounts() {
	return { new: 0, contacted: 0, quote_sent: 0, active_client: 0, archived: 0 };
}

export function escapeLike(value) {
	return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

export async function countByStage(db) {
	await ensureCrmSchema(db);
	const result = await bound(db, "SELECT stage, COUNT(*) AS n FROM crm_leads GROUP BY stage").all();
	const counts = emptyCounts();
	for (const row of result.results ?? []) {
		if (Object.hasOwn(counts, row.stage)) counts[row.stage] = Number(row.n);
	}
	return counts;
}

export async function listLeads(db, { stage, q, limit = 200 } = {}) {
	await ensureCrmSchema(db);
	const where = [];
	const params = [];
	if (stage) {
		where.push("stage = ?");
		params.push(stage);
	}
	if (q) {
		const like = `%${escapeLike(q.toLowerCase())}%`;
		where.push(
			"(lower(name) LIKE ? ESCAPE '\\' OR lower(email) LIKE ? ESCAPE '\\' OR lower(business_name) LIKE ? ESCAPE '\\')",
		);
		params.push(like, like, like);
	}
	const clause = where.length > 0 ? ` WHERE ${where.join(" AND ")}` : "";
	params.push(limit);
	const result = await bound(
		db,
		`SELECT * FROM crm_leads${clause} ORDER BY created_at DESC, id DESC LIMIT ?`,
		params,
	).all();
	return (result.results ?? []).map(mapLead);
}

export async function getLead(db, id) {
	await ensureCrmSchema(db);
	const row = await bound(db, "SELECT * FROM crm_leads WHERE id = ?", [id]).first();
	return mapLead(row);
}

export async function insertLead(db, input) {
	await ensureCrmSchema(db);
	const now = new Date().toISOString();
	const id = crypto.randomUUID();
	const services = JSON.stringify(input.requestedServices ?? []);
	await bound(
		db,
		`INSERT INTO crm_leads (
			id, name, email, business_name, business_type, monthly_transaction_volume,
			requested_services, sellers_permit, sales_tax, account_count, software,
			project_notes, stage, quoted_setup_fee, quoted_monthly_fee, next_follow_up,
			internal_notes, source, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			input.name,
			input.email,
			input.businessName,
			input.businessType ?? "",
			input.monthlyTransactionVolume ?? "",
			services,
			input.sellersPermit ?? "",
			input.salesTax ?? "",
			input.accountCount ?? "",
			input.software ?? "",
			input.projectNotes ?? "",
			input.stage ?? "new",
			input.quotedSetupFee ?? null,
			input.quotedMonthlyFee ?? null,
			input.nextFollowUp ?? null,
			input.internalNotes ?? "",
			input.source ?? "quote",
			now,
			now,
		],
	).run();
	return getLead(db, id);
}

export async function insertQuoteLead(db, value) {
	return insertLead(db, {
		name: value.name,
		email: value.email,
		businessName: value.businessName,
		businessType: value.businessDescription,
		monthlyTransactionVolume: value.monthlyVolume,
		requestedServices: value.services,
		sellersPermit: value.sellersPermit,
		salesTax: value.salesTax,
		accountCount: value.accountCount,
		software: value.software,
		projectNotes: value.notes ?? "",
		stage: "new",
		source: "quote",
		internalNotes: "",
	});
}

export async function updateLead(db, id, patch) {
	await ensureCrmSchema(db);
	const sets = [];
	const params = [];
	const columns = {
		stage: "stage",
		quotedSetupFee: "quoted_setup_fee",
		quotedMonthlyFee: "quoted_monthly_fee",
		nextFollowUp: "next_follow_up",
		internalNotes: "internal_notes",
	};
	for (const [key, column] of Object.entries(columns)) {
		if (!Object.hasOwn(patch, key)) continue;
		sets.push(`${column} = ?`);
		params.push(patch[key]);
	}
	if (sets.length === 0) return getLead(db, id);
	sets.push("updated_at = ?");
	params.push(new Date().toISOString(), id);
	const result = await bound(
		db,
		`UPDATE crm_leads SET ${sets.join(", ")} WHERE id = ?`,
		params,
	).run();
	if (Number(result?.meta?.changes ?? 0) < 1) return null;
	return getLead(db, id);
}

export async function deleteLead(db, id) {
	await ensureCrmSchema(db);
	const result = await bound(db, "DELETE FROM crm_leads WHERE id = ?", [id]).run();
	return Number(result?.meta?.changes ?? 0) > 0;
}

export function normalizeFee(value) {
	if (value === null || value === undefined || value === "") return { value: null };
	const number =
		typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
	if (!Number.isFinite(number) || number < 0 || number > 1_000_000_000) {
		return { error: "Enter a fee as a non-negative amount." };
	}
	return { value: Math.round(number * 100) / 100 };
}

export function normalizeDate(value) {
	if (value === null || value === undefined || value === "") return { value: null };
	if (typeof value !== "string" || !DATE.test(value)) {
		return { error: "Enter the follow-up as YYYY-MM-DD." };
	}
	const [year, month, day] = value.split("-").map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	if (
		date.getUTCFullYear() !== year ||
		date.getUTCMonth() !== month - 1 ||
		date.getUTCDate() !== day
	) {
		return { error: "Enter a real follow-up date." };
	}
	return { value };
}

export function normalizePatch(input) {
	if (typeof input !== "object" || input === null) {
		return { ok: false, error: "Send the update as JSON." };
	}
	const patch = {};
	if (Object.hasOwn(input, "stage")) {
		if (!STAGES.includes(input.stage)) return { ok: false, error: "Choose a valid stage." };
		patch.stage = input.stage;
	}
	for (const key of ["quotedSetupFee", "quotedMonthlyFee"]) {
		if (!Object.hasOwn(input, key)) continue;
		const fee = normalizeFee(input[key]);
		if (fee.error) return { ok: false, error: fee.error };
		patch[key] = fee.value;
	}
	if (Object.hasOwn(input, "nextFollowUp")) {
		const follow = normalizeDate(input.nextFollowUp);
		if (follow.error) return { ok: false, error: follow.error };
		patch.nextFollowUp = follow.value;
	}
	if (Object.hasOwn(input, "internalNotes")) {
		if (typeof input.internalNotes !== "string") return { ok: false, error: "Notes must be text." };
		patch.internalNotes = input.internalNotes.trim().slice(0, 8000);
	}
	if (Object.keys(patch).length === 0) return { ok: false, error: "Nothing to update." };
	return { ok: true, value: patch };
}

function servicesFrom(value) {
	const raw = Array.isArray(value)
		? value
		: typeof value === "string" && value.trim()
			? value.split(",")
			: [];
	return raw
		.map((item) => text(item, 80))
		.filter(Boolean)
		.slice(0, 12);
}

export function normalizeManualLead(input) {
	const body = typeof input === "object" && input !== null ? input : {};
	const errors = {};
	const name = text(body.name, 80);
	const email = text(body.email, 120);
	const businessName = text(body.businessName, 120);
	if (!name) errors.name = "Enter a name.";
	if (!email || !EMAIL.test(email)) errors.email = "Enter a valid email address.";
	if (!businessName) errors.businessName = "Enter the business name.";

	const salesTax = text(body.salesTax, 20);
	const sellersPermit = text(body.sellersPermit, 20);
	if (!YES_NO.has(salesTax)) errors.salesTax = "Choose yes, no, or not sure.";
	if (!YES_NO.has(sellersPermit)) errors.sellersPermit = "Choose yes, no, or not sure.";

	const stageText = text(body.stage, 40);
	const stage = stageText ? stageText : "new";
	if (!STAGES.includes(stage)) errors.stage = "Choose a valid stage.";

	const sourceText = text(body.source, 40);
	const source = sourceText ? sourceText : "referral";
	if (SOURCE_BREAK.test(source)) errors.source = "Enter a short source.";

	const setup = normalizeFee(body.quotedSetupFee ?? null);
	const monthly = normalizeFee(body.quotedMonthlyFee ?? null);
	const follow = normalizeDate(body.nextFollowUp ?? null);
	if (setup.error) errors.quotedSetupFee = setup.error;
	if (monthly.error) errors.quotedMonthlyFee = monthly.error;
	if (follow.error) errors.nextFollowUp = follow.error;

	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return {
		ok: true,
		value: {
			name,
			email,
			businessName,
			businessType: text(body.businessType ?? body.businessDescription, 2000),
			monthlyTransactionVolume: text(body.monthlyTransactionVolume ?? body.monthlyVolume, 40),
			requestedServices: servicesFrom(body.services ?? body.requestedServices),
			sellersPermit,
			salesTax,
			accountCount: text(body.accountCount, 40),
			software: text(body.software, 80),
			projectNotes: text(body.projectNotes ?? body.notes, 4000),
			stage,
			quotedSetupFee: setup.value,
			quotedMonthlyFee: monthly.value,
			nextFollowUp: follow.value,
			internalNotes: text(body.internalNotes, 8000),
			source,
		},
	};
}

function csvCell(value) {
	let cell = Array.isArray(value) ? value.join("; ") : value == null ? "" : String(value);
	if (FORMULA.test(cell)) cell = `'${cell}`;
	if (CSV_SPECIAL.test(cell)) return `"${cell.replaceAll('"', '""')}"`;
	return cell;
}

export function leadsToCsv(leads) {
	const header = CSV_COLUMNS.map(([, label]) => csvCell(label)).join(",");
	const lines = leads.map((lead) => CSV_COLUMNS.map(([key]) => csvCell(lead[key])).join(","));
	return `\uFEFF${[header, ...lines].join("\r\n")}\r\n`;
}

export async function openLeadDatabase(locals) {
	// Tests pass a database directly. Do not read Astro.locals.runtime.env:
	// that getter throws on current Astro Cloudflare builds.
	const injected = locals?.crmDb;
	if (injected && typeof injected.prepare === "function") return injected;
	try {
		const workers = await import("cloudflare:workers");
		const db = workers?.env?.DB;
		if (db && typeof db.prepare === "function") return db;
	} catch {
		return undefined;
	}
	return undefined;
}

function webhookFrom(value) {
	if (typeof value !== "string" || !value.trim()) return undefined;
	try {
		const url = new URL(value.trim());
		if (url.protocol === "https:") return url.toString();
	} catch {
		return undefined;
	}
	return undefined;
}

export async function readWebhookUrl(locals) {
	const direct = webhookFrom(locals?.quoteWebhookUrl);
	if (direct) return direct;
	try {
		const workers = await import("cloudflare:workers");
		return webhookFrom(workers?.env?.QUOTE_WEBHOOK_URL);
	} catch {
		return undefined;
	}
}
