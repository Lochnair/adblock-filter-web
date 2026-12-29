/** Minimal vanilla JS served at /assets/app.js for modal close, Record field visibility, DnD, clipboard, and theme toggle. */
export const CLIENT_JS = `(function () {
  const RR_TYPES = new Set(['A', 'AAAA', 'CNAME', 'HTTPS', 'SVCB', 'MX', 'PTR', 'SRV', 'TXT']);
  const VALUE_META = {
    A: { placeholder: '192.0.2.1', hint: 'IPv4 address' },
    AAAA: { placeholder: '2001:db8::1', hint: 'IPv6 address' },
    CNAME: { placeholder: 'target.example.com', hint: 'Target hostname' },
    PTR: { placeholder: 'host.example.com', hint: 'Pointer target hostname' },
    TXT: { placeholder: 'v=spf1 include:example.com ~all', hint: 'Arbitrary text content' }
  };

  function $(id) { return document.getElementById(id); }

  // ── Bootstrap modal close & cleanup ───────────────────────────────────────
  document.body.addEventListener('closeModal', () => {
    const shell = $('modal-shell');
    if (shell && window.bootstrap) {
      window.bootstrap.Modal.getOrCreateInstance(shell).hide();
    }
  });

  document.body.addEventListener('selectSet', (e) => {
    const panel = $('sets-panel');
    if (!panel || !window.htmx) return;
    const slug = typeof e.detail?.value === 'string' ? e.detail.value : (typeof e.detail === 'string' ? e.detail : '');
    const sort = panel.dataset.sortMode || 'manual';
    const url = slug
      ? '/ui/sets?set=' + encodeURIComponent(slug) + '&sort=' + sort
      : '/ui/sets?sort=' + sort;
    window.htmx.ajax('GET', url, { target: '#sets-panel', swap: 'outerHTML' });
  });

  document.addEventListener('hidden.bs.modal', (e) => {
    if (e.target?.id === 'modal-shell') {
      const target = $('modal-dialog-target');
      if (target) {
        target.className = 'modal-dialog modal-dialog-centered';
        target.innerHTML = '';
      }
    }
  });

  // ── Record modal dynamic field visibility ─────────────────────────────────
  function syncRecordFields() {
    const typeEl = $('rec-type');
    if (!typeEl) return;
    const type = typeEl.value;
    const isRR = RR_TYPES.has(type);
    const nodataWrap = $('rec-nodata-wrap');
    const nodata = $('rec-nodata');
    nodataWrap?.classList.toggle('d-none', !isRR);
    if (!isRR && nodata) nodata.checked = false;

    const hideValues = isRR && Boolean(nodata?.checked);
    $('rec-fields-simple')?.classList.toggle('d-none', hideValues || ['MX', 'SRV', 'HTTPS', 'SVCB', 'NXDOMAIN', 'REFUSED'].includes(type));
    $('rec-fields-mx')?.classList.toggle('d-none', hideValues || type !== 'MX');
    $('rec-fields-srv')?.classList.toggle('d-none', hideValues || type !== 'SRV');
    $('rec-fields-https')?.classList.toggle('d-none', hideValues || (type !== 'HTTPS' && type !== 'SVCB'));
    $('rec-fields-scope')?.classList.toggle('d-none', type !== 'NXDOMAIN' && type !== 'REFUSED');

    const meta = VALUE_META[type];
    const valInput = $('rec-value');
    const hintEl = $('rec-value-hint');
    if (valInput) valInput.placeholder = meta ? meta.placeholder : '';
    if (hintEl) hintEl.textContent = meta ? meta.hint : '';
  }

  function syncBulkDelete() {
    const btn = $('bulk-delete-hosts-btn');
    const countEl = $('bulk-delete-count');
    if (!btn) return;
    const count = document.querySelectorAll('#sets-panel input[name="host"]:checked').length;
    btn.classList.toggle('d-none', count === 0);
    if (countEl) countEl.textContent = String(count);
  }

  document.addEventListener('change', (e) => {
    if (e.target.id === 'rec-type' || e.target.id === 'rec-nodata') syncRecordFields();
    if (e.target.name === 'host') syncBulkDelete();
  });
  document.addEventListener('htmx:afterSwap', () => {
    syncRecordFields();
    syncBulkDelete();
  });

  // ── Theme toggle & clipboard copy ─────────────────────────────────────────
  document.addEventListener('click', async (e) => {
    if (e.target.closest('#theme-toggle')) {
      const current = document.documentElement.getAttribute('data-bs-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-bs-theme', next);
      try { localStorage.setItem('theme', next); } catch {}
      return;
    }

    const copyBtn = e.target.closest('[data-copy-target]');
    if (copyBtn) {
      const input = document.querySelector(copyBtn.dataset.copyTarget);
      const val = input ? (input.value ?? input.textContent) : '';
      if (val) {
        await navigator.clipboard.writeText(val);
        const orig = copyBtn.innerHTML;
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.innerHTML = orig; }, 2000);
      }
    }
  });

  // ── HTML5 Drag & Drop reordering (Record Sets & Sites) ────────────────────
  let dragEl = null;
  let dragKind = null;

  document.addEventListener('dragstart', (e) => {
    const setItem = e.target.closest('#set-tabs[data-dnd-sets="true"] > [data-set-slug]');
    if (setItem) {
      dragEl = setItem;
      dragKind = 'set';
      setItem.classList.add('drag-src');
      return;
    }
    const siteRow = e.target.closest('#sites-tbody[data-dnd-sites="true"] > tr[data-site-slug]');
    if (siteRow) {
      dragEl = siteRow;
      dragKind = 'site';
      siteRow.classList.add('drag-src');
    }
  });

  document.addEventListener('dragover', (e) => {
    if (!dragEl) return;
    const selector = dragKind === 'set' ? '#set-tabs > [data-set-slug]' : '#sites-tbody > tr[data-site-slug]';
    const over = e.target.closest(selector);
    if (over && over !== dragEl) {
      e.preventDefault();
      over.classList.add('drag-over');
    }
  });

  document.addEventListener('dragleave', (e) => {
    e.target.closest('[data-set-slug], [data-site-slug]')?.classList.remove('drag-over');
  });

  document.addEventListener('dragend', () => {
    if (dragEl) dragEl.classList.remove('drag-src');
    document.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
    dragEl = null;
    dragKind = null;
  });

  document.addEventListener('drop', async (e) => {
    if (!dragEl) return;
    const selector = dragKind === 'set' ? '#set-tabs > [data-set-slug]' : '#sites-tbody > tr[data-site-slug]';
    const over = e.target.closest(selector);
    if (!over || over === dragEl) return;
    e.preventDefault();
    over.classList.remove('drag-over');

    const parent = over.parentElement;
    const children = Array.from(parent.children);
    if (children.indexOf(dragEl) < children.indexOf(over)) over.after(dragEl);
    else over.before(dragEl);

    const attr = dragKind === 'set' ? 'setSlug' : 'siteSlug';
    const slugs = Array.from(parent.children).map((el) => el.dataset[attr]).filter(Boolean);
    await fetch(dragKind === 'set' ? '/api/sets' : '/api/sites', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slugs })
    });
  });
})();
`;
