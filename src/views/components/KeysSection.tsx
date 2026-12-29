import { IconKey, IconPlus, IconTrash } from './Icons';

export interface ApiKeyRow {
	id: number;
	name: string;
	createdAt: number;
	lastUsedAt: number | null;
}

interface KeysSectionProps {
	keys: ApiKeyRow[];
}

function formatDate(ts: number | null): string {
	if (!ts) return '—';
	return new Date(ts).toISOString().slice(0, 10);
}

export function KeysSection({ keys }: KeysSectionProps) {
	return (
		<div id="keys-panel" hx-get="/ui/keys" hx-trigger="refreshKeys from:body" hx-swap="outerHTML">
			<div class="card mb-3">
				<div class="card-header d-flex justify-content-between align-items-center">
					<div>
						<h3 class="card-title">API Keys</h3>
						<p class="card-subtitle">
							Keys authenticate Unbound RPZ (<code>/rpz/*</code>) and AdGuard Home (
							<code>/filter/*</code>) via <code>?token=&lt;key&gt;</code>.
						</p>
					</div>
					<button
						type="button"
						hx-get="/ui/modals/key"
						hx-target="#modal-dialog-target"
						hx-swap="outerHTML"
						data-bs-toggle="modal"
						data-bs-target="#modal-shell"
						class="btn btn-primary btn-sm"
					>
						<IconPlus size={16} />
						New Key
					</button>
				</div>

				{keys.length === 0 ? (
					<div class="empty">
						<div class="empty-icon">
							<IconKey size={32} />
						</div>
						<p class="empty-title">No API keys yet</p>
						<p class="empty-subtitle text-secondary">
							Generate a key to authenticate Unbound RPZ or AdGuard Home URL fetches via{' '}
							<code>?token=&lt;key&gt;</code>.
						</p>
						<div class="empty-action">
							<button
								type="button"
								hx-get="/ui/modals/key"
								hx-target="#modal-dialog-target"
								hx-swap="outerHTML"
								data-bs-toggle="modal"
								data-bs-target="#modal-shell"
								class="btn btn-primary"
							>
								<IconKey size={16} />
								Generate a key
							</button>
						</div>
					</div>
				) : (
					<div class="table-responsive">
						<table class="table table-vcenter card-table">
							<thead>
								<tr>
									<th>Name</th>
									<th>Created</th>
									<th>Last used</th>
									<th class="w-1"></th>
								</tr>
							</thead>
							<tbody>
								{keys.map((k) => (
									<tr key={k.id}>
										<td class="fw-medium">{k.name}</td>
										<td class="text-secondary">{formatDate(k.createdAt)}</td>
										<td class="text-secondary">{formatDate(k.lastUsedAt)}</td>
										<td class="text-end">
											<button
												type="button"
												aria-label={`Revoke key ${k.name}`}
												title={`Revoke key ${k.name}`}
												hx-delete={`/ui/keys/${k.id}`}
												hx-confirm="Revoke this key? Any Unbound or AdGuard Home instance using it will lose access."
												hx-swap="none"
												class="btn btn-icon btn-ghost-danger btn-sm"
											>
												<IconTrash size={15} />
											</button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
			</div>

			<div class="alert alert-info mb-0" role="alert">
				<h4 class="alert-title">Unbound RPZ &amp; AdGuard Home usage</h4>
				<div class="text-secondary">
					Append <code>?token=&lt;key&gt;</code> to any <code>/rpz/...zone</code> or{' '}
					<code>/filter/...txt</code> URL (e.g.{' '}
					<code>https://horizon.lochnair.net/rpz/site/home.zone?token=hrz_...</code>). Responses set{' '}
					<code>Cache-Control: no-store</code> and increment the SOA serial automatically on every
					change so Unbound reloads promptly.
				</div>
			</div>
		</div>
	);
}
