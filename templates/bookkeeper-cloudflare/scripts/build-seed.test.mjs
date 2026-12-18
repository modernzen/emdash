import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { buildSeed } from "./build-seed.mjs";

const SALES_TAX = /sales tax/i;
const SELLERS_PERMIT = /seller's permit/i;

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const client = JSON.parse(readFileSync(join(root, "seed", "client.json"), "utf8"));
const committed = JSON.parse(readFileSync(join(root, "seed", "seed.json"), "utf8"));

test("client.json rebuilds the committed EmDash seed", () => {
	assert.deepEqual(buildSeed(client), committed);
});

test("the seed carries the example services, exclusions, and FAQs", () => {
	const seed = buildSeed(client);
	const services = seed.content.services.map((entry) => entry.data.title);
	assert.deepEqual(services, ["Bookkeeping setup", "Cleanup and catch-up", "Monthly bookkeeping"]);
	assert.match(seed.content.practice[0].data.exclusions, SALES_TAX);
	assert.match(seed.content.practice[0].data.exclusions, SELLERS_PERMIT);
	assert.equal(seed.content.faqs.length >= 3, true);
	assert.equal(seed.settings.title, "Harbor Ledger");
	assert.equal(
		seed.content.faqs.some((entry) => SALES_TAX.test(entry.data.question)),
		true,
	);
});
