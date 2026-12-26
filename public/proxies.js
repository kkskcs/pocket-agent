const proxyForm = document.getElementById('proxy-form');
const proxyFormTitle = document.getElementById('proxy-form-title');
const proxySubmitBtn = document.getElementById('proxy-submit-btn');
const proxyCancelBtn = document.getElementById('proxy-cancel-btn');
const subpathInput = document.getElementById('subpath-input');
const portInput = document.getElementById('port-input');
const stripPrefixInput = document.getElementById('strip-prefix-input');
const proxyError = document.getElementById('proxy-error');
const proxyList = document.getElementById('proxy-list');
const logoutBtn = document.getElementById('logout-btn');
const proxyViewerOverlay = document.getElementById('proxy-viewer-overlay');
const proxyViewerBackBtn = document.getElementById('proxy-viewer-back-btn');
const proxyViewerTitle = document.getElementById('proxy-viewer-title');
const proxyViewerCopyBtn = document.getElementById('proxy-viewer-copy-btn');
const proxyViewerReloadBtn = document.getElementById('proxy-viewer-reload-btn');
const proxyViewerFrame = document.getElementById('proxy-viewer-frame');

let proxyHistoryPushed = false;
let currentProxyFullUrl = '';
let proxyViewerOpener = null;
let editingProxyId = null;
let currentProxies = [];
let isReordering = false;

window.applySavedUiTheme?.();
window.addEventListener('storage', (e) => {
  if (e.key === 'wt_term_prefs') {
    window.applySavedUiTheme?.();
  }
});
function isStandalonePwa() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function openProxyOverlay(url, label) {
  if (!proxyViewerOverlay || !proxyViewerFrame) return;
  let fullUrl = label || url;
  try {
    fullUrl = new URL(url, location.origin).href;
  } catch {}
  currentProxyFullUrl = fullUrl;
  if (proxyViewerTitle) {
    proxyViewerTitle.textContent = fullUrl;
    proxyViewerTitle.title = fullUrl;
  }
  proxyViewerFrame.src = url;
  proxyViewerOpener = document.activeElement;
  proxyViewerOverlay.classList.remove('hidden');
  if (!proxyHistoryPushed) {
    try {
      history.pushState({ proxyViewer: true }, '');
      proxyHistoryPushed = true;
    } catch {}
  }
  proxyViewerBackBtn?.focus();
}

function closeProxyOverlay(fromPopState = false) {
  proxyViewerOverlay?.classList.add('hidden');
  if (proxyViewerFrame) proxyViewerFrame.src = 'about:blank';
  if (!fromPopState && proxyHistoryPushed) {
    proxyHistoryPushed = false;
    try { history.back(); } catch {}
  }
  if (proxyViewerOpener && proxyViewerOpener.isConnected && typeof proxyViewerOpener.focus === 'function') {
    try {
      proxyViewerOpener.focus({ preventScroll: true });
    } catch {
      proxyViewerOpener.focus();
    }
  }
  proxyViewerOpener = null;
}

async function copyTextToClipboard(text) {
  if (!text) return false;
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

proxyViewerBackBtn?.addEventListener('click', () => closeProxyOverlay(false));
proxyViewerCopyBtn?.addEventListener('click', async () => {
  if (!currentProxyFullUrl) return;
  try {
    await copyTextToClipboard(currentProxyFullUrl);
    const orig = proxyViewerCopyBtn.innerHTML;
    proxyViewerCopyBtn.textContent = '✓';
    setTimeout(() => {
      proxyViewerCopyBtn.innerHTML = orig;
    }, 1200);
  } catch {}
});
proxyViewerReloadBtn?.addEventListener('click', () => {
  if (proxyViewerFrame && proxyViewerFrame.src && proxyViewerFrame.src !== 'about:blank') {
    proxyViewerFrame.src = proxyViewerFrame.src;
  }
});
window.addEventListener('popstate', () => {
  if (proxyViewerOverlay && !proxyViewerOverlay.classList.contains('hidden')) {
    proxyHistoryPushed = false;
    closeProxyOverlay(true);
  }
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (proxyViewerOverlay && !proxyViewerOverlay.classList.contains('hidden')) {
      e.preventDefault();
      closeProxyOverlay(false);
    } else if (editingProxyId) {
      e.preventDefault();
      exitEditMode(true);
    }
  }
});

const tr = (k, v) => (window.t ? window.t(k, v) : k);

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.error || tr('proxy.requestFailed')), { status: res.status });
  }
  return data;
}

async function ensureAuth() {
  try {
    const data = await api('/api/auth/status');
    if (!data.authenticated) {
      location.href = '/?next=/proxies';
      return false;
    }
    return true;
  } catch {
    location.href = '/?next=/proxies';
    return false;
  }
}

function enterEditMode(item) {
  if (!item) return;
  editingProxyId = item.id;
  subpathInput.value = item.subpath || '';
  portInput.value = String(item.port || '');
  stripPrefixInput.checked = Boolean(item.stripPrefix);
  proxyError.classList.add('hidden');
  if (proxyFormTitle) proxyFormTitle.textContent = tr('proxy.editTitle');
  if (proxySubmitBtn) proxySubmitBtn.textContent = tr('proxy.save');
  proxyCancelBtn?.classList.remove('hidden');
  renderProxies(currentProxies);
  proxyForm?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  subpathInput?.focus();
}

function exitEditMode(resetFields = true) {
  editingProxyId = null;
  if (proxyFormTitle) proxyFormTitle.textContent = tr('proxy.addTitle');
  if (proxySubmitBtn) proxySubmitBtn.textContent = tr('proxy.add');
  proxyCancelBtn?.classList.add('hidden');
  proxyError.classList.add('hidden');
  if (resetFields) {
    subpathInput.value = '';
    portInput.value = '';
    stripPrefixInput.checked = true;
  }
  renderProxies(currentProxies);
}

proxyCancelBtn?.addEventListener('click', () => exitEditMode(true));

async function moveProxy(index, delta) {
  const target = index + delta;
  if (isReordering || target < 0 || target >= currentProxies.length) return;
  const next = currentProxies.slice();
  [next[index], next[target]] = [next[target], next[index]];
  isReordering = true;
  proxyError.classList.add('hidden');
  try {
    const data = await api('/api/proxies/reorder', {
      method: 'PUT',
      body: JSON.stringify({ ids: next.map((p) => p.id) }),
    });
    renderProxies(data.proxies || next);
  } catch (err) {
    proxyError.textContent = err.message;
    proxyError.classList.remove('hidden');
  } finally {
    isReordering = false;
  }
}

function renderProxies(items) {
  currentProxies = Array.isArray(items) ? items : [];
  proxyList.innerHTML = '';
  if (currentProxies.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'proxy-desc';
    empty.textContent = tr('proxy.empty');
    proxyList.appendChild(empty);
    return;
  }

  for (let idx = 0; idx < currentProxies.length; idx++) {
    const item = currentProxies[idx];
    const row = document.createElement('div');
    row.className = 'proxy-item' + (item.id === editingProxyId ? ' editing' : '');

    const info = document.createElement('div');
    info.className = 'proxy-info';

    const link = document.createElement('a');
    link.className = 'proxy-subpath';
    link.href = `${item.subpath}/`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `${item.subpath}/`;
    link.addEventListener('click', (e) => {
      if (isStandalonePwa()) {
        e.preventDefault();
        openProxyOverlay(`${item.subpath}/`, `${item.subpath}/`);
      }
    });

    const target = document.createElement('div');
    target.className = 'proxy-target';
    target.textContent = `→ http://127.0.0.1:${item.port}`;

    if (item.stripPrefix) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'Strip Prefix';
      target.appendChild(badge);
    }

    info.append(link, target);

    const actions = document.createElement('div');
    actions.className = 'proxy-actions';

    const orderBtns = document.createElement('div');
    orderBtns.className = 'proxy-order-btns';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'btn btn-ghost btn-sm';
    upBtn.textContent = '↑';
    upBtn.title = tr('proxy.moveUp');
    upBtn.setAttribute('aria-label', tr('proxy.moveUp'));
    upBtn.disabled = idx === 0;
    upBtn.addEventListener('click', () => moveProxy(idx, -1));

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'btn btn-ghost btn-sm';
    downBtn.textContent = '↓';
    downBtn.title = tr('proxy.moveDown');
    downBtn.setAttribute('aria-label', tr('proxy.moveDown'));
    downBtn.disabled = idx === currentProxies.length - 1;
    downBtn.addEventListener('click', () => moveProxy(idx, 1));

    orderBtns.append(upBtn, downBtn);

    const openBtn = document.createElement('a');
    openBtn.className = 'btn btn-ghost btn-sm';
    openBtn.href = `${item.subpath}/`;
    openBtn.target = '_blank';
    openBtn.rel = 'noopener noreferrer';
    openBtn.textContent = tr('proxy.open');
    openBtn.addEventListener('click', (e) => {
      if (isStandalonePwa()) {
        e.preventDefault();
        openProxyOverlay(`${item.subpath}/`, `${item.subpath}/`);
      }
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-ghost btn-sm';
    copyBtn.textContent = tr('proxy.copy');
    copyBtn.title = tr('proxy.copy');
    copyBtn.setAttribute('aria-label', tr('proxy.copy'));
    let copyResetTimer = null;
    copyBtn.addEventListener('click', async () => {
      let fullUrl = `${item.subpath}/`;
      try {
        fullUrl = new URL(`${item.subpath}/`, location.origin).href;
      } catch {}
      try {
        await copyTextToClipboard(fullUrl);
        copyBtn.textContent = tr('proxy.copied');
        if (copyResetTimer) clearTimeout(copyResetTimer);
        copyResetTimer = setTimeout(() => {
          copyBtn.textContent = tr('proxy.copy');
          copyResetTimer = null;
        }, 1200);
      } catch {}
    });

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-ghost btn-sm';
    editBtn.textContent = tr('proxy.edit');
    editBtn.addEventListener('click', () => enterEditMode(item));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-ghost btn-sm btn-danger';
    delBtn.textContent = tr('proxy.delete');
    delBtn.addEventListener('click', async () => {
      await api(`/api/proxies/${item.id}`, { method: 'DELETE' }).catch(() => {});
      if (editingProxyId === item.id) {
        exitEditMode(true);
      }
      loadProxies();
    });

    actions.append(orderBtns, openBtn, copyBtn, editBtn, delBtn);
    row.append(info, actions);
    proxyList.appendChild(row);
  }
}

async function loadProxies() {
  try {
    const data = await api('/api/proxies');
    renderProxies(data.proxies);
  } catch (err) {
    if (err.status === 401) {
      location.href = '/?next=/proxies';
    }
  }
}

proxyForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  proxyError.classList.add('hidden');
  const payload = JSON.stringify({
    subpath: subpathInput.value.trim(),
    port: Number(portInput.value.trim()),
    stripPrefix: stripPrefixInput.checked,
  });
  try {
    if (editingProxyId) {
      await api(`/api/proxies/${editingProxyId}`, {
        method: 'PUT',
        body: payload,
      });
      exitEditMode(true);
    } else {
      await api('/api/proxies', {
        method: 'POST',
        body: payload,
      });
      subpathInput.value = '';
      portInput.value = '';
      stripPrefixInput.checked = true;
    }
    loadProxies();
  } catch (err) {
    proxyError.textContent = err.message;
    proxyError.classList.remove('hidden');
  }
});

logoutBtn.addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  location.href = '/';
});

(window.i18n ? window.i18n.init() : Promise.resolve()).then(() =>
  ensureAuth().then((ok) => {
    if (ok) loadProxies();
  })
);
