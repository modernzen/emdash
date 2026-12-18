import { Badge, Button, Input, InputArea, LayerDialog, Select } from "@cloudflare/kumo";
import { useLingui } from "@lingui/react";
import { DownloadSimple, Plus, Trash } from "@phosphor-icons/react";
import type { PluginAdminExports } from "emdash";
import * as React from "react";

const STAGES = [
	["new", "New"],
	["contacted", "Contacted"],
	["quote_sent", "Quote sent"],
	["active_client", "Active client"],
	["archived", "Archived"],
] as const;

type Stage = (typeof STAGES)[number][0];

interface Lead {
	id: string;
	name: string;
	email: string;
	businessName: string;
	businessType: string;
	monthlyTransactionVolume: string;
	requestedServices: string[];
	sellersPermit: string;
	salesTax: string;
	accountCount: string;
	software: string;
	projectNotes: string;
	stage: Stage;
	quotedSetupFee: number | null;
	quotedMonthlyFee: number | null;
	nextFollowUp: string | null;
	internalNotes: string;
	source: string;
	createdAt: string;
	updatedAt: string;
}

interface Counts {
	new: number;
	contacted: number;
	quote_sent: number;
	active_client: number;
	archived: number;
}

interface Draft {
	stage: Stage;
	quotedSetupFee: string;
	quotedMonthlyFee: string;
	nextFollowUp: string;
	internalNotes: string;
}

const EMPTY_COUNTS: Counts = {
	new: 0,
	contacted: 0,
	quote_sent: 0,
	active_client: 0,
	archived: 0,
};

function stageLabel(stage: string): string {
	return STAGES.find(([value]) => value === stage)?.[1] ?? stage;
}

function answerLabel(value: string): string {
	if (value === "yes") return "Yes";
	if (value === "no") return "No";
	if (value === "unsure") return "Not sure";
	return "Not provided";
}

function formatWhen(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
		date,
	);
}

function draftFrom(lead: Lead): Draft {
	return {
		stage: lead.stage,
		quotedSetupFee: lead.quotedSetupFee == null ? "" : String(lead.quotedSetupFee),
		quotedMonthlyFee: lead.quotedMonthlyFee == null ? "" : String(lead.quotedMonthlyFee),
		nextFollowUp: lead.nextFollowUp ?? "",
		internalNotes: lead.internalNotes,
	};
}

function feeValue(value: string): number | null {
	const trimmed = value.trim();
	return trimmed === "" ? null : Number(trimmed);
}

interface CrmPayload {
	ok?: boolean;
	error?: string;
	errors?: Record<string, string>;
	leads?: Lead[];
	counts?: Counts;
	lead?: Lead;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | undefined {
	return typeof value === "string" ? value : undefined;
}

function readLead(value: unknown): Lead | undefined {
	if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string")
		return undefined;
	const services = Array.isArray(value.requestedServices)
		? value.requestedServices.filter((item): item is string => typeof item === "string")
		: [];
	const stage = STAGES.find(([item]) => item === value.stage)?.[0] ?? "new";
	return {
		id: value.id,
		name: value.name,
		email: readString(value.email) ?? "",
		businessName: readString(value.businessName) ?? "",
		businessType: readString(value.businessType) ?? "",
		monthlyTransactionVolume: readString(value.monthlyTransactionVolume) ?? "",
		requestedServices: services,
		sellersPermit: readString(value.sellersPermit) ?? "",
		salesTax: readString(value.salesTax) ?? "",
		accountCount: readString(value.accountCount) ?? "",
		software: readString(value.software) ?? "",
		projectNotes: readString(value.projectNotes) ?? "",
		stage,
		quotedSetupFee: typeof value.quotedSetupFee === "number" ? value.quotedSetupFee : null,
		quotedMonthlyFee: typeof value.quotedMonthlyFee === "number" ? value.quotedMonthlyFee : null,
		nextFollowUp: readString(value.nextFollowUp) ?? null,
		internalNotes: readString(value.internalNotes) ?? "",
		source: readString(value.source) ?? "",
		createdAt: readString(value.createdAt) ?? "",
		updatedAt: readString(value.updatedAt) ?? "",
	};
}

function readCounts(value: unknown): Counts {
	const counts = { ...EMPTY_COUNTS };
	if (!isRecord(value)) return counts;
	for (const [stage] of STAGES) {
		const count = value[stage];
		if (typeof count === "number") counts[stage] = count;
	}
	return counts;
}

async function crmFetch(path: string, init?: RequestInit): Promise<CrmPayload> {
	const headers = new Headers(init?.headers);
	headers.set("accept", "application/json");
	headers.set("X-EmDash-Request", "1");
	if (init?.body) headers.set("content-type", "application/json");
	const response = await fetch(path, { ...init, headers });
	const parsed: unknown = await response.json().catch(() => ({}));
	const record = isRecord(parsed) ? parsed : {};
	const errors = isRecord(record.errors)
		? Object.fromEntries(
				Object.entries(record.errors).filter(
					(entry): entry is [string, string] => typeof entry[1] === "string",
				),
			)
		: undefined;
	const payload: CrmPayload = {
		ok: typeof record.ok === "boolean" ? record.ok : undefined,
		error: readString(record.error),
		errors,
		leads: Array.isArray(record.leads)
			? record.leads.flatMap((item) => {
					const lead = readLead(item);
					return lead ? [lead] : [];
				})
			: undefined,
		counts: record.counts === undefined ? undefined : readCounts(record.counts),
		lead: readLead(record.lead),
	};
	if (!response.ok || payload.ok === false) {
		const fieldError = payload.errors ? Object.values(payload.errors)[0] : undefined;
		throw new Error(fieldError ?? payload.error ?? "Request failed.");
	}
	return payload;
}

function useWideScreen() {
	const [wide, setWide] = React.useState(true);
	React.useEffect(() => {
		const query = window.matchMedia("(min-width: 1024px)");
		const update = () => setWide(query.matches);
		update();
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	}, []);
	return wide;
}

function Field({ label, value }: { label: string; value: string }) {
	return (
		<div className="min-w-0">
			<dt className="text-xs text-kumo-subtle">{label}</dt>
			<dd className="mt-1 break-words text-sm text-kumo-default">{value || "—"}</dd>
		</div>
	);
}

function LeadsPage() {
	const { i18n } = useLingui();
	const wide = useWideScreen();
	const text = React.useCallback((message: string) => i18n._(message), [i18n]);
	const [leads, setLeads] = React.useState<Lead[]>([]);
	const [counts, setCounts] = React.useState<Counts>(EMPTY_COUNTS);
	const [stage, setStage] = React.useState<Stage | "">("");
	const [search, setSearch] = React.useState("");
	const [query, setQuery] = React.useState("");
	const [loading, setLoading] = React.useState(true);
	const [error, setError] = React.useState("");
	const [selected, setSelected] = React.useState<Lead | null>(null);
	const [draft, setDraft] = React.useState<Draft | null>(null);
	const [saving, setSaving] = React.useState(false);
	const [addOpen, setAddOpen] = React.useState(false);
	const [deleteOpen, setDeleteOpen] = React.useState(false);
	const [addForm, setAddForm] = React.useState({
		name: "",
		email: "",
		businessName: "",
		businessType: "",
		monthlyVolume: "",
		services: "",
		notes: "",
	});

	const load = React.useCallback(
		async (nextStage: Stage | "", nextQuery: string, quiet = false) => {
			if (!quiet) setLoading(true);
			try {
				const params = new URLSearchParams();
				if (nextStage) params.set("stage", nextStage);
				if (nextQuery) params.set("q", nextQuery);
				const body = await crmFetch(`/api/crm/leads?${params}`);
				setLeads(body.leads ?? []);
				setCounts(body.counts ?? EMPTY_COUNTS);
				setError("");
			} catch (cause) {
				setError(cause instanceof Error ? cause.message : text("Couldn't load leads."));
			} finally {
				setLoading(false);
			}
		},
		[text],
	);

	React.useEffect(() => {
		const timer = setTimeout(() => setQuery(search.trim()), 250);
		return () => clearTimeout(timer);
	}, [search]);

	React.useEffect(() => {
		void load(stage, query);
	}, [load, stage, query]);

	function choose(lead: Lead) {
		setSelected(lead);
		setDraft(draftFrom(lead));
		setError("");
	}

	async function saveDraft() {
		if (!selected || !draft) return;
		setSaving(true);
		setError("");
		try {
			const body = await crmFetch(`/api/crm/leads/${selected.id}`, {
				method: "PATCH",
				body: JSON.stringify({
					stage: draft.stage,
					quotedSetupFee: feeValue(draft.quotedSetupFee),
					quotedMonthlyFee: feeValue(draft.quotedMonthlyFee),
					nextFollowUp: draft.nextFollowUp.trim() === "" ? null : draft.nextFollowUp,
					internalNotes: draft.internalNotes,
				}),
			});
			if (!body.lead) throw new Error(text("Couldn't save that change."));
			setSelected(body.lead);
			setDraft(draftFrom(body.lead));
			await load(stage, query, true);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : text("Couldn't save that change."));
		} finally {
			setSaving(false);
		}
	}

	async function archiveLead() {
		if (!draft || !selected) return;
		setSaving(true);
		setError("");
		try {
			const body = await crmFetch(`/api/crm/leads/${selected.id}`, {
				method: "PATCH",
				body: JSON.stringify({
					stage: "archived",
					quotedSetupFee: feeValue(draft.quotedSetupFee),
					quotedMonthlyFee: feeValue(draft.quotedMonthlyFee),
					nextFollowUp: draft.nextFollowUp.trim() === "" ? null : draft.nextFollowUp,
					internalNotes: draft.internalNotes,
				}),
			});
			if (!body.lead) throw new Error(text("Couldn't save that change."));
			setSelected(body.lead);
			setDraft(draftFrom(body.lead));
			await load(stage, query, true);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : text("Couldn't save that change."));
		} finally {
			setSaving(false);
		}
	}

	async function removeLead() {
		if (!selected) return;
		setSaving(true);
		setError("");
		try {
			await crmFetch(`/api/crm/leads/${selected.id}`, { method: "DELETE" });
			setSelected(null);
			setDraft(null);
			setDeleteOpen(false);
			await load(stage, query, true);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : text("Couldn't save that change."));
		} finally {
			setSaving(false);
		}
	}

	async function addLead(event: React.FormEvent) {
		event.preventDefault();
		setSaving(true);
		setError("");
		try {
			const body = await crmFetch("/api/crm/leads", {
				method: "POST",
				body: JSON.stringify({
					...addForm,
					source: "referral",
					stage: "new",
				}),
			});
			if (!body.lead) throw new Error(text("Couldn't save that change."));
			setAddOpen(false);
			setAddForm({
				name: "",
				email: "",
				businessName: "",
				businessType: "",
				monthlyVolume: "",
				services: "",
				notes: "",
			});
			setSelected(body.lead);
			setDraft(draftFrom(body.lead));
			await load(stage, query, true);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : text("Couldn't save that change."));
		} finally {
			setSaving(false);
		}
	}

	async function exportCsv() {
		const params = new URLSearchParams();
		if (stage) params.set("stage", stage);
		if (query) params.set("q", query);
		const response = await fetch(`/api/crm/export?${params}`, {
			headers: { "X-EmDash-Request": "1" },
		});
		if (!response.ok) {
			setError(text("Couldn't export leads."));
			return;
		}
		const blob = await response.blob();
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = "leads.csv";
		link.click();
		URL.revokeObjectURL(url);
	}

	const stageItems: Record<string, string> = {};
	for (const [value, label] of STAGES) stageItems[value] = text(label);

	return (
		<div className="mx-auto grid w-full max-w-6xl gap-6">
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div className="min-w-0">
					<p className="text-sm text-kumo-subtle">{text("Pipeline")}</p>
					<h1 className="text-2xl font-semibold text-kumo-default">{text("Leads & Clients")}</h1>
					<p className="mt-1 max-w-xl text-sm text-pretty text-kumo-subtle">
						{text(
							"Quote requests land here as new leads. Update the stage, the quote, and the next follow-up as you work the account.",
						)}
					</p>
				</div>
				<div className="flex flex-wrap gap-2">
					<Button
						type="button"
						variant="secondary"
						icon={<DownloadSimple aria-hidden="true" />}
						onClick={() => void exportCsv()}
					>
						{text("Export CSV")}
					</Button>
					<Button
						type="button"
						variant="primary"
						icon={<Plus aria-hidden="true" />}
						onClick={() => setAddOpen(true)}
					>
						{text("Add lead")}
					</Button>
				</div>
			</div>

			<div
				className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
				role="group"
				aria-label={text("Pipeline")}
			>
				{STAGES.map(([value, label]) => {
					const pressed = stage === value;
					return (
						<button
							key={value}
							type="button"
							aria-pressed={pressed}
							onClick={() => setStage(pressed ? "" : value)}
							className={`rounded-xl border px-3 py-3 text-start ${pressed ? "border-kumo-brand bg-kumo-base" : "border-kumo-line bg-kumo-base"}`}
						>
							<span className="block text-sm text-kumo-subtle">{text(label)}</span>
							<span className="mt-1 block text-2xl font-semibold tabular-nums text-kumo-default">
								{counts[value]}
							</span>
						</button>
					);
				})}
			</div>

			<div className="flex flex-wrap items-end gap-3">
				<div className="min-w-0 flex-1 basis-64">
					<Input
						label={text("Search")}
						placeholder={text("Name, email, or business")}
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
				</div>
				<p className="pb-2 text-sm text-kumo-subtle">
					{loading ? text("Loading leads…") : <span className="tabular-nums">{leads.length}</span>}{" "}
					{loading ? null : text("shown")}
				</p>
			</div>

			{error ? (
				<p
					role="alert"
					className="rounded-lg border border-kumo-line bg-kumo-base px-3 py-2 text-sm text-kumo-danger"
				>
					{error}
				</p>
			) : null}

			<div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
				{(wide || !selected) && (
					<section aria-label={text("Leads")}>
						{!loading && leads.length === 0 ? (
							<p className="rounded-xl border border-kumo-line bg-kumo-base px-4 py-8 text-sm text-kumo-subtle">
								{query || stage
									? text("No leads match this search.")
									: text(
											"No leads yet. Quote requests land here, and you can add a referral yourself.",
										)}
							</p>
						) : (
							<ul className="divide-y divide-kumo-line overflow-hidden rounded-xl border border-kumo-line bg-kumo-base">
								{leads.map((lead) => {
									const active = selected?.id === lead.id;
									return (
										<li key={lead.id}>
											<button
												type="button"
												onClick={() => choose(lead)}
												className={`flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-start ${active ? "bg-kumo-control" : ""}`}
												aria-current={active ? "true" : undefined}
											>
												<span className="min-w-0">
													<span className="block truncate font-medium text-kumo-default">
														{lead.name}
													</span>
													<span className="block truncate text-sm text-kumo-subtle">
														{lead.businessName} · {lead.email}
													</span>
												</span>
												<span className="flex flex-col items-end gap-1">
													<Badge variant="secondary">{text(stageLabel(lead.stage))}</Badge>
													{lead.nextFollowUp ? (
														<span className="text-xs text-kumo-subtle">{lead.nextFollowUp}</span>
													) : null}
												</span>
											</button>
										</li>
									);
								})}
							</ul>
						)}
					</section>
				)}

				{(wide || selected) && (
					<section aria-label={text("Lead")}>
						{selected && draft ? (
							<div className="grid gap-4 rounded-xl border border-kumo-line bg-kumo-base p-4">
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div className="min-w-0">
										{wide ? null : (
											<Button
												type="button"
												variant="ghost"
												className="mb-2"
												onClick={() => setSelected(null)}
											>
												{text("Back to leads")}
											</Button>
										)}
										<h2 className="text-lg font-semibold text-kumo-default">{selected.name}</h2>
										<p className="text-sm text-kumo-subtle">{selected.businessName}</p>
									</div>
									<Badge variant="secondary">{text(stageLabel(selected.stage))}</Badge>
								</div>

								<dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
									<Field label={text("Email")} value={selected.email} />
									<Field label={text("Business type")} value={selected.businessType} />
									<Field
										label={text("Monthly transaction volume")}
										value={selected.monthlyTransactionVolume}
									/>
									<Field label={text("Accounts to reconcile")} value={selected.accountCount} />
									<Field label={text("Software")} value={selected.software} />
									<Field
										label={text("Collects sales tax")}
										value={text(answerLabel(selected.salesTax))}
									/>
									<Field
										label={text("Needs a seller's permit")}
										value={text(answerLabel(selected.sellersPermit))}
									/>
									<Field label={text("Source")} value={selected.source} />
									<Field
										label={text("Requested services")}
										value={selected.requestedServices.join(", ")}
									/>
									<Field label={text("Received")} value={formatWhen(selected.createdAt)} />
								</dl>
								<Field label={text("Project notes")} value={selected.projectNotes} />

								<form
									className="grid gap-4 border-t border-kumo-line pt-4"
									onSubmit={(event) => {
										event.preventDefault();
										void saveDraft();
									}}
								>
									<Select
										label={text("Stage")}
										value={draft.stage}
										items={stageItems}
										onValueChange={(value) => {
											const next = STAGES.find(([item]) => item === value)?.[0];
											if (!next) return;
											setDraft({ ...draft, stage: next });
										}}
									/>
									<div className="grid gap-3 sm:grid-cols-2">
										<Input
											label={text("Quoted setup fee")}
											type="number"
											min="0"
											step="0.01"
											inputMode="decimal"
											value={draft.quotedSetupFee}
											onChange={(event) =>
												setDraft({ ...draft, quotedSetupFee: event.target.value })
											}
										/>
										<Input
											label={text("Quoted monthly fee")}
											type="number"
											min="0"
											step="0.01"
											inputMode="decimal"
											value={draft.quotedMonthlyFee}
											onChange={(event) =>
												setDraft({ ...draft, quotedMonthlyFee: event.target.value })
											}
										/>
									</div>
									<Input
										label={text("Next follow-up")}
										type="date"
										value={draft.nextFollowUp}
										onChange={(event) => setDraft({ ...draft, nextFollowUp: event.target.value })}
									/>
									<InputArea
										label={text("Internal notes")}
										rows={4}
										value={draft.internalNotes}
										onChange={(event) => setDraft({ ...draft, internalNotes: event.target.value })}
									/>
									<div className="flex flex-wrap gap-2">
										<Button type="submit" variant="primary" disabled={saving}>
											{saving ? text("Saving…") : text("Save")}
										</Button>
										<Button
											type="button"
											variant="secondary"
											disabled={saving || draft.stage === "archived"}
											onClick={() => void archiveLead()}
										>
											{text("Archive")}
										</Button>
										<Button
											type="button"
											variant="destructive"
											disabled={saving}
											icon={<Trash aria-hidden="true" />}
											onClick={() => setDeleteOpen(true)}
										>
											{text("Delete")}
										</Button>
									</div>
								</form>
							</div>
						) : (
							<p className="rounded-xl border border-dashed border-kumo-line px-4 py-8 text-sm text-kumo-subtle">
								{text("Select a lead to read the questionnaire and update the quote.")}
							</p>
						)}
					</section>
				)}
			</div>

			<LayerDialog.Root open={addOpen} onOpenChange={setAddOpen}>
				<LayerDialog.Content>
					<LayerDialog.Title>{text("Add a lead")}</LayerDialog.Title>
					<LayerDialog.Description>
						{text("Use this for a referral or anyone who did not submit the quote form.")}
					</LayerDialog.Description>
					<LayerDialog.Body>
						<form
							id="crm-add-lead"
							className="grid gap-4"
							onSubmit={(event) => void addLead(event)}
						>
							{error ? (
								<p role="alert" className="text-sm text-kumo-danger">
									{error}
								</p>
							) : null}
							<Input
								label={text("Name")}
								value={addForm.name}
								required
								onChange={(event) => setAddForm({ ...addForm, name: event.target.value })}
							/>
							<Input
								label={text("Email")}
								type="email"
								value={addForm.email}
								required
								onChange={(event) => setAddForm({ ...addForm, email: event.target.value })}
							/>
							<Input
								label={text("Business name")}
								value={addForm.businessName}
								required
								onChange={(event) => setAddForm({ ...addForm, businessName: event.target.value })}
							/>
							<InputArea
								label={text("Business type")}
								rows={3}
								value={addForm.businessType}
								onChange={(event) => setAddForm({ ...addForm, businessType: event.target.value })}
							/>
							<Input
								label={text("Monthly transaction volume")}
								value={addForm.monthlyVolume}
								onChange={(event) => setAddForm({ ...addForm, monthlyVolume: event.target.value })}
							/>
							<Input
								label={text("Requested services")}
								placeholder={text("Comma-separated")}
								value={addForm.services}
								onChange={(event) => setAddForm({ ...addForm, services: event.target.value })}
							/>
							<InputArea
								label={text("Project notes")}
								rows={3}
								value={addForm.notes}
								onChange={(event) => setAddForm({ ...addForm, notes: event.target.value })}
							/>
						</form>
					</LayerDialog.Body>
					<LayerDialog.Actions dismissLabel={text("Cancel")}>
						<LayerDialog.Action type="submit" form="crm-add-lead" disabled={saving}>
							{saving ? text("Saving…") : text("Add lead")}
						</LayerDialog.Action>
					</LayerDialog.Actions>
				</LayerDialog.Content>
			</LayerDialog.Root>

			<LayerDialog.Root open={deleteOpen} onOpenChange={setDeleteOpen}>
				<LayerDialog.Content>
					<LayerDialog.Title>{text("Delete this lead?")}</LayerDialog.Title>
					<LayerDialog.Description>
						{text(
							"This removes the questionnaire and the quote from the pipeline. Archive keeps the record.",
						)}
					</LayerDialog.Description>
					<LayerDialog.Body>
						<p className="text-sm text-kumo-subtle">
							{selected ? selected.name : text("This lead")}
						</p>
					</LayerDialog.Body>
					<LayerDialog.Actions dismissLabel={text("Cancel")}>
						<LayerDialog.Action disabled={saving} onClick={() => void removeLead()}>
							{saving ? text("Deleting…") : text("Delete lead")}
						</LayerDialog.Action>
					</LayerDialog.Actions>
				</LayerDialog.Content>
			</LayerDialog.Root>
		</div>
	);
}

export const pages: PluginAdminExports["pages"] = {
	"/": LeadsPage,
};
