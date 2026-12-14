const proxyForm = document.getElementById('proxy-form');
const subpathInput = document.getElementById('subpath-input');
const portInput = document.getElementById('port-input');
const stripPrefixInput = document.getElementById('strip-prefix-input');
const proxyError = document.getElementById('proxy-error');
const proxyList = document.getElementById('proxy-list');
const logoutBtn = document.getElementById('logout-btn');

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

function renderProxies(items) {
  proxyList.innerHTML = '';
  if (!items || items.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'proxy-desc';
    empty.textContent = tr('proxy.empty');
    proxyList.appendChild(empty);
    return;
  }

  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'proxy-item';

    const info = document.createElement('div');
    info.className = 'proxy-info';

    const link = document.createElement('a');
    link.className = 'proxy-subpath';
    link.href = `${item.subpath}/`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `${item.subpath}/`;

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

    const openBtn = document.createElement('a');
    openBtn.className = 'btn btn-ghost btn-sm';
    openBtn.href = `${item.subpath}/`;
    openBtn.target = '_blank';
    openBtn.rel = 'noopener noreferrer';
    openBtn.textContent = tr('proxy.open');

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-ghost btn-sm btn-danger';
    delBtn.textContent = tr('proxy.delete');
    delBtn.addEventListener('click', async () => {
      await api(`/api/proxies/${item.id}`, { method: 'DELETE' }).catch(() => {});
      loadProxies();
    });

    actions.append(openBtn, delBtn);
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
  try {
    await api('/api/proxies', {
      method: 'POST',
      body: JSON.stringify({
        subpath: subpathInput.value.trim(),
        port: Number(portInput.value.trim()),
        stripPrefix: stripPrefixInput.checked,
      }),
    });
    subpathInput.value = '';
    portInput.value = '';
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
