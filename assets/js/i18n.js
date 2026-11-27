/**
 * LunarChill Internationalization & In-Place Language Switcher (i18n.js)
 * Toggles VI <-> EN in-place using lazy-loaded per-page JSON packs and WeakMap caches.
 */

export const LANG_STORAGE_KEY = 'lunarchill_lang';
export const SUPPORTED_LANGS = ['vi', 'en'];

const MESSAGES = {
  vi: {
    copySuccess: (val) => `Đã sao chép: ${val}`,
    copyError: (val) => `Không thể tự động sao chép. Vui lòng copy thủ công: ${val}`,
    copiedLabel: 'Đã sao chép!',
    navOpenLabel: 'Mở menu điều hướng',
    navCloseLabel: 'Đóng menu điều hướng',
    galleryFilters: {
      all: 'Đang tổng hợp ảnh chụp thực tế từ máy chủ',
      towns: 'Danh mục: Kiến trúc Thị trấn (Đang tổng hợp tư liệu)',
      builds: 'Danh mục: Công trình Cá nhân (Đang tổng hợp tư liệu)',
      moments: 'Danh mục: Khoảnh khắc Sinh tồn (Đang tổng hợp tư liệu)'
    },
    status: {
      maintenancePill: 'Đang bảo trì (BQT)',
      maintenanceNode: 'Đang bảo trì',
      checking: 'Đang kiểm tra…',
      online: 'Đang hoạt động',
      unable: 'Không thể kiểm tra',
      unableSummary: 'Không thể kiểm tra',
      offline: 'Ngoại tuyến',
      offlineSummary: 'Máy chủ ngoại tuyến',
      pcOnline: 'Bản PC đang hoạt động',
      peOnline: 'Bản PE đang hoạt động',
      updating: 'Đang cập nhật'
    }
  },
  en: {
    copySuccess: (val) => `Copied: ${val}`,
    copyError: (val) => `Unable to copy automatically. Please copy manually: ${val}`,
    copiedLabel: 'Copied!',
    navOpenLabel: 'Open navigation menu',
    navCloseLabel: 'Close navigation menu',
    galleryFilters: {
      all: 'Curating real in-game screenshots from the server',
      towns: 'Category: Town Architecture (Curating submissions)',
      builds: 'Category: Personal Builds (Curating submissions)',
      moments: 'Category: Survival Moments (Curating submissions)'
    },
    status: {
      maintenancePill: 'Maintenance (Staff)',
      maintenanceNode: 'Under Maintenance',
      checking: 'Checking…',
      online: 'Online',
      unable: 'Unable to check',
      unableSummary: 'Unable to retrieve',
      offline: 'Offline',
      offlineSummary: 'Server Offline',
      pcOnline: 'PC Server Online',
      peOnline: 'PE Server Online',
      updating: 'Updating status'
    }
  }
};

const viTextCache = new WeakMap();
const viHtmlCache = new WeakMap();
const viAttrCache = new WeakMap();
let viMetaCache = null;
let pagePackPromise = null;

export function getCurrentLang() {
  const docLang = (document.documentElement.lang || '').toLowerCase();
  return docLang.startsWith('en') ? 'en' : 'vi';
}

export function getSavedLang() {
  try {
    const val = localStorage.getItem(LANG_STORAGE_KEY);
    return SUPPORTED_LANGS.includes(val) ? val : null;
  } catch (e) {
    return null;
  }
}

export function setSavedLang(lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch (e) {
    // Storage disabled in private contexts
  }
}

export function t(key, ...args) {
  const dict = MESSAGES[getCurrentLang()] || MESSAGES.vi;
  const entry = dict[key];
  return typeof entry === 'function' ? entry(...args) : entry;
}

function getPageKey() {
  const explicit = document.body?.dataset?.page;
  if (explicit) return explicit;

  const clean = window.location.pathname.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (!clean) return 'index';
  const last = clean.split('/').pop() || 'index';
  return last.replace(/\.html$/i, '') || 'index';
}

async function loadPagePack() {
  if (!pagePackPromise) {
    const url = new URL(`../i18n/${getPageKey()}.json?v=20261127-2`, import.meta.url).href;
    pagePackPromise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load i18n pack (${res.status})`);
        return res.json();
      })
      .catch((err) => {
        console.warn('[i18n] Could not load language pack:', err);
        pagePackPromise = null;
        return null;
      });
  }
  return pagePackPromise;
}

function captureViMeta() {
  if (viMetaCache) return viMetaCache;
  const descEl = document.querySelector('meta[name="description"]');
  viMetaCache = {
    title: document.title,
    description: descEl ? descEl.getAttribute('content') || '' : ''
  };
  return viMetaCache;
}

function applyMeta(lang, pack) {
  const baseMeta = captureViMeta();
  const descEl = document.querySelector('meta[name="description"]');

  if (lang === 'en' && pack?.meta) {
    if (pack.meta.title) document.title = pack.meta.title;
    if (descEl && pack.meta.description) {
      descEl.setAttribute('content', pack.meta.description);
    }
    return;
  }

  document.title = baseMeta.title;
  if (descEl) {
    descEl.setAttribute('content', baseMeta.description);
  }
}

function applyAttributes(lang, pack) {
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    const spec = el.getAttribute('data-i18n-attr');
    if (!spec) return;

    if (!viAttrCache.has(el)) {
      const snapshot = {};
      spec.split(',').forEach((pair) => {
        const attrName = pair.split(':')[0]?.trim();
        if (attrName) {
          snapshot[attrName] = el.getAttribute(attrName);
        }
      });
      viAttrCache.set(el, snapshot);
    }

    const baseAttrs = viAttrCache.get(el);
    spec.split(',').forEach((pair) => {
      const [rawAttr, rawKey] = pair.split(':');
      const attrName = rawAttr?.trim();
      const key = rawKey?.trim();
      if (!attrName || !key) return;

      if (lang === 'en' && pack?.attrs?.[key] !== undefined) {
        el.setAttribute(attrName, pack.attrs[key]);
      } else if (attrName in baseAttrs) {
        if (baseAttrs[attrName] === null) {
          el.removeAttribute(attrName);
        } else {
          el.setAttribute(attrName, baseAttrs[attrName]);
        }
      }
    });
  });
}

function applyContent(lang, pack) {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (!viTextCache.has(el)) {
      viTextCache.set(el, el.textContent);
    }

    if (lang === 'en' && key && pack?.text?.[key] !== undefined) {
      el.textContent = pack.text[key];
    } else if (lang === 'vi') {
      el.textContent = viTextCache.get(el);
    }
  });

  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const key = el.getAttribute('data-i18n-html');
    if (!viHtmlCache.has(el)) {
      viHtmlCache.set(el, el.innerHTML);
    }

    if (lang === 'en' && key && pack?.html?.[key] !== undefined) {
      el.innerHTML = pack.html[key];
    } else if (lang === 'vi') {
      el.innerHTML = viHtmlCache.get(el);
    }
  });
}

function syncSliders(lang) {
  document.querySelectorAll('[data-lang-slider]').forEach((slider) => {
    slider.setAttribute('data-lang', lang);
    slider.querySelectorAll('[data-lang-option]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-lang-option') === lang;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });
  });
}

function stripLangQueryParam() {
  if (!window.history?.replaceState) return;
  const params = new URLSearchParams(window.location.search);
  if (!params.has('lang')) return;
  params.delete('lang');
  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
  window.history.replaceState(null, '', nextUrl);
}

export async function applyLanguage(targetLang) {
  const lang = targetLang === 'en' ? 'en' : 'vi';
  syncSliders(lang);

  let pack = null;
  if (lang === 'en') {
    pack = await loadPagePack();
  }

  captureViMeta();
  document.documentElement.lang = lang;
  applyMeta(lang, pack);
  applyAttributes(lang, pack);
  applyContent(lang, pack);

  document.documentElement.classList.remove('i18n-loading');
  document.dispatchEvent(new CustomEvent('lunarchill:langchange', { detail: { lang } }));
}

function bindSliderEvents() {
  const sliders = document.querySelectorAll('[data-lang-slider]');
  sliders.forEach((slider) => {
    const activate = (targetLang) => {
      if (!SUPPORTED_LANGS.includes(targetLang)) return;
      if (targetLang === getCurrentLang() && !document.documentElement.classList.contains('i18n-loading')) {
        return;
      }
      setSavedLang(targetLang);
      stripLangQueryParam();
      applyLanguage(targetLang);
    };

    slider.querySelectorAll('[data-lang-option]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activate(btn.getAttribute('data-lang-option'));
      });

      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          slider.querySelector('[data-lang-option="en"]')?.focus();
          activate('en');
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          slider.querySelector('[data-lang-option="vi"]')?.focus();
          activate('vi');
        }
      });
    });
  });
}

export async function initI18n() {
  bindSliderEvents();

  const params = new URLSearchParams(window.location.search);
  const queryLang = params.get('lang');
  const savedLang = getSavedLang();
  const initialLang = SUPPORTED_LANGS.includes(queryLang)
    ? queryLang
    : (savedLang || 'vi');

  if (SUPPORTED_LANGS.includes(queryLang)) {
    setSavedLang(queryLang);
  }

  if (initialLang === 'en') {
    await applyLanguage('en');
  } else {
    syncSliders('vi');
    document.documentElement.lang = 'vi';
    document.documentElement.classList.remove('i18n-loading');
  }
}
