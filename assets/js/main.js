/**
 * LunarChill Main Application Entry (main.js)
 * Initializes config bindings, unified in-place i18n, delegated clipboard actions,
 * accessible mobile drawer focus trap, gallery filters, and server status polling.
 */
import { CONFIG } from './config.js?v=20261127-2';
import { copyToClipboard, showToast } from './clipboard.js?v=20261127-2';
import { StatusService } from './status-service.js?v=20261127-2';
import { initI18n, t } from './i18n.js?v=20261127-2';

function syncConfigBindings() {
  document.querySelectorAll('[data-config-text]').forEach((node) => {
    const key = node.getAttribute('data-config-text');
    if (key && key in CONFIG && (typeof CONFIG[key] === 'string' || typeof CONFIG[key] === 'number')) {
      node.textContent = String(CONFIG[key]);
    }
  });

  document.querySelectorAll('[data-link="discord"]').forEach((link) => {
    link.href = CONFIG.DISCORD_INVITE_URL;
  });
}

function resolveCopyValue(btn) {
  const targetKey = btn.getAttribute('data-copy-target');
  if (targetKey && targetKey in CONFIG.COPY_TARGETS) {
    return CONFIG.COPY_TARGETS[targetKey];
  }
  return btn.getAttribute('data-copy') || btn.getAttribute('data-ip') || CONFIG.SERVER_ADDRESS_JAVA;
}

document.addEventListener('DOMContentLoaded', async () => {
  const activeCopyTimers = new Map();

  function clearActiveCopyTimers() {
    activeCopyTimers.forEach((timerId, btn) => {
      clearTimeout(timerId);
      delete btn.dataset.copyOrigHtml;
      btn.classList.remove('copied');
    });
    activeCopyTimers.clear();
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="copy-ip"]');
    if (!btn) return;
    e.preventDefault();

    const valueToCopy = resolveCopyValue(btn);
    copyToClipboard(
      valueToCopy,
      () => {
        showToast(t('copySuccess', valueToCopy), 'success');

        const existingTimer = activeCopyTimers.get(btn);
        if (existingTimer) {
          clearTimeout(existingTimer);
        } else if (!btn.dataset.copyOrigHtml) {
          btn.dataset.copyOrigHtml = btn.innerHTML;
        }

        btn.innerHTML = `<span>✓</span> <span>${t('copiedLabel')}</span>`;
        btn.classList.add('copied');

        const timerId = window.setTimeout(() => {
          btn.innerHTML = btn.dataset.copyOrigHtml ?? valueToCopy;
          delete btn.dataset.copyOrigHtml;
          btn.classList.remove('copied');
          activeCopyTimers.delete(btn);
        }, 2000);

        activeCopyTimers.set(btn, timerId);
      },
      () => {
        showToast(t('copyError', valueToCopy), 'error');
      }
    );
  });

  // Mobile navigation drawer with focus trap
  const mobileToggle = document.getElementById('mobile-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');

  const ICON_MENU = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  const ICON_CLOSE = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';

  if (mobileDrawer) {
    mobileDrawer.setAttribute('inert', '');
    mobileDrawer.setAttribute('aria-hidden', 'true');
  }

  function getFocusableDrawerElements() {
    if (!mobileDrawer) return [];
    const drawerItems = Array.from(
      mobileDrawer.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    );
    return mobileToggle ? [mobileToggle, ...drawerItems] : drawerItems;
  }

  function syncMobileToggleLabel() {
    if (!mobileToggle || !mobileDrawer) return;
    const isOpen = mobileDrawer.classList.contains('open');
    mobileToggle.setAttribute('aria-label', isOpen ? t('navCloseLabel') : t('navOpenLabel'));
  }

  function closeDrawer(returnFocus = true) {
    if (!mobileDrawer || !mobileDrawer.classList.contains('open')) return;
    mobileDrawer.classList.remove('open');
    mobileDrawer.setAttribute('aria-hidden', 'true');
    mobileDrawer.setAttribute('inert', '');

    if (mobileToggle) {
      mobileToggle.setAttribute('aria-expanded', 'false');
      syncMobileToggleLabel();
      mobileToggle.innerHTML = ICON_MENU;
      if (returnFocus) {
        mobileToggle.focus();
      }
    }
  }

  function openDrawer() {
    if (!mobileDrawer) return;
    mobileDrawer.classList.add('open');
    mobileDrawer.setAttribute('aria-hidden', 'false');
    mobileDrawer.removeAttribute('inert');

    if (mobileToggle) {
      mobileToggle.setAttribute('aria-expanded', 'true');
      syncMobileToggleLabel();
      mobileToggle.innerHTML = ICON_CLOSE;
    }

    const firstLink = mobileDrawer.querySelector('a[href], button:not([disabled])');
    if (firstLink) {
      requestAnimationFrame(() => firstLink.focus());
    }
  }

  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener('click', () => {
      if (mobileDrawer.classList.contains('open')) {
        closeDrawer(true);
      } else {
        openDrawer();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!mobileDrawer.classList.contains('open')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer(true);
        return;
      }

      if (e.key === 'Tab') {
        const focusable = getFocusableDrawerElements();
        if (focusable.length === 0) return;

        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    });

    mobileDrawer.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) {
        closeDrawer(false);
      }
    });
  }

  // Gallery category filtering (gallery.html)
  const filterButtons = document.querySelectorAll('[data-gallery-filter]');
  let activeGalleryCategory = 'all';

  function applyGalleryFilter(category) {
    if (filterButtons.length === 0) return;
    activeGalleryCategory = category;
    const filterStatusLabel = document.getElementById('gallery-active-filter-label');
    const filterLabels = t('galleryFilters');

    filterButtons.forEach((btn) => {
      const isMatch = btn.getAttribute('data-gallery-filter') === category;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });

    if (filterStatusLabel && filterLabels?.[category]) {
      filterStatusLabel.textContent = filterLabels[category];
    }

    document.querySelectorAll('[data-gallery-category]').forEach((item) => {
      const itemCat = item.getAttribute('data-gallery-category');
      item.hidden = category !== 'all' && itemCat !== category;
    });
  }

  if (filterButtons.length > 0) {
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyGalleryFilter(btn.getAttribute('data-gallery-filter') || 'all');
      });
    });

    const syncFilterFromHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#filter-')) {
        const cat = hash.replace('#filter-', '');
        if (t('galleryFilters')?.[cat]) {
          applyGalleryFilter(cat);
        }
      }
    };

    syncFilterFromHash();
    window.addEventListener('hashchange', syncFilterFromHash);
  }

  // Initialize language switcher before status rendering so labels start in the active locale
  let statusService = null;
  document.addEventListener('lunarchill:langchange', () => {
    clearActiveCopyTimers();
    syncConfigBindings();
    syncMobileToggleLabel();
    applyGalleryFilter(activeGalleryCategory);
    if (statusService) {
      statusService.rerender();
    }
  });

  await initI18n();
  syncConfigBindings();

  const statusDot = document.getElementById('server-status-dot');
  const statusText = document.getElementById('server-status-text');
  if (statusDot && statusText) {
    statusService = new StatusService({ dot: statusDot, text: statusText });
    statusService.init();
  }
});
