import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { countByStage } from "./crm-db.mjs";
import { handleLeadExport, handleLeadItem, handleLeadsCollection } from "./crm-http.mjs";
import { handleQuotePost } from "./quote-request.mjs";

const EMAIL_IN_CONFIRMATION = /ada@example.com/;
const CSV_TYPE = /text\/csv/;
const CSV_BUSINESS = /Business name/;
const CSV_COLE = /Cole Goods/;
const CSV_STAGE = /quote_sent/;
const CSV_ADA = /Ada Martin/;
const CSV_FORMULA = /'=HYPERLINK/;
const CSV_QUOTED_NAME = /"North, ""Harbor"" Goods"/;

const valid = {
	name: "Ada Martin",
	email: "ada@example.com",
	businessName: "Martin Studio",
	businessDescription: "A two-person design studio with one checking account.",
	salesTax: "no",
	sellersPermit: "no",
	services: ["Monthly bookkeeping", "Catch-up"],
	accountCount: "1",
	monthlyVolume: "Under $25k",
	software: "QuickBooks Online",
	notes: "Please start next month.",
};

function memoryDb() {
	const sqlite = new DatabaseSync(":memory:");
	return {
		sqlite,
		d1: {
			prepare(sql) {
				const run = (params) => ({
					async run() {
						const info = sqlite.prepare(sql).run(...params);
						return { success: true, meta: { changes: Number(info.changes ?? 0) } };
					},
					async all() {
						return { results: sqlite.prepare(sql).all(...params) };
					},
					async first() {
						return sqlite.prepare(sql).get(...params) ?? null;
					},
				});
				return {
					bind(...params) {
						return run(params);
					},
					...run([]),
				};
			},
		},
	};
}

function quoteRequest(body, db, extras = {}) {
	return handleQuotePost({
		request: new Request("https://ledger.example/api/quote", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		}),
		locals: { crmDb: db, quoteWebhookUrl: extras.webhook },
		fetch: extras.fetch,
	});
}

function editor(db, role = 40) {
	return { user: { id: "user-1", role, disabled: false }, crmDb: db };
}

function crmRequest(method, path, { db, role, csrf = true, body, user } = {}) {
	const headers = { accept: "application/json" };
	if (csrf) headers["X-EmDash-Request"] = "1";
	if (body !== undefined) headers["content-type"] = "application/json";
	const url = new URL(path, "https://ledger.example");
	const request =
		body === undefined
			? new Request(url, { method, headers })
			: new Request(url, {
					method: method === "GET" ? "POST" : method,
					headers,
					body: JSON.stringify(body),
				});
	return {
		request,
		url,
		locals:
			user === undefined && db
				? editor(db, role)
				: user === undefined
					? {}
					: { ...user, crmDb: db },
		params: { id: url.pathname.split("/").at(-1) },
	};
}

test("a valid quote is stored as a new lead and the confirmation still names the email", async () => {
	const { d1 } = memoryDb();
	const response = await quoteRequest(valid, d1);
	assert.equal(response.status, 200);
	const body = await response.json();
	assert.equal(body.ok, true);
	assert.match(body.message, EMAIL_IN_CONFIRMATION);

	const leads = await handleLeadsCollection(crmRequest("GET", "/api/crm/leads", { db: d1 }));
	const listed = await leads.json();
	assert.equal(listed.counts.new, 1);
	assert.equal(listed.leads.length, 1);
	const lead = listed.leads[0];
	assert.equal(lead.stage, "new");
	assert.equal(lead.name, "Ada Martin");
	assert.equal(lead.email, "ada@example.com");
	assert.equal(lead.businessName, "Martin Studio");
	assert.equal(lead.businessType, valid.businessDescription);
	assert.equal(lead.monthlyTransactionVolume, "Under $25k");
	assert.deepEqual(lead.requestedServices, ["Monthly bookkeeping", "Catch-up"]);
	assert.equal(lead.sellersPermit, "no");
	assert.equal(lead.salesTax, "no");
	assert.equal(lead.projectNotes, "Please start next month.");
	assert.equal(lead.source, "quote");
	assert.equal(lead.quotedSetupFee, null);
	assert.equal(lead.internalNotes, "");
});

test("an invalid quote and a honeypot are not stored", async () => {
	const { d1 } = memoryDb();
	const invalid = await quoteRequest({ ...valid, email: "not-an-email" }, d1);
	assert.equal(invalid.status, 400);
	const honeypot = await quoteRequest({ ...valid, companyWebsite: "https://spam.example" }, d1);
	assert.equal(honeypot.status, 200);
	assert.deepEqual(await countByStage(d1), {
		new: 0,
		contacted: 0,
		quote_sent: 0,
		active_client: 0,
		archived: 0,
	});
});

test("a failed webhook still saves the lead", async () => {
	const { d1 } = memoryDb();
	let called = false;
	const response = await quoteRequest(valid, d1, {
		webhook: "https://hooks.example/quotes",
		fetch: async () => {
			called = true;
			throw new Error("down");
		},
	});
	assert.equal(called, true);
	assert.equal(response.status, 200);
	const counts = await countByStage(d1);
	assert.equal(counts.new, 1);
});

test("an unset webhook still saves the lead", async () => {
	const { d1 } = memoryDb();
	const response = await quoteRequest(valid, d1, {
		fetch: async () => {
			throw new Error("webhook should not be called");
		},
	});
	assert.equal(response.status, 200);
	assert.equal((await countByStage(d1)).new, 1);
});

test("CRM routes reject anonymous and low-privilege callers", async () => {
	const { d1 } = memoryDb();
	const anonymous = await handleLeadsCollection(crmRequest("GET", "/api/crm/leads", { user: {} }));
	assert.equal(anonymous.status, 401);

	const contributor = await handleLeadsCollection(
		crmRequest("GET", "/api/crm/leads", { db: d1, role: 20 }),
	);
	assert.equal(contributor.status, 403);

	const missingHeader = await handleLeadsCollection(
		crmRequest("POST", "/api/crm/leads", {
			db: d1,
			csrf: false,
			body: { name: "Rae", email: "rae@example.com", businessName: "Rae Co" },
		}),
	);
	assert.equal(missingHeader.status, 403);
	assert.equal((await countByStage(d1)).new, 0);
});

test("an editor can add, update, export, and delete a lead", async () => {
	const { d1 } = memoryDb();
	const created = await handleLeadsCollection(
		crmRequest("POST", "/api/crm/leads", {
			db: d1,
			body: {
				name: "Rae Cole",
				email: "rae@example.com",
				businessName: "Cole Goods",
				businessType: "A market stall",
				monthlyVolume: "$25k–$100k",
				services: "Monthly bookkeeping, Catch-up",
				notes: "Referred by a neighbor.",
				quotedSetupFee: 400,
				quotedMonthlyFee: 250,
			},
		}),
	);
	assert.equal(created.status, 201);
	const { lead } = await created.json();
	assert.equal(lead.stage, "new");
	assert.equal(lead.source, "referral");
	assert.deepEqual(lead.requestedServices, ["Monthly bookkeeping", "Catch-up"]);

	const updated = await handleLeadItem(
		crmRequest("PATCH", `/api/crm/leads/${lead.id}`, {
			db: d1,
			body: {
				stage: "quote_sent",
				quotedSetupFee: 450,
				quotedMonthlyFee: 275,
				nextFollowUp: "2026-04-15",
				internalNotes: "Sent the quote on Tuesday.",
			},
		}),
	);
	assert.equal(updated.status, 200);
	const saved = await updated.json();
	assert.equal(saved.lead.stage, "quote_sent");
	assert.equal(saved.lead.quotedSetupFee, 450);
	assert.equal(saved.lead.quotedMonthlyFee, 275);
	assert.equal(saved.lead.nextFollowUp, "2026-04-15");
	assert.equal(saved.lead.internalNotes, "Sent the quote on Tuesday.");
	assert.equal(saved.lead.businessType, "A market stall");

	const searched = await handleLeadsCollection(
		crmRequest("GET", "/api/crm/leads?q=cole%20goods", { db: d1 }),
	);
	const found = await searched.json();
	assert.equal(found.leads.length, 1);
	assert.equal(found.counts.quote_sent, 1);
	assert.equal(found.counts.new, 0);

	const filtered = await handleLeadsCollection(
		crmRequest("GET", "/api/crm/leads?stage=new", { db: d1 }),
	);
	assert.equal((await filtered.json()).leads.length, 0);

	const exported = await handleLeadExport(
		crmRequest("GET", "/api/crm/export?stage=quote_sent", { db: d1 }),
	);
	assert.equal(exported.status, 200);
	assert.match(exported.headers.get("content-type") ?? "", CSV_TYPE);
	const csv = await exported.text();
	assert.match(csv, CSV_BUSINESS);
	assert.match(csv, CSV_COLE);
	assert.match(csv, CSV_STAGE);
	assert.doesNotMatch(csv, CSV_ADA);

	const removed = await handleLeadItem(
		crmRequest("DELETE", `/api/crm/leads/${lead.id}`, { db: d1 }),
	);
	assert.equal(removed.status, 200);
	const missing = await handleLeadItem(crmRequest("GET", `/api/crm/leads/${lead.id}`, { db: d1 }));
	assert.equal(missing.status, 404);
});

test("CSV export escapes formulas and quotes", async () => {
	const { d1 } = memoryDb();
	await handleLeadsCollection(
		crmRequest("POST", "/api/crm/leads", {
			db: d1,
			body: {
				name: '=HYPERLINK("x")',
				email: "formula@example.com",
				businessName: 'North, "Harbor" Goods',
			},
		}),
	);
	const exported = await handleLeadExport(crmRequest("GET", "/api/crm/export", { db: d1 }));
	const csv = await exported.text();
	assert.match(csv, CSV_FORMULA);
	assert.match(csv, CSV_QUOTED_NAME);
});

test("the checked-in D1 file creates a table the store can write", async () => {
	const { sqlite, d1 } = memoryDb();
	const sql = readFileSync(new URL("../../d1/crm.sql", import.meta.url), "utf8");
	sqlite.exec(sql);
	const response = await quoteRequest(
		{ ...valid, email: "file@example.com", businessName: "File Schema" },
		d1,
	);
	assert.equal(response.status, 200);
	const counts = await countByStage(d1);
	assert.equal(counts.new, 1);
});
