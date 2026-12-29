import { IconGlobe, IconGripVertical, IconPencil, IconPlus, IconSortAZ, IconTrash } from './Icons';

export interface SiteRow {
	id: number;
	slug: string;
	description: string;
	position: number;
	updatedAt: number;
	sets: string[];
}

interface SitesSectionProps {
	sites: SiteRow[];
	sortMode: 'manual' | 'alpha';
}

export function SitesSection({ sites, sortMode }: SitesSectionProps) {
	const displayedSites =
		sortMode === 'alpha' ? [...sites].sort((a, b) => a.slug.localeCompare(b.slug)) : sites;
	const nextSort = sortMode === 'alpha' ? 'manual' : 'alpha';

	return (
		<div
			id="sites-panel"
			data-sort-mode={sortMode}
			hx-get={`/ui/sites?sort=${sortMode}`}
			hx-trigger="refreshSites from:body"
			hx-swap="outerHTML"
		>
			<div class="card">
				<div class="card-header d-flex justify-content-between align-items-center">
					<div>
						<h3 class="card-title">Sites</h3>
						<p class="card-subtitle">
							Each site merges its assigned record sets into one Unbound RPZ zone URL (and legacy
							AdGuard filter URL).
						</p>
					</div>
					<div class="btn-list">
						<button
							type="button"
							aria-label={sortMode === 'alpha' ? 'Switch to manual order' : 'Sort A→Z'}
							title={sortMode === 'alpha' ? 'Switch to manual order' : 'Sort A→Z'}
							hx-get={`/ui/sites?sort=${nextSort}`}
							hx-target="#sites-panel"
							hx-swap="outerHTML"
							class={`btn btn-sm btn-icon ${sortMode === 'alpha' ? 'btn-primary' : 'btn-outline-secondary'}`}
						>
							<IconSortAZ size={16} />
						</button>
						<button
							type="button"
							hx-get="/ui/modals/site"
							hx-target="#modal-dialog-target"
							hx-swap="outerHTML"
							data-bs-toggle="modal"
							data-bs-target="#modal-shell"
							class="btn btn-primary btn-sm"
						>
							<IconPlus size={16} />
							New Site
						</button>
					</div>
				</div>

				{sites.length === 0 ? (
					<div class="empty">
						<div class="empty-icon">
							<IconGlobe size={32} />
						</div>
						<p class="empty-title">No sites yet</p>
						<p class="empty-subtitle text-secondary">
							Sites merge assigned record sets into one RPZ zone URL.
						</p>
						<div class="empty-action">
							<button
								type="button"
								hx-get="/ui/modals/site"
								hx-target="#modal-dialog-target"
								hx-swap="outerHTML"
								data-bs-toggle="modal"
								data-bs-target="#modal-shell"
								class="btn btn-primary"
							>
								<IconPlus size={16} />
								Create your first site
							</button>
						</div>
					</div>
				) : (
					<div class="table-responsive">
						<table class="table table-vcenter card-table">
							<thead>
								<tr>
									{sortMode === 'manual' && <th class="w-1"></th>}
									<th>Site</th>
									<th>Description</th>
									<th>Assigned Sets</th>
									<th>URLs</th>
									<th class="w-1"></th>
								</tr>
							</thead>
							<tbody id="sites-tbody" data-dnd-sites={sortMode === 'manual' ? 'true' : 'false'}>
								{displayedSites.map((site) => (
									<tr key={site.id} draggable={sortMode === 'manual'} data-site-slug={site.slug}>
										{sortMode === 'manual' && (
											<td class="text-secondary" style="cursor: grab;">
												<IconGripVertical size={16} />
											</td>
										)}
										<td class="font-monospace fw-medium">{site.slug}</td>
										<td class="text-secondary">{site.description || '—'}</td>
										<td>
											{site.sets.length === 0 ? (
												<span class="text-secondary small">none</span>
											) : (
												<div class="d-flex flex-wrap gap-1">
													{site.sets.map((s) => (
														<span key={s} class="badge bg-secondary-lt font-monospace">
															{s}
														</span>
													))}
												</div>
											)}
										</td>
										<td>
											<div class="d-flex flex-column gap-1 font-monospace small">
												<a
													href={`/rpz/site/${encodeURIComponent(site.slug)}.zone`}
													target="_blank"
													class="d-inline-flex align-items-center gap-1 fw-medium"
												>
													<IconGlobe size={13} />
													/rpz/site/{site.slug}.zone
												</a>
												<a
													href={`/filter/site/${encodeURIComponent(site.slug)}.txt`}
													target="_blank"
													class="text-secondary d-inline-flex align-items-center gap-1"
												>
													<IconGlobe size={13} />
													/filter/site/{site.slug}.txt
												</a>
											</div>
										</td>
										<td class="text-end">
											<div class="btn-list flex-nowrap justify-content-end">
												<button
													type="button"
													aria-label={`Edit site ${site.slug}`}
													title={`Edit site ${site.slug}`}
													hx-get={`/ui/modals/site/${encodeURIComponent(site.slug)}`}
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
													aria-label={`Delete site ${site.slug}`}
													title={`Delete site ${site.slug}`}
													hx-delete={`/ui/sites/${encodeURIComponent(site.slug)}`}
													hx-confirm={`Delete site "${site.slug}" and its set assignments?`}
													hx-swap="none"
													class="btn btn-icon btn-ghost-danger btn-sm"
												>
													<IconTrash size={15} />
												</button>
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
			</div>
		</div>
	);
}
