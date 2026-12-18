import assert from "node:assert/strict";
import test from "node:test";

import { confirmationMessage, validateQuote } from "./quote.mjs";

const EMAIL_ERROR = /email/i;
const SERVICE_ERROR = /service/i;
const EXAMPLE_EMAIL = /ada@example.com/;
const SALES_TAX_RETURNS = /sales tax returns/;
const SELLERS_PERMIT = /seller's permit/;

const valid = {
	name: "Ada Martin",
	email: "ada@example.com",
	businessName: "Martin Studio",
	businessDescription: "A two-person design studio with one checking account.",
	salesTax: "no",
	sellersPermit: "unsure",
	services: ["Monthly bookkeeping"],
	accountCount: "1",
	monthlyVolume: "Under $25k",
	software: "QuickBooks Online",
	notes: "",
};

test("accepts a complete quote request", () => {
	const result = validateQuote(valid);
	assert.equal(result.ok, true);
	if (result.ok) assert.equal(result.value.email, "ada@example.com");
});

test("rejects a missing email and an empty service list", () => {
	const result = validateQuote({ ...valid, email: "not-an-email", services: [] });
	assert.equal(result.ok, false);
	if (!result.ok) {
		assert.match(result.errors.email, EMAIL_ERROR);
		assert.match(result.errors.services, SERVICE_ERROR);
	}
});

test("confirmation names the email and the sales-tax limit", () => {
	assert.match(confirmationMessage(valid), EXAMPLE_EMAIL);
	assert.doesNotMatch(confirmationMessage(valid), SALES_TAX_RETURNS);
	const limited = confirmationMessage({ ...valid, salesTax: "yes" });
	assert.match(limited, SALES_TAX_RETURNS);
	assert.match(limited, SELLERS_PERMIT);
});
