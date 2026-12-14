(() => {
  const STORAGE_KEY = 'pa_lang';
  let currentLang = localStorage.getItem(STORAGE_KEY) || 'auto';
  let messages = {};
  let fallbackMessages = {};

  function getResolvedLang() {
    if (currentLang && currentLang !== 'auto') return currentLang;
    const nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return /^[a-z]{2}$/.test(nav) ? nav : 'en';
  }

  async function fetchLocale(code) {
    try {
      const res = await fetch(`/locales/${encodeURIComponent(code)}.json?_t=${Date.now()}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  function t(key, vars) {
    let str = messages[key] ?? fallbackMessages[key] ?? key;
    if (vars && typeof str === 'string') {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll(`{${k}}`, String(v));
      }
    }
    return str;
  }

  function apply(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });
    root.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      if (key) el.setAttribute('title', t(key));
    });
  }

  async function loadAndApply() {
    if (Object.keys(fallbackMessages).length === 0) {
      fallbackMessages = (await fetchLocale('en')) || {};
    }
    const resolved = getResolvedLang();
    if (resolved === 'en') {
      messages = fallbackMessages;
    } else {
      const target = await fetchLocale(resolved);
      messages = target ? { ...fallbackMessages, ...target } : fallbackMessages;
    }
    document.documentElement.lang = resolved;
    apply(document);
  }

  async function setLang(lang) {
    currentLang = lang || 'auto';
    localStorage.setItem(STORAGE_KEY, currentLang);
    await loadAndApply();
  }

  async function getAvailableLocales() {
    try {
      const res = await fetch('/api/locales');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.locales) && data.locales.length > 0) {
          return data.locales;
        }
      }
    } catch {}
    return [
      { code: 'en', name: 'English' },
      { code: 'ko', name: '한국어' },
    ];
  }

  window.t = t;
  window.i18n = {
    init: loadAndApply,
    setLang,
    getLang: () => currentLang,
    getResolvedLang,
    getAvailableLocales,
    t,
    apply,
  };
})();
