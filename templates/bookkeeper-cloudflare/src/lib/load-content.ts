import { getEmDashCollection, getEmDashEntry } from "emdash";

import client from "../../seed/client.json";
import { lines, sortOrder, titledLines } from "./copy";

export { client };

export async function loadPractice() {
	return getEmDashEntry("practice", "profile");
}

export async function loadServices() {
	const result = await getEmDashCollection("services", { status: "published", limit: 50 });
	const entries = result.entries.toSorted(
		(a, b) => sortOrder(a.data.sort_order, 0) - sortOrder(b.data.sort_order, 0),
	);
	return { ...result, entries };
}

export async function loadFaqs() {
	const result = await getEmDashCollection("faqs", { status: "published", limit: 50 });
	const entries = result.entries.toSorted(
		(a, b) => sortOrder(a.data.sort_order, 0) - sortOrder(b.data.sort_order, 0),
	);
	return { ...result, entries };
}

export function practiceView(
	data:
		| {
				business_name?: string | null;
				tagline?: string | null;
				hero_headline?: string | null;
				hero_subheadline?: string | null;
				trust_points?: string | null;
				steps?: string | null;
				cta_headline?: string | null;
				cta_body?: string | null;
				exclusions?: string | null;
				founder_name?: string | null;
				founder_story?: string | null;
				pillars?: string | null;
		  }
		| null
		| undefined,
) {
	return {
		businessName: data?.business_name?.trim() || client.businessName,
		tagline: data?.tagline?.trim() || client.tagline,
		headline: data?.hero_headline?.trim() || client.hero.headline,
		subheadline: data?.hero_subheadline?.trim() || client.hero.subheadline,
		trust: data?.trust_points ? lines(data.trust_points) : client.trust,
		steps: data?.steps
			? titledLines(data.steps)
			: client.steps.map((step) => ({ title: step.title, body: step.body })),
		ctaHeadline: data?.cta_headline?.trim() || client.cta.headline,
		ctaBody: data?.cta_body?.trim() || client.cta.body,
		exclusions: data?.exclusions?.trim() || client.exclusions,
		founderName: data?.founder_name?.trim() || client.founder.name,
		founderStory: data?.founder_story?.trim() || client.founder.story,
		pillars: data?.pillars
			? titledLines(data.pillars)
			: client.pillars.map((pillar) => ({ title: pillar.title, body: pillar.body })),
	};
}

export function serviceCards(
	entries: Array<{
		data: { title?: string | null; summary?: string | null; details?: string | null };
		edit?: { title?: object; summary?: object; details?: object };
	}>,
) {
	if (entries.length > 0) {
		return entries.map((entry) => ({
			title: entry.data.title ?? "",
			summary: entry.data.summary ?? "",
			details: entry.data.details ?? "",
			edit: entry.edit,
		}));
	}
	return client.services.map((service) => ({
		title: service.title,
		summary: service.summary,
		details: service.details,
		edit: undefined,
	}));
}

export function faqItems(
	entries: Array<{
		data: { question?: string | null; answer?: string | null };
		edit?: { question?: object; answer?: object };
	}>,
) {
	if (entries.length > 0) {
		return entries.map((entry) => ({
			question: entry.data.question ?? "",
			answer: entry.data.answer ?? "",
			edit: entry.edit,
		}));
	}
	return client.faqs.map((faq) => ({
		question: faq.question,
		answer: faq.answer,
		edit: undefined,
	}));
}
