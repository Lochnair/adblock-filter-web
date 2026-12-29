import { DNS_RR_TYPES, RECORD_TYPES, type RecordType } from '../../domain/record-types';
import { IconCopy } from './Icons';

const RR_TYPES_SET = new Set<string>(DNS_RR_TYPES);

const VALUE_META: Partial<Record<RecordType, { placeholder: string; hint: string }>> = {
	A: { placeholder: '192.0.2.1', hint: 'IPv4 address' },
	AAAA: { placeholder: '2001:db8::1', hint: 'IPv6 address' },
	CNAME: { placeholder: 'target.example.com', hint: 'Target hostname' },
	PTR: { placeholder: 'host.example.com', hint: 'Pointer target hostname' },
	TXT: { placeholder: 'v=spf1 include:example.com ~all', hint: 'Arbitrary text content' }
};

export interface RecordModalProps {
	id?: number;
	set: string;
	name: string;
	type: RecordType;
	value: string;
	nodata: boolean;
	error?: string;
}

export function RecordModalFragment({
	id,
	set,
	name,
	type,
	value,
	nodata,
	error
}: RecordModalProps) {
	const isRR = RR_TYPES_SET.has(type);
	const hideValues = isRR && nodata;
	const parts = value.trim() ? value.trim().split(/\s+/) : [];
	const rem = parts.slice(2);

	const mxPriority = type === 'MX' ? (parts[0] ?? '') : '';
	const mxExchange = type === 'MX' ? (parts[1] ?? '') : '';
	const srvPriority = type === 'SRV' ? (parts[0] ?? '') : '';
	const srvWeight = type === 'SRV' ? (parts[1] ?? '') : '';
	const srvPort = type === 'SRV' ? (parts[2] ?? '') : '';
	const srvTarget = type === 'SRV' ? (parts[3] ?? '') : '';
	const httpsPriority = type === 'HTTPS' || type === 'SVCB' ? (parts[0] ?? '') : '';
	const httpsTarget = type === 'HTTPS' || type === 'SVCB' ? (parts[1] ?? '') : '';
	const httpsAlpn =
		type === 'HTTPS' || type === 'SVCB'
			? (rem.find((p) => p.startsWith('alpn='))?.slice(5) ?? '').replace(/^"|"$/g, '')
			: '';
	const httpsPort =
		type === 'HTTPS' || type === 'SVCB'
			? (rem.find((p) => p.startsWith('port='))?.slice(5) ?? '')
			: '';
	const httpsIpv4 =
		type === 'HTTPS' || type === 'SVCB'
			? (rem.find((p) => p.startsWith('ipv4hint='))?.slice(9) ?? '')
			: '';
	const httpsIpv6 =
		type === 'HTTPS' || type === 'SVCB'
			? (rem.find((p) => p.startsWith('ipv6hint='))?.slice(9) ?? '')
			: '';
	const scope = type === 'NXDOMAIN' || type === 'REFUSED' ? value : '';
	const simpleValue =
		!['MX', 'SRV', 'HTTPS', 'SVCB', 'NXDOMAIN', 'REFUSED'].includes(type) && !nodata ? value : '';
	const meta = VALUE_META[type];

	const isSimple =
		!hideValues && !['MX', 'SRV', 'HTTPS', 'SVCB', 'NXDOMAIN', 'REFUSED'].includes(type);
	const isMx = !hideValues && type === 'MX';
	const isSrv = !hideValues && type === 'SRV';
	const isHttps = !hideValues && (type === 'HTTPS' || type === 'SVCB');
	const isScope = type === 'NXDOMAIN' || type === 'REFUSED';

	const formAttrs = id ? { 'hx-put': '/ui/modals/record' } : { 'hx-post': '/ui/modals/record' };

	return (
		<div
			id="modal-dialog-target"
			class="modal-dialog modal-dialog-centered modal-md"
			role="document"
		>
			<div class="modal-content">
				<div class="modal-header">
					<h5 class="modal-title">{id ? 'Edit Record' : 'Add Record'}</h5>
					<button
						type="button"
						class="btn-close"
						data-bs-dismiss="modal"
						aria-label="Close"
					></button>
				</div>
				<form id="record-form" {...formAttrs} hx-target="#modal-dialog-target" hx-swap="outerHTML">
					<div class="modal-body">
						{id && <input type="hidden" name="id" value={String(id)} />}
						<input type="hidden" name="set" value={set} />

						<div class="mb-3">
							<label for="rec-name" class="form-label">
								Hostname
							</label>
							<input
								id="rec-name"
								name="name"
								type="text"
								required
								value={name}
								placeholder="hostname.example.com"
								class="form-control"
							/>
						</div>

						<div class="mb-3">
							<label for="rec-type" class="form-label">
								Type
							</label>
							<select id="rec-type" name="type" class="form-select">
								{RECORD_TYPES.map((rt) => (
									<option key={rt} value={rt} selected={rt === type}>
										{rt}
									</option>
								))}
							</select>
						</div>

						<div id="rec-nodata-wrap" class={`mb-3 ${isRR ? '' : 'd-none'}`}>
							<label class="form-check">
								<input
									id="rec-nodata"
									name="nodata"
									type="checkbox"
									value="1"
									checked={nodata}
									class="form-check-input"
								/>
								<span class="form-check-label">
									No record for this type <span class="text-secondary">(return NODATA)</span>
								</span>
							</label>
						</div>

						<div id="rec-fields-simple" class={`mb-3 ${isSimple ? '' : 'd-none'}`}>
							<label for="rec-value" class="form-label">
								Value
							</label>
							<input
								id="rec-value"
								name="value"
								type="text"
								value={simpleValue}
								placeholder={meta?.placeholder ?? ''}
								class="form-control"
							/>
							<div id="rec-value-hint" class="form-hint">
								{meta?.hint ?? ''}
							</div>
						</div>

						<div id="rec-fields-mx" class={`row g-2 mb-3 ${isMx ? '' : 'd-none'}`}>
							<div class="col-4">
								<label for="mx-priority" class="form-label">
									Priority
								</label>
								<input
									id="mx-priority"
									name="mx_priority"
									type="text"
									inputmode="numeric"
									value={mxPriority}
									placeholder="10"
									class="form-control"
								/>
							</div>
							<div class="col-8">
								<label for="mx-exchange" class="form-label">
									Exchange
								</label>
								<input
									id="mx-exchange"
									name="mx_exchange"
									type="text"
									value={mxExchange}
									placeholder="mail.example.com"
									class="form-control"
								/>
							</div>
						</div>

						<div id="rec-fields-srv" class={`row g-2 mb-3 ${isSrv ? '' : 'd-none'}`}>
							<div class="col-3">
								<label for="srv-priority" class="form-label">
									Priority
								</label>
								<input
									id="srv-priority"
									name="srv_priority"
									type="text"
									inputmode="numeric"
									value={srvPriority}
									placeholder="10"
									class="form-control"
								/>
							</div>
							<div class="col-3">
								<label for="srv-weight" class="form-label">
									Weight
								</label>
								<input
									id="srv-weight"
									name="srv_weight"
									type="text"
									inputmode="numeric"
									value={srvWeight}
									placeholder="20"
									class="form-control"
								/>
							</div>
							<div class="col-3">
								<label for="srv-port" class="form-label">
									Port
								</label>
								<input
									id="srv-port"
									name="srv_port"
									type="text"
									inputmode="numeric"
									value={srvPort}
									placeholder="443"
									class="form-control"
								/>
							</div>
							<div class="col-3">
								<label for="srv-target" class="form-label">
									Target
								</label>
								<input
									id="srv-target"
									name="srv_target"
									type="text"
									value={srvTarget}
									placeholder="target.example.com"
									class="form-control"
								/>
							</div>
						</div>

						<div id="rec-fields-https" class={`mb-3 ${isHttps ? '' : 'd-none'}`}>
							<div class="row g-2 mb-3">
								<div class="col-4">
									<label for="https-priority" class="form-label">
										Priority
									</label>
									<input
										id="https-priority"
										name="https_priority"
										type="text"
										inputmode="numeric"
										value={httpsPriority}
										placeholder="1"
										class="form-control"
									/>
								</div>
								<div class="col-8">
									<label for="https-target" class="form-label">
										Target
									</label>
									<input
										id="https-target"
										name="https_target"
										type="text"
										value={httpsTarget}
										placeholder=". (or target.example.com)"
										class="form-control"
									/>
								</div>
							</div>
							<div class="text-secondary text-uppercase fw-semibold small mb-2">
								Optional parameters
							</div>
							<div class="row g-2">
								<div class="col-6">
									<label for="https-alpn" class="form-label">
										ALPN
									</label>
									<input
										id="https-alpn"
										name="https_alpn"
										type="text"
										value={httpsAlpn}
										placeholder="h2,h3"
										class="form-control"
									/>
								</div>
								<div class="col-6">
									<label for="https-port" class="form-label">
										Port
									</label>
									<input
										id="https-port"
										name="https_port"
										type="text"
										inputmode="numeric"
										value={httpsPort}
										placeholder="443"
										class="form-control"
									/>
								</div>
								<div class="col-6">
									<label for="https-ipv4hint" class="form-label">
										IPv4 hint
									</label>
									<input
										id="https-ipv4hint"
										name="https_ipv4hint"
										type="text"
										value={httpsIpv4}
										placeholder="192.0.2.1"
										class="form-control"
									/>
								</div>
								<div class="col-6">
									<label for="https-ipv6hint" class="form-label">
										IPv6 hint
									</label>
									<input
										id="https-ipv6hint"
										name="https_ipv6hint"
										type="text"
										value={httpsIpv6}
										placeholder="2001:db8::1"
										class="form-control"
									/>
								</div>
							</div>
						</div>

						<div id="rec-fields-scope" class={`mb-3 ${isScope ? '' : 'd-none'}`}>
							<label for="rec-scope" class="form-label">
								Scope
							</label>
							<select id="rec-scope" name="scope" class="form-select">
								<option value="" selected={scope === ''}>
									All queries
								</option>
								{DNS_RR_TYPES.map((rt) => (
									<option key={rt} value={rt} selected={scope === rt}>
										{rt} only
									</option>
								))}
							</select>
						</div>

						{error && (
							<div class="alert alert-danger py-2 mb-0" role="alert">
								{error}
							</div>
						)}
					</div>
					<div class="modal-footer">
						<button type="button" data-bs-dismiss="modal" class="btn btn-link link-secondary">
							Cancel
						</button>
						<button type="submit" class="btn btn-primary ms-auto">
							Save
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}

export function SetModalFragment({ slug = '', error }: { slug?: string; error?: string }) {
	return (
		<div
			id="modal-dialog-target"
			class="modal-dialog modal-dialog-centered modal-sm"
			role="document"
		>
			<div class="modal-content">
				<div class="modal-header">
					<h5 class="modal-title">Create Record Set</h5>
					<button
						type="button"
						class="btn-close"
						data-bs-dismiss="modal"
						aria-label="Close"
					></button>
				</div>
				<form hx-post="/ui/modals/set" hx-target="#modal-dialog-target" hx-swap="outerHTML">
					<div class="modal-body">
						<div class="mb-3">
							<label for="set-slug-input" class="form-label">
								Set Slug
							</label>
							<input
								id="set-slug-input"
								name="slug"
								type="text"
								required
								pattern="[A-Za-z0-9-]+"
								value={slug}
								placeholder="my-set"
								class="form-control"
							/>
						</div>
						{error && (
							<div class="alert alert-danger py-2 mb-0" role="alert">
								{error}
							</div>
						)}
					</div>
					<div class="modal-footer">
						<button type="button" data-bs-dismiss="modal" class="btn btn-link link-secondary">
							Cancel
						</button>
						<button type="submit" class="btn btn-primary ms-auto">
							Create Set
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}

export interface ImportModalProps {
	setSlug: string;
	rules?: string;
	error?: string;
	result?: {
		imported: number;
		duplicate: number;
		invalid: number;
		unrecognized: number;
		errors: string[];
	};
}

export function ImportModalFragment({ setSlug, rules = '', error, result }: ImportModalProps) {
	return (
		<div
			id="modal-dialog-target"
			class="modal-dialog modal-dialog-centered modal-lg"
			role="document"
		>
			<div class="modal-content">
				<div class="modal-header">
					<h5 class="modal-title">Import Rules</h5>
					<button
						type="button"
						class="btn-close"
						data-bs-dismiss="modal"
						aria-label="Close"
					></button>
				</div>
				<form hx-post="/ui/modals/import" hx-target="#modal-dialog-target" hx-swap="outerHTML">
					<div class="modal-body">
						<input type="hidden" name="setSlug" value={setSlug} />
						<p class="text-secondary small mb-3">
							Paste AdGuard Home custom rules or hosts-format lines to import into{' '}
							<strong>{setSlug}</strong>.
						</p>
						<div class="mb-3">
							<textarea
								name="rules"
								rows={10}
								placeholder={
									'example.com$dnsrewrite=NOERROR;A;1.2.3.4\n||bad.example.com^\n1.2.3.4 other.example.com'
								}
								class="form-control font-monospace small"
							>
								{rules}
							</textarea>
						</div>
						{result && (
							<div class="alert alert-info py-2 mb-2">
								<div>
									<strong>{result.imported}</strong> imported, {result.duplicate} duplicates,{' '}
									{result.invalid} invalid, {result.unrecognized} unrecognized.
								</div>
								{result.errors.length > 0 && (
									<ul class="text-danger mt-2 mb-0 font-monospace small">
										{result.errors.map((e, idx) => (
											<li key={idx}>{e}</li>
										))}
									</ul>
								)}
							</div>
						)}
						{error && (
							<div class="alert alert-danger py-2 mb-0" role="alert">
								{error}
							</div>
						)}
					</div>
					<div class="modal-footer">
						<button type="button" data-bs-dismiss="modal" class="btn btn-link link-secondary">
							Close
						</button>
						<button type="submit" class="btn btn-primary ms-auto">
							Import
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}

export function SiteModalFragment({
	slug = '',
	description = '',
	error
}: {
	slug?: string;
	description?: string;
	error?: string;
}) {
	return (
		<div
			id="modal-dialog-target"
			class="modal-dialog modal-dialog-centered modal-md"
			role="document"
		>
			<div class="modal-content">
				<div class="modal-header">
					<h5 class="modal-title">Create Site</h5>
					<button
						type="button"
						class="btn-close"
						data-bs-dismiss="modal"
						aria-label="Close"
					></button>
				</div>
				<form hx-post="/ui/modals/site" hx-target="#modal-dialog-target" hx-swap="outerHTML">
					<div class="modal-body">
						<p class="text-secondary small mb-3">
							A site groups one or more record sets into a single RPZ zone URL (and legacy AdGuard
							filter URL).
						</p>
						<div class="mb-3">
							<label for="site-slug-input" class="form-label">
								Site Slug
							</label>
							<input
								id="site-slug-input"
								name="slug"
								type="text"
								required
								pattern="[A-Za-z0-9-]+"
								value={slug}
								placeholder="amsterdam"
								class="form-control"
							/>
						</div>
						<div class="mb-3">
							<label for="site-desc-input" class="form-label">
								Description <span class="text-secondary">(optional)</span>
							</label>
							<input
								id="site-desc-input"
								name="description"
								type="text"
								value={description}
								placeholder="Dutch datacenter"
								class="form-control"
							/>
						</div>
						{error && (
							<div class="alert alert-danger py-2 mb-0" role="alert">
								{error}
							</div>
						)}
					</div>
					<div class="modal-footer">
						<button type="button" data-bs-dismiss="modal" class="btn btn-link link-secondary">
							Cancel
						</button>
						<button type="submit" class="btn btn-primary ms-auto">
							Create Site
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}

export function SiteEditorModalFragment({
	slug,
	description,
	selectedSets,
	availableSets,
	error
}: {
	slug: string;
	description: string;
	selectedSets: string[];
	availableSets: string[];
	error?: string;
}) {
	return (
		<div
			id="modal-dialog-target"
			class="modal-dialog modal-dialog-centered modal-md"
			role="document"
		>
			<div class="modal-content">
				<div class="modal-header">
					<h5 class="modal-title">Edit Site — {slug}</h5>
					<button
						type="button"
						class="btn-close"
						data-bs-dismiss="modal"
						aria-label="Close"
					></button>
				</div>
				<form
					hx-put={`/ui/modals/site/${encodeURIComponent(slug)}`}
					hx-target="#modal-dialog-target"
					hx-swap="outerHTML"
				>
					<div class="modal-body">
						<div class="mb-3">
							<label for="site-editor-desc" class="form-label">
								Description
							</label>
							<input
								id="site-editor-desc"
								name="description"
								type="text"
								value={description}
								placeholder="Optional description"
								class="form-control"
							/>
						</div>
						<div class="mb-3">
							<label class="form-label">Assign record sets</label>
							{availableSets.length === 0 ? (
								<p class="text-secondary small mb-0">No record sets exist yet.</p>
							) : (
								<div class="d-flex flex-column gap-2">
									{availableSets.map((setSlug) => (
										<label
											key={setSlug}
											class="form-check border rounded p-2 mb-0 d-flex align-items-center gap-2"
										>
											<input
												type="checkbox"
												name="sets"
												value={setSlug}
												checked={selectedSets.includes(setSlug)}
												class="form-check-input m-0"
											/>
											<span class="form-check-label font-monospace">{setSlug}</span>
										</label>
									))}
								</div>
							)}
						</div>
						{error && (
							<div class="alert alert-danger py-2 mb-0" role="alert">
								{error}
							</div>
						)}
					</div>
					<div class="modal-footer">
						<button type="button" data-bs-dismiss="modal" class="btn btn-link link-secondary">
							Cancel
						</button>
						<button type="submit" class="btn btn-primary ms-auto">
							Save
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}

export function KeyModalFragment({
	name = '',
	error,
	createdKey
}: {
	name?: string;
	error?: string;
	createdKey?: string;
}) {
	return (
		<div
			id="modal-dialog-target"
			class="modal-dialog modal-dialog-centered modal-md"
			role="document"
		>
			<div class="modal-content">
				{createdKey ? (
					<>
						<div class="modal-header">
							<h5 class="modal-title">API Key Created</h5>
							<button
								type="button"
								class="btn-close"
								data-bs-dismiss="modal"
								aria-label="Close"
							></button>
						</div>
						<div class="modal-body">
							<p class="text-secondary small mb-3">
								Copy your key now — it will <strong>not</strong> be shown again.
							</p>
							<div class="input-group mb-3">
								<input
									id="key-created-value"
									type="text"
									readonly
									value={createdKey}
									class="form-control font-monospace small"
								/>
								<button
									type="button"
									data-copy-target="#key-created-value"
									class="btn btn-outline-secondary"
								>
									<IconCopy size={16} />
									Copy
								</button>
							</div>
							<p class="text-secondary small mb-0">
								Append <code>?token=&lt;key&gt;</code> to any <code>/rpz/*</code> or{' '}
								<code>/filter/*</code> URL.
							</p>
						</div>
						<div class="modal-footer">
							<button type="button" data-bs-dismiss="modal" class="btn btn-primary ms-auto">
								Done
							</button>
						</div>
					</>
				) : (
					<>
						<div class="modal-header">
							<h5 class="modal-title">Create API Key</h5>
							<button
								type="button"
								class="btn-close"
								data-bs-dismiss="modal"
								aria-label="Close"
							></button>
						</div>
						<form hx-post="/ui/modals/key" hx-target="#modal-dialog-target" hx-swap="outerHTML">
							<div class="modal-body">
								<p class="text-secondary small mb-3">
									Give the key a name (e.g. &quot;amsterdam-unbound&quot;) so you can identify it
									later.
								</p>
								<div class="mb-3">
									<label for="key-name-input" class="form-label">
										Name
									</label>
									<input
										id="key-name-input"
										name="name"
										type="text"
										required
										value={name}
										placeholder="amsterdam-unbound"
										class="form-control"
									/>
								</div>
								{error && (
									<div class="alert alert-danger py-2 mb-0" role="alert">
										{error}
									</div>
								)}
							</div>
							<div class="modal-footer">
								<button type="button" data-bs-dismiss="modal" class="btn btn-link link-secondary">
									Cancel
								</button>
								<button type="submit" class="btn btn-primary ms-auto">
									Create
								</button>
							</div>
						</form>
					</>
				)}
			</div>
		</div>
	);
}
