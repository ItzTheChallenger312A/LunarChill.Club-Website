/**
 * LunarChill Internationalization & Language Slider Module (i18n.js)
 * Manages VI/EN language preference persistence, localized JS strings,
 * and smooth Voxel language slider navigation across root (vi) and /en/ routes.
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
    videoPause: 'Tạm dừng cảnh',
    videoResume: 'Phát tiếp cảnh',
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
    videoPause: 'Pause scene',
    videoResume: 'Resume scene',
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

export function getCurrentLang() {
  const docLang = (document.documentElement.lang || '').toLowerCase();
  if (docLang.startsWith('en')) return 'en';
  if (docLang.startsWith('vi')) return 'vi';
  const pathname = window.location.pathname.replace(/\\/g, '/');
  return pathname === '/en' || pathname.startsWith('/en/') || pathname.includes('/en/') ? 'en' : 'vi';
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
    // Ignore storage quota or private-mode errors
  }
}

export function t(key, ...args) {
  const lang = getCurrentLang();
  const dict = MESSAGES[lang] || MESSAGES.vi;
  const entry = dict[key];
  if (typeof entry === 'function') {
    return entry(...args);
  }
  return entry;
}

export function getTargetUrlForLang(targetLang) {
  const lang = targetLang === 'en' ? 'en' : 'vi';
  const isFile = window.location.protocol === 'file:';
  const pathname = window.location.pathname.replace(/\\/g, '/');
  const parts = pathname.split('/').filter(Boolean);

  let last = parts.length > 0 ? parts[parts.length - 1] : 'index.html';
  let inEnDir = parts.includes('en');

  if (last === 'en') {
    inEnDir = true;
    last = 'index.html';
  }
  if (!last.endsWith('.html')) {
    last = `${last}.html`;
  }

  const params = new URLSearchParams(window.location.search);
  params.delete('lang');
  const qs = params.toString();
  const query = qs ? `?${qs}` : '';
  const hash = window.location.hash || '';

  if (isFile) {
    if (lang === 'en') {
      return inEnDir ? `${last}${query}${hash}` : `en/${last}${query}${hash}`;
    }
    return inEnDir ? `../${last}${query}${hash}` : `${last}${query}${hash}`;
  }

  if (lang === 'en') {
    return `/en/${last}${query}${hash}`;
  }
  return `/${last}${query}${hash}`;
}

function syncSliderUI(slider, lang) {
  slider.setAttribute('data-lang', lang);
  const buttons = slider.querySelectorAll('[data-lang-option]');
  buttons.forEach((btn) => {
    const isMatch = btn.getAttribute('data-lang-option') === lang;
    btn.classList.toggle('is-active', isMatch);
    btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
  });
}

export function initLanguageSlider() {
  const sliders = document.querySelectorAll('[data-lang-slider]');
  if (sliders.length === 0) return;

  const syncAll = () => {
    const activeLang = getCurrentLang();
    sliders.forEach((slider) => syncSliderUI(slider, activeLang));
  };

  syncAll();
  window.addEventListener('pageshow', syncAll);

  sliders.forEach((slider) => {
    if (slider.getAttribute('data-lang-mode') === 'inline') return;

    const buttons = Array.from(slider.querySelectorAll('[data-lang-option]'));
    const activateLang = (targetLang) => {
      if (!SUPPORTED_LANGS.includes(targetLang)) return;
      const currentLang = getCurrentLang();
      if (targetLang === currentLang) return;

      setSavedLang(targetLang);
      sliders.forEach((s) => syncSliderUI(s, targetLang));

      const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const delay = reducedMotion ? 0 : 180;
      const targetUrl = getTargetUrlForLang(targetLang);

      window.setTimeout(() => {
        window.location.assign(targetUrl);
      }, delay);
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetLang = btn.getAttribute('data-lang-option');
        activateLang(targetLang);
      });

      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const enBtn = slider.querySelector('[data-lang-option="en"]');
          if (enBtn) enBtn.focus();
          activateLang('en');
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const viBtn = slider.querySelector('[data-lang-option="vi"]');
          if (viBtn) viBtn.focus();
          activateLang('vi');
        }
      });
    });
  });
}
