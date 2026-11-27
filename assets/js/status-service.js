/**
 * LunarChill Server Status Service (status-service.js)
 * Tracks PC (Java) and PE (Bedrock) availability using cached API responses
 * and supports instant localized re-rendering on language changes.
 */
import { CONFIG } from './config.js?v=20261127-2';
import { t } from './i18n.js?v=20261127-2';

export class StatusService {
  constructor(elements) {
    this.dot = elements.dot;
    this.text = elements.text;
    this.playersOnlineEl = document.getElementById('portal-players-online');
    this.playersMaxEl = document.getElementById('portal-players-max');
    this.javaStatusEl = document.getElementById('java-node-status');
    this.javaIconEl = document.getElementById('java-node-icon');
    this.checkedTimeEl = document.getElementById('status-checked-time');
    this.lastRender = null;
  }

  formatNowTimestamp() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${pad(now.getDate())}-${pad(now.getMonth() + 1)}`;
  }

  async init() {
    if (this.text) {
      this.text.style.fontVariantNumeric = 'tabular-nums';
    }

    if (CONFIG.FORCE_MAINTENANCE) {
      this.lastRender = { mode: 'maintenance' };
      this.rerender();
      if (this.checkedTimeEl) this.checkedTimeEl.textContent = this.formatNowTimestamp();
      return;
    }

    const javaData = this.getCachedStatus(CONFIG.CACHE_KEY_JAVA);
    const bedrockData = this.getCachedStatus(CONFIG.CACHE_KEY_BEDROCK);

    if (javaData !== null && bedrockData !== null) {
      this.applyCombinedStatus(
        { platform: 'java', status: 'ok', data: javaData },
        { platform: 'bedrock', status: 'ok', data: bedrockData }
      );
      return;
    }

    this.lastRender = { mode: 'checking' };
    this.rerender();

    const javaPromise = javaData !== null
      ? Promise.resolve({ platform: 'java', status: 'ok', data: javaData })
      : this.fetchPlatformStatus(CONFIG.API_STATUS_JAVA, CONFIG.CACHE_KEY_JAVA, 'java');

    const bedrockPromise = bedrockData !== null
      ? Promise.resolve({ platform: 'bedrock', status: 'ok', data: bedrockData })
      : this.fetchBedrockStatus();

    const [javaResult, bedrockResult] = await Promise.all([javaPromise, bedrockPromise]);
    this.applyCombinedStatus(javaResult, bedrockResult);
  }

  async fetchBedrockStatus() {
    const primaryResult = await this.fetchPlatformStatus(
      CONFIG.API_STATUS_BEDROCK,
      CONFIG.CACHE_KEY_BEDROCK,
      'bedrock'
    );

    if (primaryResult.status === 'ok' && primaryResult.data?.online === true) {
      return primaryResult;
    }

    if (CONFIG.API_STATUS_BEDROCK_FALLBACK) {
      const fallbackResult = await this.fetchPlatformStatus(
        CONFIG.API_STATUS_BEDROCK_FALLBACK,
        CONFIG.CACHE_KEY_BEDROCK,
        'bedrock'
      );
      if (fallbackResult.status === 'ok' && fallbackResult.data?.online === true) {
        return fallbackResult;
      }
    }

    return primaryResult;
  }

  getCachedStatus(cacheKey) {
    try {
      const raw = sessionStorage.getItem(cacheKey);
      if (!raw) return null;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.expiresAt !== 'number') {
        sessionStorage.removeItem(cacheKey);
        return null;
      }

      if (Date.now() < parsed.expiresAt && parsed.data) {
        return parsed.data;
      }

      sessionStorage.removeItem(cacheKey);
    } catch (e) {
      console.warn(`Cache read error (${cacheKey}):`, e);
    }
    return null;
  }

  saveCachedStatus(cacheKey, data) {
    try {
      let expiresAt = Date.now() + CONFIG.CACHE_FALLBACK_TTL_MS;

      if (typeof data?.expires_at === 'number') {
        const apiExpireMs = data.expires_at > 1e12 ? data.expires_at : data.expires_at * 1000;
        if (apiExpireMs > Date.now()) {
          expiresAt = apiExpireMs;
        }
      } else if (typeof data?.expires_at === 'string') {
        const parsedMs = Date.parse(data.expires_at);
        if (!Number.isNaN(parsedMs) && parsedMs > Date.now()) {
          expiresAt = parsedMs;
        }
      }

      sessionStorage.setItem(cacheKey, JSON.stringify({ data, expiresAt }));
    } catch (e) {
      console.warn(`Cache save error (${cacheKey}):`, e);
    }
  }

  async fetchPlatformStatus(apiUrl, cacheKey, platform) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.API_TIMEOUT_MS);

    try {
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} on ${platform}`);
      }

      const data = await response.json();
      if (typeof data?.online !== 'boolean') {
        throw new Error(`Invalid API schema on ${platform}`);
      }

      this.saveCachedStatus(cacheKey, data);
      return { platform, status: 'ok', data };
    } catch (err) {
      clearTimeout(timeoutId);
      return {
        platform,
        status: 'error',
        error: err.name === 'AbortError' ? 'timeout' : 'network'
      };
    }
  }

  applyCombinedStatus(javaRes, bedrockRes) {
    if (this.checkedTimeEl) {
      this.checkedTimeEl.textContent = this.formatNowTimestamp();
    }
    this.lastRender = { mode: 'combined', javaRes, bedrockRes };
    this.rerender();
  }

  rerender() {
    if (!this.lastRender) return;
    const labels = t('status');

    if (this.lastRender.mode === 'maintenance') {
      this.renderState('maintenance', labels.maintenancePill);
      if (this.playersOnlineEl) this.playersOnlineEl.textContent = '0';
      if (this.javaStatusEl) this.javaStatusEl.textContent = labels.maintenanceNode;
      return;
    }

    if (this.lastRender.mode === 'checking') {
      this.renderState('checking', labels.checking);
      return;
    }

    const { javaRes, bedrockRes } = this.lastRender;
    const javaValid = javaRes?.status === 'ok' && typeof javaRes.data?.online === 'boolean';
    const bedrockValid = bedrockRes?.status === 'ok' && typeof bedrockRes.data?.online === 'boolean';

    const javaOnline = javaValid && javaRes.data.online === true;
    const bedrockOnline = bedrockValid && bedrockRes.data.online === true;

    const javaError = javaRes?.status === 'error' || !javaValid;
    const bedrockError = bedrockRes?.status === 'error' || !bedrockValid;

    if (this.javaStatusEl && this.javaIconEl) {
      if (javaOnline) {
        this.javaStatusEl.textContent = labels.online;
        this.javaIconEl.className = 'node-icon-box online';
      } else if (javaError) {
        this.javaStatusEl.textContent = labels.unable;
        this.javaIconEl.className = 'node-icon-box unable';
      } else {
        this.javaStatusEl.textContent = labels.offline;
        this.javaIconEl.className = 'node-icon-box offline';
      }
    }

    let playersOnline = 0;
    let maxPlayers = 50;

    if (javaOnline && bedrockOnline) {
      playersOnline = Math.max(
        javaRes.data?.players?.online ?? 0,
        bedrockRes.data?.players?.online ?? 0
      );
      maxPlayers = Math.max(
        javaRes.data?.players?.max ?? 0,
        bedrockRes.data?.players?.max ?? 0
      ) || 50;
    } else if (javaOnline) {
      playersOnline = javaRes.data?.players?.online ?? 0;
      maxPlayers = javaRes.data?.players?.max ?? 50;
    } else if (bedrockOnline) {
      playersOnline = bedrockRes.data?.players?.online ?? 0;
      maxPlayers = bedrockRes.data?.players?.max ?? 50;
    }

    if (this.playersOnlineEl) {
      this.playersOnlineEl.textContent = String(playersOnline);
    }
    if (this.playersMaxEl) {
      this.playersMaxEl.textContent = String(maxPlayers);
    }

    if (javaOnline && bedrockOnline) {
      this.renderState('online', labels.online);
    } else if (javaOnline) {
      this.renderState('online', labels.pcOnline);
    } else if (bedrockOnline) {
      this.renderState('online', labels.peOnline);
    } else if (javaError && bedrockError) {
      this.renderState('unable', labels.unableSummary);
    } else if ((javaError && !bedrockOnline) || (bedrockError && !javaOnline)) {
      this.renderState('unable', labels.updating);
    } else {
      this.renderState('offline', labels.offlineSummary);
    }
  }

  renderState(state, text) {
    if (this.dot) {
      this.dot.className = `status-dot ${state}`;
    }
    if (this.text) {
      this.text.textContent = text;
    }
  }
}
