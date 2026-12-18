/**
 * Turn seed/client.json into the EmDash seed file at seed/seed.json.
 *
 *   node scripts/build-seed.mjs
 *
 * Edit client.json for a new bookkeeper, run this, then seed the site.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * @param {unknown} value
 * @param {string} label
 * @returns {string}
 */
function requiredString(value, label) {
	if (typeof value !== "string" || value.trim() === "") {
		throw new Error(`${label} must be a non-empty string`);
	}
	return value.trim();
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @param {string} label
 * @returns {Record<string, unknown>}
 */
function requireRecord(value, label) {
	if (!isRecord(value)) throw new Error(`${label} must be an object`);
	return value;
}

/**
 * @param {unknown} value
 * @param {string} label
 * @returns {unknown[]}
 */
function requireList(value, label) {
	if (!Array.isArray(value) || value.length === 0) {
		throw new Error(`${label} must be a non-empty array`);
	}
	return value;
}

/**
 * @param {unknown} value
 * @param {string} label
 * @returns {Record<string, unknown>[]}
 */
function requireRecordList(value, label) {
	const items = requireList(value, label);
	const records = [];
	for (const item of items) {
		if (!isRecord(item)) throw new Error(`${label} must contain objects`);
		records.push(item);
	}
	return records;
}

/**
 * @param {string} title
 * @param {string} body
 */
function titledLine(title, body) {
	return `${title.trim()} | ${body.trim()}`;
}

/**
 * @param {string} slug
 * @param {string} label
 */
function textField(slug, label) {
	return { slug, label, type: "text" };
}

/**
 * @param {string} slug
 * @param {string} label
 * @param {boolean} [required]
 */
function stringField(slug, label, required = false) {
	return {
		slug,
		label,
		type: "string",
		...(required ? { required: true } : {}),
		searchable: true,
	};
}

/**
 * @param {unknown} client
 */
export function buildSeed(client) {
	if (typeof client !== "object" || client === null) {
		throw new Error("Client seed must be an object");
	}
	const source = requireRecord(client, "Client seed");
	const businessName = requiredString(source.businessName, "businessName");
	const tagline = requiredString(source.tagline, "tagline");
	const hero = requireRecord(source.hero, "hero");
	const founder = requireRecord(source.founder, "founder");
	const cta = requireRecord(source.cta, "cta");
	const trust = requireList(source.trust, "trust");
	const steps = requireRecordList(source.steps, "steps");
	const pillars = requireRecordList(source.pillars, "pillars");
	const services = requireRecordList(source.services, "services");
	const faqs = requireRecordList(source.faqs, "faqs");

	return {
		$schema: "https://emdashcms.com/seed.schema.json",
		version: "1",
		meta: {
			name: businessName,
			description: `Bookkeeper site seed for ${businessName}`,
			author: "Modern Zen",
		},
		settings: {
			title: businessName,
			tagline,
		},
		collections: [
			{
				slug: "practice",
				label: "Practice profile",
				labelSingular: "Practice profile",
				description:
					"Home, about, and the scope note. Keep a single published entry with the slug profile.",
				supports: ["drafts", "revisions", "preview"],
				fields: [
					stringField("business_name", "Business name", true),
					textField("tagline", "Tagline"),
					stringField("hero_headline", "Hero headline", true),
					textField("hero_subheadline", "Hero subheadline"),
					textField("trust_points", "Trust points (one per line)"),
					textField("steps", "How it works (one per line: Title | Description)"),
					stringField("cta_headline", "Closing headline"),
					textField("cta_body", "Closing text"),
					textField("exclusions", "Scope and exclusions"),
					stringField("founder_name", "Founder name"),
					textField("founder_story", "Founder story"),
					textField("pillars", "Brand pillars (one per line: Title | Description)"),
					{ slug: "portrait", label: "Portrait", type: "image" },
				],
			},
			{
				slug: "services",
				label: "Services",
				labelSingular: "Service",
				description: "Services shown on the home page and the services page.",
				supports: ["drafts", "revisions", "preview"],
				fields: [
					stringField("title", "Title", true),
					textField("summary", "Summary"),
					textField("details", "Details"),
					{ slug: "sort_order", label: "Sort order", type: "integer" },
				],
			},
			{
				slug: "faqs",
				label: "FAQs",
				labelSingular: "FAQ",
				description: "Questions and answers for the FAQ page.",
				supports: ["drafts", "revisions", "preview"],
				fields: [
					stringField("question", "Question", true),
					textField("answer", "Answer"),
					{ slug: "sort_order", label: "Sort order", type: "integer" },
				],
			},
		],
		menus: [
			{
				name: "primary",
				label: "Primary",
				items: [
					{ type: "custom", label: "Home", url: "/" },
					{ type: "custom", label: "Services", url: "/services" },
					{ type: "custom", label: "About", url: "/about" },
					{ type: "custom", label: "FAQ", url: "/faq" },
					{
						type: "custom",
						label: "Request a quote",
						url: "/request-a-quote",
						cssClasses: "button",
					},
				],
			},
		],
		content: {
			practice: [
				{
					id: "profile",
					slug: "profile",
					status: "published",
					data: {
						business_name: businessName,
						tagline,
						hero_headline: requiredString(hero?.headline, "hero.headline"),
						hero_subheadline: requiredString(hero?.subheadline, "hero.subheadline"),
						trust_points: trust.map((item) => requiredString(item, "trust item")).join("\n"),
						steps: steps
							.map((step) =>
								titledLine(
									requiredString(step.title, "step title"),
									requiredString(step.body, "step body"),
								),
							)
							.join("\n"),
						cta_headline: requiredString(cta?.headline, "cta.headline"),
						cta_body: requiredString(cta?.body, "cta.body"),
						exclusions: requiredString(source.exclusions, "exclusions"),
						founder_name: requiredString(founder?.name, "founder.name"),
						founder_story: requiredString(founder?.story, "founder.story"),
						pillars: pillars
							.map((pillar) =>
								titledLine(
									requiredString(pillar.title, "pillar title"),
									requiredString(pillar.body, "pillar body"),
								),
							)
							.join("\n"),
					},
				},
			],
			services: services.map((service, index) => ({
				id: requiredString(service.slug, "service slug"),
				slug: requiredString(service.slug, "service slug"),
				status: "published",
				data: {
					title: requiredString(service.title, "service title"),
					summary: requiredString(service.summary, "service summary"),
					details: requiredString(service.details, "service details"),
					sort_order: index + 1,
				},
			})),
			faqs: faqs.map((faq, index) => ({
				id: requiredString(faq.slug, "faq slug"),
				slug: requiredString(faq.slug, "faq slug"),
				status: "published",
				data: {
					question: requiredString(faq.question, "faq question"),
					answer: requiredString(faq.answer, "faq answer"),
					sort_order: index + 1,
				},
			})),
		},
	};
}

const invokedDirectly = process.argv[1]?.endsWith("build-seed.mjs") === true;
if (invokedDirectly) {
	const clientPath = join(root, "seed", "client.json");
	const client = JSON.parse(readFileSync(clientPath, "utf8"));
	const seed = buildSeed(client);
	writeFileSync(join(root, "seed", "seed.json"), `${JSON.stringify(seed, null, "\t")}\n`);
}
