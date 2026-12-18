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
	const source = /** @type {Record<string, unknown>} */ (client);
	const businessName = requiredString(source.businessName, "businessName");
	const tagline = requiredString(source.tagline, "tagline");
	const hero = /** @type {Record<string, unknown>} */ (source.hero);
	const founder = /** @type {Record<string, unknown>} */ (source.founder);
	const cta = /** @type {Record<string, unknown>} */ (source.cta);
	const trust = /** @type {unknown[]} */ (source.trust);
	const steps = /** @type {Record<string, unknown>[]} */ (source.steps);
	const pillars = /** @type {Record<string, unknown>[]} */ (source.pillars);
	const services = /** @type {Record<string, unknown>[]} */ (source.services);
	const faqs = /** @type {Record<string, unknown>[]} */ (source.faqs);

	if (!Array.isArray(trust) || trust.length === 0)
		throw new Error("trust must be a non-empty array");
	if (!Array.isArray(steps) || steps.length === 0)
		throw new Error("steps must be a non-empty array");
	if (!Array.isArray(services) || services.length === 0) {
		throw new Error("services must be a non-empty array");
	}
	if (!Array.isArray(faqs) || faqs.length === 0) throw new Error("faqs must be a non-empty array");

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
