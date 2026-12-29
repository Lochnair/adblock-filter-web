import type { DNSRecord } from '../../domain/adblock';
import { typeBadgeClass } from '../../domain/badge-utils';
import { DNS_RR_TYPES } from '../../domain/record-types';
import {
	IconGlobe,
	IconList,
	IconPencil,
	IconPlus,
	IconSortAZ,
	IconTrash,
	IconUpload,
	IconX
} from './Icons';

export interface RecordSetRow {
	id: number;
	slug: string;
	position: number;
	updatedAt: number;
}

interface SetsSectionProps {
	sets: RecordSetRow[];
	selectedSet: string;
	records: DNSRecord[];
	sortMode: 'manual' | 'alpha';
}

const dnsRRSet = new Set<string>(DNS_RR_TYPES);

function groupByHostname(records: DNSRecord[]): [string, DNSRecord[]][] {
	const groups = new Map<string, DNSRecord[]>();
	for (const r of records) {
		const arr = groups.get(r.name);
		if (arr) arr.push(r);
		else groups.set(r.name, [r]);
	}
	return [...groups.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

function autoBlockedTypes(recs: DNSRecord[]): string[] {
	const rrRecs = recs.filter((r) => dnsRRSet.has(r.type));
	if (rrRecs.length === 0) return [];
	const covered = new Set<string>([
		...rrRecs.map((r) => r.type),
		...recs
			.filter((r) => (r.type === 'NXDOMAIN' || r.type === 'REFUSED') && r.value)
			.map((r) => r.value),
		'SOA'
	]);
	return DNS_RR_TYPES.filter((t) => !covered.has(t));
}

export function SetsSection({ sets, selectedSet, records, sortMode }: SetsSectionProps) {
	const displayedSets =
		sortMode === 'alpha' ? [...sets].sort((a, b) => a.slug.localeCompare(b.slug)) : sets;
	const groups = groupByHostname(records);
	const nextSort = sortMode === 'alpha' ? 'manual' : 'alpha';
	const encodedSet = encodeURIComponent(selectedSet);

	return (
		<div
			id="sets-panel"
			data-selected-set={selectedSet}
			data-sort-mode={sortMode}
			hx-get={`/ui/sets?set=${encodedSet}&sort=${sortMode}`}
			hx-trigger="refreshSets from:body"
			hx-swap="outerHTML"
		>
			{sets.length === 0 ? (
				<div class="card">
					<div class="empty">
						<div class="empty-icon">
							<IconList size={32} />
						</div>
						<p class="empty-title">No record sets yet</p>
						<p class="empty-subtitle text-secondary">
							Create a record set to start managing DNS records.
						</p>
						<div class="empty-action">
							<button
								type="button"
								class="btn btn-primary"
								hx-get="/ui/modals/set"
								hx-target="#modal-dialog-target"
								hx-swap="outerHTML"
								data-bs-toggle="modal"
								data-bs-target="#modal-shell"
							>
								<IconPlus size={16} />
								Create your first record set
							</button>
						</div>
					</div>
				</div>
			) : (
				<div>
					<div class="mb-3 d-flex flex-wrap align-items-center gap-2">
						<div
							id="set-tabs"
							class="d-flex flex-wrap align-items-center gap-1"
							data-dnd-sets={sortMode === 'manual' ? 'true' : 'false'}
						>
							{displayedSets.map((s) => {
								const active = s.slug === selectedSet;
								return (
									<div
										key={s.id}
										draggable={sortMode === 'manual'}
										data-set-slug={s.slug}
										class={`btn-group btn-group-sm ${sortMode === 'manual' ? 'cursor-grab' : ''}`}
									>
										<button
											type="button"
											class={`btn ${active ? 'btn-primary' : 'btn-outline-secondary'}`}
											hx-get={`/ui/sets?set=${encodeURIComponent(s.slug)}&sort=${sortMode}`}
											hx-target="#sets-panel"
											hx-swap="outerHTML"
										>
											{s.slug}
										</button>
										<button
											type="button"
											aria-label={`Delete record set ${s.slug}`}
											title={`Delete record set ${s.slug}`}
											hx-delete={`/ui/sets/${encodeURIComponent(s.slug)}`}
											hx-confirm={`Delete record set "${s.slug}" and all its records?`}
											hx-swap="none"
											class={`btn btn-icon ${active ? 'btn-primary' : 'btn-outline-secondary'}`}
										>
											<IconX size={14} />
										</button>
									</div>
								);
							})}
						</div>

						<button
							type="button"
							aria-label={sortMode === 'alpha' ? 'Switch to manual order' : 'Sort A→Z'}
							title={sortMode === 'alpha' ? 'Switch to manual order' : 'Sort A→Z'}
							hx-get={`/ui/sets?set=${encodedSet}&sort=${nextSort}`}
							hx-target="#sets-panel"
							hx-swap="outerHTML"
							class={`btn btn-sm btn-icon ${sortMode === 'alpha' ? 'btn-primary' : 'btn-ghost-secondary'}`}
						>
							<IconSortAZ size={16} />
						</button>

						<button
							type="button"
							aria-label="Create new record set"
							title="Create new record set"
							hx-get="/ui/modals/set"
							hx-target="#modal-dialog-target"
							hx-swap="outerHTML"
							data-bs-toggle="modal"
							data-bs-target="#modal-shell"
							class="btn btn-sm btn-icon btn-outline-secondary"
						>
							<IconPlus size={16} />
						</button>
					</div>

					<div class="card">
						<div class="card-header d-flex justify-content-between align-items-center">
							<div>
								<h3 class="card-title font-monospace">{selectedSet}</h3>
								<p class="card-subtitle">
									{records.length} {records.length === 1 ? 'record' : 'records'}
								</p>
							</div>
							<div class="btn-list">
								<button
									type="button"
									id="bulk-delete-hosts-btn"
									hx-post={`/ui/sets/${encodedSet}/delete-hosts`}
									hx-include="#sets-panel input[name=host]:checked"
									hx-confirm="Delete ALL records for the selected hostnames?"
									hx-swap="none"
									class="btn btn-outline-danger btn-sm d-none"
								>
									<IconTrash size={16} />
									Delete selected (<span id="bulk-delete-count">0</span>)
								</button>
								<button
									type="button"
									hx-get={`/ui/modals/import?set=${encodedSet}`}
									hx-target="#modal-dialog-target"
									hx-swap="outerHTML"
									data-bs-toggle="modal"
									data-bs-target="#modal-shell"
									class="btn btn-outline-secondary btn-sm"
								>
									<IconUpload size={16} />
									Import
								</button>
								<button
									type="button"
									hx-get={`/ui/modals/record?set=${encodedSet}`}
									hx-target="#modal-dialog-target"
									hx-swap="outerHTML"
									data-bs-toggle="modal"
									data-bs-target="#modal-shell"
									class="btn btn-primary btn-sm"
								>
									<IconPlus size={16} />
									Add Record
								</button>
							</div>
						</div>

						<div class="table-responsive">
							<table class="table table-vcenter card-table">
								<thead>
									<tr>
										<th class="w-1">Type</th>
										<th>Value</th>
										<th class="w-1"></th>
									</tr>
								</thead>
								<tbody>
									{groups.length === 0 ? (
										<tr>
											<td colspan={3} class="text-secondary py-4 text-center">
												No records in this set yet.
											</td>
										</tr>
									) : (
										groups.map(([hostname, recs]) => {
											const blocked = autoBlockedTypes(recs);
											return (
												<>
													<tr class="table-active">
														<td colspan={2} class="py-2">
															<label class="d-inline-flex align-items-center gap-2 mb-0">
																<input
																	type="checkbox"
																	name="host"
																	value={hostname}
																	class="form-check-input m-0"
																/>
																<span class="font-monospace fw-semibold">{hostname}</span>
															</label>
														</td>
														<td class="py-2 text-end text-nowrap">
															<div class="btn-list flex-nowrap justify-content-end">
																<button
																	type="button"
																	aria-label={`Add record for ${hostname}`}
																	title={`Add record for ${hostname}`}
																	hx-get={`/ui/modals/record?set=${encodedSet}&name=${encodeURIComponent(hostname)}`}
																	hx-target="#modal-dialog-target"
																	hx-swap="outerHTML"
																	data-bs-toggle="modal"
																	data-bs-target="#modal-shell"
																	class="btn btn-icon btn-ghost-secondary btn-sm"
																>
																	<IconPlus size={15} />
																</button>
																<button
																	type="button"
																	aria-label={`Delete all records for ${hostname}`}
																	title={`Delete all records for ${hostname}`}
																	hx-post={`/ui/sets/${encodedSet}/delete-hosts`}
																	hx-vals={JSON.stringify({ host: hostname })}
																	hx-confirm={`Delete all ${recs.length} record(s) for ${hostname}?`}
																	hx-swap="none"
																	class="btn btn-icon btn-ghost-danger btn-sm"
																>
																	<IconTrash size={15} />
																</button>
															</div>
														</td>
													</tr>
													{recs.map((r) => (
														<tr key={r.id}>
															<td>
																<span class={`badge font-monospace ${typeBadgeClass(r.type)}`}>
																	{r.type}
																</span>
															</td>
															<td class="text-truncate" style="max-width: 28rem;">
																{r.type === 'NXDOMAIN' || r.type === 'REFUSED' ? (
																	r.value ? (
																		<span class="text-secondary font-monospace small">
																			{r.value} only
																		</span>
																	) : (
																		<span class="text-danger small">all queries</span>
																	)
																) : !r.value ? (
																	<span class="text-secondary fst-italic small">no record</span>
																) : (
																	<span class="font-monospace">{r.value}</span>
																)}
															</td>
															<td class="text-end">
																<div class="btn-list flex-nowrap justify-content-end">
																	<button
																		type="button"
																		aria-label="Edit record"
																		title="Edit record"
																		hx-get={`/ui/modals/record?set=${encodedSet}&id=${r.id}`}
																		hx-target="#modal-dialog-target"
																		hx-swap="outerHTML"
																		data-bs-toggle="modal"
																		data-bs-target="#modal-shell"
																		class="btn btn-icon btn-ghost-secondary btn-sm"
																	>
																		<IconPencil size={15} />
																	</button>
																	<button
																		type="button"
																		aria-label="Delete record"
																		title="Delete record"
																		hx-delete={`/ui/records/${r.id}`}
																		hx-confirm="Delete this record?"
																		hx-swap="none"
																		class="btn btn-icon btn-ghost-danger btn-sm"
																	>
																		<IconTrash size={15} />
																	</button>
																</div>
															</td>
														</tr>
													))}
													{blocked.length > 0 && (
														<tr>
															<td colspan={3} class="py-1 text-secondary small">
																AGH also blocks: {blocked.join(' · ')}
															</td>
														</tr>
													)}
												</>
											);
										})
									)}
								</tbody>
							</table>
						</div>

						<div class="card-footer d-flex flex-wrap gap-3 small">
							<a
								href={`/rpz/${encodedSet}.zone`}
								target="_blank"
								class="d-inline-flex align-items-center gap-1 fw-medium"
							>
								<IconGlobe size={14} />
								Unbound RPZ: <code class="ms-1">/rpz/{selectedSet}.zone</code>
							</a>
							<a
								href={`/filter/${encodedSet}.txt`}
								target="_blank"
								class="text-secondary d-inline-flex align-items-center gap-1"
							>
								<IconGlobe size={14} />
								AdGuard filter: <code class="ms-1">/filter/{selectedSet}.txt</code>
							</a>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
