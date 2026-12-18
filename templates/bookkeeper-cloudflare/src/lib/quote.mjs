const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SALES_TAX = new Set(["yes", "no", "unsure"]);

/**
 * @param {unknown} value
 * @param {number} max
 */
function text(value, max) {
	if (typeof value !== "string") return "";
	return value.trim().slice(0, max);
}

/**
 * @param {Record<string, string>} errors
 * @param {string} field
 * @param {string} message
 */
function setError(errors, field, message) {
	errors[field] = message;
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} body
 */
export function validateQuote(body) {
	const input = isRecord(body) ? body : {};
	/** @type {Record<string, string>} */
	const errors = {};

	const name = text(input.name, 80);
	const email = text(input.email, 120);
	const businessName = text(input.businessName, 120);
	const businessDescription = text(input.businessDescription, 2000);
	const salesTax = text(input.salesTax, 20);
	const sellersPermit = text(input.sellersPermit, 20);
	const accountCount = text(input.accountCount, 40);
	const monthlyVolume = text(input.monthlyVolume, 40);
	const software = text(input.software, 80);
	const notes = text(input.notes, 4000);

	const rawServices = Array.isArray(input.services)
		? input.services
		: typeof input.services === "string" && input.services.trim()
			? [input.services]
			: [];
	const services = rawServices
		.map((item) => text(item, 80))
		.filter(Boolean)
		.slice(0, 12);

	if (!name) setError(errors, "name", "Enter your name.");
	if (!email || !EMAIL.test(email)) setError(errors, "email", "Enter a valid email address.");
	if (!businessName) setError(errors, "businessName", "Enter the business name.");
	if (businessDescription.length < 10) {
		setError(errors, "businessDescription", "Describe the business in a sentence or two.");
	}
	if (!SALES_TAX.has(salesTax))
		setError(errors, "salesTax", "Tell us whether you collect sales tax.");
	if (!SALES_TAX.has(sellersPermit)) {
		setError(errors, "sellersPermit", "Tell us whether you need a seller's permit.");
	}
	if (services.length === 0) setError(errors, "services", "Choose at least one service.");
	if (!accountCount) setError(errors, "accountCount", "Tell us how many accounts to reconcile.");
	if (!monthlyVolume) setError(errors, "monthlyVolume", "Tell us the monthly volume.");
	if (!software) setError(errors, "software", "Tell us which software you use.");

	if (Object.keys(errors).length > 0) return { ok: false, errors };

	return {
		ok: true,
		value: {
			name,
			email,
			businessName,
			businessDescription,
			salesTax,
			sellersPermit,
			services,
			accountCount,
			monthlyVolume,
			software,
			notes,
		},
	};
}

/**
 * @param {{ name: string, email: string, salesTax: string, sellersPermit: string }} value
 */
export function confirmationMessage(value) {
	const base = `Thanks, ${value.name}. We'll email a quote confirmation to ${value.email}.`;
	if (value.salesTax === "yes" || value.sellersPermit === "yes") {
		return `${base} This practice does not prepare sales tax returns or seller's permit filings. The quote covers bookkeeping only.`;
	}
	return base;
}
