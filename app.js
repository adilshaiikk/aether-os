/**
 * AETHER OS // 2035 AI Command Center
 * Interactive Engine (app.js)
 */

const APP_VERSION = '1.4.0';
const GITHUB_USER = 'adilshaiikk';
const PORTFOLIO_REPOS = [
  'promptbench-lite',
  'prompt-bench',
  'aether-os',
  'neural-viz',
  'signal-rf',
  'babel-translate',
];

const DEFAULT_WIDGET_ORDER = [
  'portfolio',
  'render-monitor',
  'tasks',
  'activity',
  'telemetry',
  'terminal',
];

const STORAGE_KEYS = {
  theme: 'aether.themeAccent',
  widgetOrder: 'aether.widgetOrder',
  widgetExpanded: 'aether.widgetExpanded',
  tasks: 'aether.tasks.v1',
  auditLog: 'aether.auditLog.v1',
  renderUrl: 'aether.renderMonitor.promptbenchLiteUrl',
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch (_) {}
  return null;
}

function buildRepoCardHtml(repo) {
  const date = repo && repo.updated_at ? new Date(repo.updated_at) : null;
  const updatedDate = date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : 'N/A';
  const safeHref = sanitizeHttpUrl(repo && repo.html_url);
  const titleHtml = safeHref
    ? `<a class="repo-name mono" href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(repo.name)}</a>`
    : `<span class="repo-name mono">${escapeHtml(repo && repo.name ? repo.name : 'unknown')}</span>`;
  return `
    <div class="repo-card-top">
      ${titleHtml}
      <span class="status-tag mono">${escapeHtml(repo && repo.language)}</span>
    </div>
    <p class="repo-desc">${escapeHtml(repo && repo.description)}</p>
    <div class="repo-meta mono">
      <span>★ ${Number(repo && repo.stargazers_count) || 0} · ⑂ ${Number(repo && repo.forks_count) || 0}</span>
      <span>Updated: ${escapeHtml(updatedDate)}</span>
    </div>
  `;
}

function formatUtcTime(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function formatUtcClock(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'INVALID DATE // --:--:-- UTC';
  const dateStr = date.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
  const timeStr = formatUtcTime(date);
  return `${dateStr.toUpperCase()} // ${timeStr} UTC`;
}

function getSafeStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (_) {}
  return null;
}

function readJsonStorage(key, fallback, explicitStorage) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch (_) {
    return fallback;
  }
}

function writeJsonStorage(key, value, explicitStorage) {
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch (_) {
    return false;
  }
}

// ============================================================================
// Widget Layout Persistence (Hardened against CSS selector injection)
// ============================================================================
function restoreWidgetState(grid, explicitStorage) {
  if (!grid) return { restoredOrder: [], restoredExpanded: [] };
  const storage = getSafeStorage(explicitStorage);
  if (!storage) return { restoredOrder: [], restoredExpanded: [] };

  const cards = Array.from(grid.querySelectorAll('.widget-card'));
  const cardByWidgetId = new Map();
  cards.forEach((card) => {
    const widgetId = card.dataset && typeof card.dataset.widget === 'string'
      ? card.dataset.widget
      : (typeof card.getAttribute === 'function' ? card.getAttribute('data-widget') : null);
    if (widgetId) cardByWidgetId.set(widgetId, card);
  });

  const restoredOrder = [];
  const restoredExpanded = [];

  try {
    const savedOrder = JSON.parse(storage.getItem(STORAGE_KEYS.widgetOrder) || 'null');
    if (Array.isArray(savedOrder)) {
      savedOrder.forEach((id) => {
        if (typeof id !== 'string') return;
        const card = cardByWidgetId.get(id);
        if (card) {
          grid.appendChild(card);
          restoredOrder.push(id);
        }
      });
    }

    const savedExpanded = JSON.parse(storage.getItem(STORAGE_KEYS.widgetExpanded) || 'null');
    if (Array.isArray(savedExpanded)) {
      savedExpanded.forEach((id) => {
        if (typeof id !== 'string') return;
        const card = cardByWidgetId.get(id);
        if (card) {
          card.classList.add('expanded');
          restoredExpanded.push(id);
        }
      });
    }
  } catch (_) {}

  return { restoredOrder, restoredExpanded };
}

function resetWidgetLayout(grid, explicitStorage) {
  const storage = getSafeStorage(explicitStorage);
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEYS.widgetOrder);
      storage.removeItem(STORAGE_KEYS.widgetExpanded);
      storage.removeItem('aether.collapsedWidgets');
    } catch (_) {}
  }

  if (!grid) return [];

  const cards = Array.from(grid.querySelectorAll('.widget-card'));
  const cardByWidgetId = new Map();
  const extraCards = [];

  cards.forEach((card) => {
    if (card.classList && typeof card.classList.remove === 'function') {
      card.classList.remove('expanded');
    }
    const widgetId = card.dataset && typeof card.dataset.widget === 'string'
      ? card.dataset.widget
      : (typeof card.getAttribute === 'function' ? card.getAttribute('data-widget') : null);
    if (widgetId && DEFAULT_WIDGET_ORDER.includes(widgetId) && !cardByWidgetId.has(widgetId)) {
      cardByWidgetId.set(widgetId, card);
    } else {
      extraCards.push(card);
    }
  });

  const restoredOrder = [];
  DEFAULT_WIDGET_ORDER.forEach((id) => {
    const card = cardByWidgetId.get(id);
    if (card) {
      grid.appendChild(card);
      restoredOrder.push(id);
    }
  });
  extraCards.forEach((card) => grid.appendChild(card));

  return restoredOrder;
}

// ============================================================================
// Audit Log & Project Task CRUD (localStorage)
// ============================================================================
function loadAuditLog(storage) {
  const list = readJsonStorage(STORAGE_KEYS.auditLog, [], storage);
  if (!Array.isArray(list)) return [];
  return list.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
}

function appendAuditLog(entry, storage) {
  const list = loadAuditLog(storage);
  const record = {
    id: entry.id || `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: entry.timestamp || new Date().toISOString(),
    action: String(entry.action || 'ACTION'),
    target: String(entry.target || 'system'),
    detail: String(entry.detail || ''),
  };
  list.unshift(record);
  const bounded = list.slice(0, 100);
  writeJsonStorage(STORAGE_KEYS.auditLog, bounded, storage);
  return record;
}

function clearAuditLogStorage(storage) {
  writeJsonStorage(STORAGE_KEYS.auditLog, [], storage);
}

function loadTasks(storage) {
  const list = readJsonStorage(STORAGE_KEYS.tasks, [], storage);
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item) => item && typeof item === 'object' && !Array.isArray(item) && typeof item.id === 'string' && typeof item.title === 'string'
  );
}

function saveTasks(tasks, storage) {
  writeJsonStorage(STORAGE_KEYS.tasks, Array.isArray(tasks) ? tasks : [], storage);
}

function createTask(input, storage) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Task input must be an object');
  }
  const { title, repo = 'general', priority = 'medium' } = input;
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('Task title is required');
  if (priority !== undefined && !['low', 'medium', 'high'].includes(priority)) {
    throw new Error('Invalid task priority');
  }
  const validPriority = priority || 'medium';
  const cleanRepo = String(repo || 'general').trim() || 'general';
  const now = new Date().toISOString();
  const task = {
    id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle,
    repo: cleanRepo,
    priority: validPriority,
    status: 'todo',
    createdAt: now,
    updatedAt: now,
  };
  const tasks = loadTasks(storage);
  tasks.unshift(task);
  saveTasks(tasks, storage);
  appendAuditLog({ action: 'TASK_CREATE', target: task.repo, detail: `Created task "${task.title}" (${task.priority})` }, storage);
  return task;
}

function updateTask(id, patch, storage) {
  if (!id || typeof id !== 'string') return null;
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new Error('Task patch must be an object');
  }
  if (patch.status !== undefined && !['todo', 'in-progress', 'done'].includes(patch.status)) {
    throw new Error('Invalid task status');
  }
  if (patch.priority !== undefined && !['low', 'medium', 'high'].includes(patch.priority)) {
    throw new Error('Invalid task priority');
  }
  if (patch.title !== undefined && !String(patch.title).trim()) {
    throw new Error('Task title cannot be empty');
  }
  const tasks = loadTasks(storage);
  const idx = tasks.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  const current = tasks[idx];
  const nextStatus = patch.status !== undefined ? patch.status : current.status;
  const nextPriority = patch.priority !== undefined ? patch.priority : current.priority;
  const nextTitle = patch.title !== undefined ? String(patch.title).trim() : current.title;
  const nextRepo = patch.repo !== undefined ? String(patch.repo).trim() || current.repo : current.repo;
  const updated = {
    ...current,
    title: nextTitle,
    repo: nextRepo,
    priority: nextPriority,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
  tasks[idx] = updated;
  saveTasks(tasks, storage);
  appendAuditLog({ action: 'TASK_UPDATE', target: updated.repo, detail: `Updated "${updated.title}" -> ${updated.status}` }, storage);
  return updated;
}

function deleteTask(id, storage) {
  const tasks = loadTasks(storage);
  const target = tasks.find((t) => t.id === id);
  if (!target) return false;
  const next = tasks.filter((t) => t.id !== id);
  saveTasks(next, storage);
  appendAuditLog({ action: 'TASK_DELETE', target: target.repo, detail: `Deleted task "${target.title}"` }, storage);
  return true;
}

function clearCompletedTasks(storage) {
  const tasks = loadTasks(storage);
  const remaining = tasks.filter((t) => t.status !== 'done');
  const removedCount = tasks.length - remaining.length;
  saveTasks(remaining, storage);
  if (removedCount > 0) {
    appendAuditLog({ action: 'TASK_CLEAR_DONE', target: 'tasks', detail: `Cleared ${removedCount} completed task(s)` }, storage);
  }
  return removedCount;
}

// ============================================================================
// HTTP Timeout + GitHub Portfolio & Events Client (ETag / Memory Cache + Rate Limit)
// ============================================================================
async function fetchWithTimeout(url, options = {}, timeoutMs = 10000, fetchImpl = typeof fetch !== 'undefined' ? fetch : null) {
  if (!fetchImpl) throw new Error('Fetch API is unavailable');
  const controller = new AbortController();
  const externalSignal = options.signal;
  let onExternalAbort = null;

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      onExternalAbort = () => controller.abort();
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const fetchOpts = { ...options, signal: controller.signal };
    delete fetchOpts.parseBody;
    const res = await fetchImpl(url, fetchOpts);
    if (typeof options.parseBody === 'function') {
      const abortPromise = new Promise((_, reject) => {
        const makeAbortErr = () => {
          const e = new Error('Aborted');
          e.name = 'AbortError';
          return e;
        };
        if (controller.signal.aborted) {
          reject(makeAbortErr());
        } else {
          controller.signal.addEventListener('abort', () => reject(makeAbortErr()), { once: true });
        }
      });
      return await Promise.race([options.parseBody(res), abortPromise]);
    }
    return res;
  } catch (err) {
    if (err && err.name === 'AbortError' && (!externalSignal || !externalSignal.aborted)) {
      const timeoutErr = new Error(`Request timed out after ${timeoutMs}ms`);
      timeoutErr.name = 'TimeoutError';
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal && onExternalAbort) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

function safeIsoDate(input) {
  if (input === null || input === undefined || input === '') return null;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return d.toISOString();
  } catch (_) {
    return null;
  }
}

function toFiniteInt(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : fallback;
}

function checkGithubRateLimit(res) {
  const remaining = res.headers && typeof res.headers.get === 'function' ? res.headers.get('x-ratelimit-remaining') : null;
  if (res.status === 429 || (!res.ok && (res.status === 403 || remaining === '0'))) {
    const resetHeader = res.headers && typeof res.headers.get === 'function' ? res.headers.get('x-ratelimit-reset') : null;
    let resetAt = 'later';
    if (resetHeader !== null && String(resetHeader).trim() !== '') {
      const resetSec = Number(resetHeader);
      if (Number.isFinite(resetSec) && resetSec > 0) {
        const iso = safeIsoDate(resetSec * 1000);
        if (iso) resetAt = iso;
      }
    }
    const err = new Error(`GitHub API rate limit exceeded (resets at ${resetAt})`);
    err.isRateLimit = true;
    throw err;
  }
}

function normalizePortfolioRepos(rawRepos) {
  const byName = new Map();
  if (Array.isArray(rawRepos)) {
    rawRepos.forEach((repo) => {
      if (repo && repo.name) byName.set(String(repo.name).toLowerCase(), repo);
    });
  }
  return PORTFOLIO_REPOS.map((repoName) => {
    const found = byName.get(repoName.toLowerCase());
    if (!found) {
      return {
        name: repoName,
        html_url: `https://github.com/${GITHUB_USER}/${repoName}`,
        description: 'Repository metadata unavailable in listing.',
        language: 'N/A',
        stargazers_count: 0,
        forks_count: 0,
        open_issues_count: 0,
        updated_at: null,
        missing: true,
      };
    }
    return {
      name: found.name,
      html_url: sanitizeHttpUrl(found.html_url) || `https://github.com/${GITHUB_USER}/${encodeURIComponent(found.name)}`,
      description: found.description || 'No description provided.',
      language: found.language || 'Unknown',
      stargazers_count: toFiniteInt(found.stargazers_count),
      forks_count: toFiniteInt(found.forks_count),
      open_issues_count: toFiniteInt(found.open_issues_count),
      updated_at: safeIsoDate(found.updated_at),
      missing: false,
    };
  });
}

function createGithubClient({
  fetchImpl = typeof fetch !== 'undefined' ? fetch : null,
  timeoutMs = 10000,
  cacheTtlMs = 60000,
  nowFn = () => Date.now(),
} = {}) {
  const cache = {
    repos: { data: null, etag: null, fetchedAt: 0 },
    events: { data: null, etag: null, fetchedAt: 0 },
  };

  async function fetchCached(key, url, transform, { forceRefresh = false, signal } = {}) {
    const entry = cache[key];
    const now = nowFn();

    if (!forceRefresh && entry.data && now - entry.fetchedAt < cacheTtlMs) {
      return {
        data: entry.data,
        source: 'memory-cache',
        etag: entry.etag,
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
      };
    }

    const headers = { Accept: 'application/vnd.github+json' };
    if (entry.etag) {
      headers['If-None-Match'] = entry.etag;
    }

    const parsed = await fetchWithTimeout(
      url,
      {
        headers,
        signal,
        parseBody: async (res) => {
          if (res.status === 304 && entry.data) {
            return { notModified: true, res };
          }
          checkGithubRateLimit(res);
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const json = await res.json();
          return { notModified: false, res, json };
        },
      },
      timeoutMs,
      fetchImpl
    );

    if (parsed.notModified) {
      entry.fetchedAt = now;
      return {
        data: entry.data,
        source: 'etag-304',
        etag: entry.etag,
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
      };
    }

    const transformed = transform(parsed.json);
    const nextEtag = parsed.res.headers && typeof parsed.res.headers.get === 'function' ? parsed.res.headers.get('etag') : null;

    entry.data = transformed;
    entry.etag = nextEtag || entry.etag;
    entry.fetchedAt = now;

    return {
      data: transformed,
      source: 'live',
      etag: entry.etag,
      fetchedAt: new Date(entry.fetchedAt).toISOString(),
    };
  }

  async function fetchPortfolio(options = {}) {
    const url = `https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=updated`;
    const result = await fetchCached('repos', url, normalizePortfolioRepos, options);

    // If any of the 6 target repos was missing from the user listing (e.g. fork/pagination), attempt direct fetch
    const missing = result.data.filter((r) => r.missing);
    if (missing.length > 0 && result.source === 'live') {
      const recovered = await Promise.all(
        missing.map(async (item) => {
          try {
            const singleUrl = `https://api.github.com/repos/${GITHUB_USER}/${encodeURIComponent(item.name)}`;
            const json = await fetchWithTimeout(
              singleUrl,
              {
                headers: { Accept: 'application/vnd.github+json' },
                signal: options.signal,
                parseBody: async (res) => {
                  checkGithubRateLimit(res);
                  if (!res.ok) return null;
                  return await res.json();
                },
              },
              timeoutMs,
              fetchImpl
            );
            if (!json) return item;
            return normalizePortfolioRepos([json]).find((r) => r.name.toLowerCase() === item.name.toLowerCase()) || item;
          } catch (err) {
            if (err && err.isRateLimit) throw err;
            return item;
          }
        })
      );
      const recoveredMap = new Map(recovered.map((r) => [r.name.toLowerCase(), r]));
      result.data = result.data.map((r) => recoveredMap.get(r.name.toLowerCase()) || r);
      cache.repos.data = result.data;
    }

    return result;
  }

  async function fetchEvents(options = {}) {
    const url = `https://api.github.com/users/${GITHUB_USER}/events/public?per_page=15`;
    return fetchCached('events', url, (events) => {
      if (!Array.isArray(events)) return [];
      return events.map((ev) => ({
        id: ev.id || `gh_${Math.random().toString(36).slice(2)}`,
        type: ev.type || 'Event',
        repo: ev.repo && ev.repo.name ? ev.repo.name : `${GITHUB_USER}/unknown`,
        createdAt: ev.created_at || new Date().toISOString(),
        summary: formatGithubEventSummary(ev),
      }));
    }, options);
  }

  return { fetchPortfolio, fetchEvents, _cache: cache };
}

function formatGithubEventSummary(ev) {
  const repo = ev && ev.repo && ev.repo.name ? ev.repo.name : 'repo';
  const type = ev && ev.type ? ev.type : 'Event';
  if (type === 'PushEvent') {
    const commits = ev.payload && Array.isArray(ev.payload.commits) ? ev.payload.commits.length : 0;
    return `Push to ${repo} (${commits} commit${commits === 1 ? '' : 's'})`;
  }
  if (type === 'CreateEvent') {
    const refType = ev.payload && ev.payload.ref_type ? ev.payload.ref_type : 'ref';
    return `Created ${refType} on ${repo}`;
  }
  if (type === 'PullRequestEvent') {
    const action = ev.payload && ev.payload.action ? ev.payload.action : 'updated';
    return `PR ${action} in ${repo}`;
  }
  if (type === 'IssuesEvent') {
    const action = ev.payload && ev.payload.action ? ev.payload.action : 'updated';
    return `Issue ${action} in ${repo}`;
  }
  return `${type} on ${repo}`;
}

// ============================================================================
// Render Monitor (Strictly scoped to PromptBench Lite)
// ============================================================================
function validatePromptBenchLiteUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: false, reason: 'Empty URL' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, reason: 'URL must use https://' };
    }
    if (parsed.username || parsed.password) {
      return { valid: false, reason: 'Embedded credentials are not allowed' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return { valid: false, reason: 'Private, loopback, and link-local hosts are not allowed' };
    }
    if (!host.endsWith('.onrender.com') || host.length <= '.onrender.com'.length || host.includes('..')) {
      return { valid: false, reason: 'Host must be an approved *.onrender.com HTTPS endpoint' };
    }
    return { valid: true, url: parsed.toString() };
  } catch (_) {
    return { valid: false, reason: 'Invalid URL format' };
  }
}

async function checkPromptBenchLiteHealth(rawUrl, { fetchImpl = typeof fetch !== 'undefined' ? fetch : null, timeoutMs = 8000, signal } = {}) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return {
      service: 'PromptBench Lite',
      configured: false,
      healthy: false,
      statusCode: null,
      statusText: 'Not configured',
      latencyMs: null,
      checkedAt: null,
    };
  }

  const validation = validatePromptBenchLiteUrl(trimmed);
  if (!validation.valid) {
    return {
      service: 'PromptBench Lite',
      configured: true,
      healthy: false,
      statusCode: null,
      statusText: `Invalid URL: ${validation.reason}`,
      latencyMs: null,
      checkedAt: new Date().toISOString(),
    };
  }

  const start = Date.now();
  try {
    const status = await fetchWithTimeout(
      validation.url,
      {
        method: 'GET',
        cache: 'no-store',
        signal,
        parseBody: async (res) => {
          if (typeof res.text === 'function') {
            await res.text().catch(() => '');
          }
          return res.status;
        },
      },
      timeoutMs,
      fetchImpl
    );
    const latencyMs = Date.now() - start;
    const isHealthy = status === 200;
    return {
      service: 'PromptBench Lite',
      configured: true,
      healthy: isHealthy,
      statusCode: status,
      statusText: isHealthy ? 'HEALTHY (HTTP 200)' : `UNHEALTHY (HTTP ${status})`,
      latencyMs,
      checkedAt: new Date().toISOString(),
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    return {
      service: 'PromptBench Lite',
      configured: true,
      healthy: false,
      statusCode: null,
      statusText: `UNREACHABLE (${err && err.message ? err.message : 'Network/CORS error'})`,
      latencyMs,
      checkedAt: new Date().toISOString(),
    };
  }
}

// ============================================================================
// Browser Runtime Bootstrap
// ============================================================================
if (typeof document !== 'undefined') {
  (() => {
    'use strict';

    const state = {
      orbMode: 'idle',
      themeAccent: 'cyan',
      simulatedDemo: false,
      simIntervals: { feed: null, telemetry: null },
      cmdOpen: false,
      helpOpen: false,
      confirmOpen: false,
      confirmCallback: null,
      cmdSelectedIndex: 0,
      terminalHistory: [],
      terminalHistoryIndex: -1,
      taskFilter: 'all',
      githubEvents: [],
      transientFeed: [],
      particles: [],
      mouse: { x: null, y: null, radius: 140 },
    };

    const githubClient = createGithubClient();

    // --- 1. Particle Background ---
    function initParticles() {
      const canvas = document.getElementById('particle-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let width = (canvas.width = window.innerWidth);
      let height = (canvas.height = window.innerHeight);

      const PARTICLE_COUNT = Math.min(90, Math.floor((width * height) / 16000));
      const MAX_DIST = 130;

      function createParticle() {
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.45,
          vy: (Math.random() - 0.5) * 0.45,
          size: Math.random() * 1.8 + 0.6,
          alpha: Math.random() * 0.5 + 0.25,
        };
      }

      state.particles = Array.from({ length: PARTICLE_COUNT }, createParticle);

      window.addEventListener('resize', () => {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
      });

      window.addEventListener('mousemove', (e) => {
        state.mouse.x = e.clientX;
        state.mouse.y = e.clientY;
      });

      window.addEventListener('mouseleave', () => {
        state.mouse.x = null;
        state.mouse.y = null;
      });

      function animate() {
        ctx.clearRect(0, 0, width, height);

        const themeRgbMap = {
          cyan: { primary: '0, 240, 255', secondary: '139, 92, 246' },
          violet: { primary: '139, 92, 246', secondary: '0, 240, 255' },
          emerald: { primary: '16, 185, 129', secondary: '0, 240, 255' },
        };
        const { primary: primaryRgb, secondary: secondaryRgb } = themeRgbMap[state.themeAccent] || themeRgbMap.cyan;

        for (let i = 0; i < state.particles.length; i++) {
          const p = state.particles[i];
          p.x += p.vx;
          p.y += p.vy;

          if (p.x < 0 || p.x > width) p.vx *= -1;
          if (p.y < 0 || p.y > height) p.vy *= -1;

          if (state.mouse.x !== null && state.mouse.y !== null) {
            const dx = p.x - state.mouse.x;
            const dy = p.y - state.mouse.y;
            const dist = Math.hypot(dx, dy);
            if (dist < state.mouse.radius && dist > 0) {
              const force = (state.mouse.radius - dist) / state.mouse.radius;
              p.x += (dx / dist) * force * 1.2;
              p.y += (dy / dist) * force * 1.2;
            }
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${primaryRgb}, ${p.alpha})`;
          ctx.fill();

          for (let j = i + 1; j < state.particles.length; j++) {
            const p2 = state.particles[j];
            const dx = p.x - p2.x;
            const dy = p.y - p2.y;
            const dist = Math.hypot(dx, dy);

            if (dist < MAX_DIST) {
              const lineAlpha = (1 - dist / MAX_DIST) * 0.18;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.strokeStyle = `rgba(${secondaryRgb}, ${lineAlpha})`;
              ctx.lineWidth = 0.7;
              ctx.stroke();
            }
          }
        }

        requestAnimationFrame(animate);
      }

      requestAnimationFrame(animate);
    }

    // --- 2. Live UTC Clock ---
    function initClock() {
      const clockEl = document.getElementById('sys-clock');
      if (!clockEl) return;

      function updateClock() {
        clockEl.textContent = formatUtcClock(new Date());
      }

      updateClock();
      setInterval(updateClock, 1000);
    }

    // --- 3. Activity & Audit Timeline ---
    function pushActivity(message, level = 'info', timestamp = new Date()) {
      const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
      const iso = Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
      state.transientFeed.unshift({
        ts: Date.parse(iso) || Date.now(),
        timestamp: iso,
        level,
        text: String(message || ''),
      });
      if (state.transientFeed.length > 20) {
        state.transientFeed.length = 20;
      }
      renderActivityTimeline();
    }

    function renderActivityTimeline() {
      const feed = document.getElementById('activity-feed');
      if (!feed) return;
      feed.innerHTML = '';

      const auditItems = loadAuditLog().map((a) => ({
        ts: Date.parse(a.timestamp) || 0,
        timestamp: a.timestamp,
        level: 'audit',
        text: `[AUDIT] ${a.action} (${a.target}): ${a.detail}`,
      }));

      const ghItems = (state.githubEvents || []).map((ev) => ({
        ts: Date.parse(ev.createdAt) || 0,
        timestamp: ev.createdAt,
        level: 'github',
        text: `[GITHUB] ${ev.summary}`,
      }));

      const combined = [...auditItems, ...ghItems, ...state.transientFeed]
        .sort((a, b) => b.ts - a.ts)
        .slice(0, 30);

      if (combined.length === 0) {
        const li = document.createElement('li');
        li.className = 'activity-item activity-info';
        const span = document.createElement('span');
        span.textContent = 'No audit or GitHub activity recorded yet. Refresh events or create a task.';
        li.appendChild(span);
        feed.appendChild(li);
        return;
      }

      combined.forEach((entry) => {
        const li = document.createElement('li');
        li.className = `activity-item activity-${entry.level}`;

        const msgSpan = document.createElement('span');
        msgSpan.className = 'activity-msg';
        msgSpan.textContent = entry.text;

        const timeSpan = document.createElement('span');
        timeSpan.className = 'activity-time';
        timeSpan.textContent = `${formatUtcTime(entry.timestamp)} UTC`;

        li.appendChild(msgSpan);
        li.appendChild(timeSpan);
        feed.appendChild(li);
      });
    }

    // --- 4. Isolated [SIMULATED DEMO] Telemetry & Ambient Feed ---
    function setSimulatedDemo(enabled) {
      state.simulatedDemo = Boolean(enabled);

      if (state.simIntervals.feed) {
        clearInterval(state.simIntervals.feed);
        state.simIntervals.feed = null;
      }
      if (state.simIntervals.telemetry) {
        clearInterval(state.simIntervals.telemetry);
        state.simIntervals.telemetry = null;
      }

      const toggleBtn = document.getElementById('sim-demo-toggle');
      const corePill = document.getElementById('core-status-pill');
      const badge = document.getElementById('telemetry-demo-badge');
      const notice = document.getElementById('telemetry-notice');

      const loadEl = document.getElementById('metric-load');
      const loadBar = document.getElementById('metric-load-bar');
      const cohEl = document.getElementById('metric-coherence');
      const cohBar = document.getElementById('metric-coherence-bar');
      const nodesEl = document.getElementById('metric-nodes');
      const tpEl = document.getElementById('metric-throughput');
      const tempEl = document.getElementById('metric-temp');

      if (toggleBtn) {
        toggleBtn.textContent = `[SIMULATED DEMO]: ${state.simulatedDemo ? 'ON' : 'OFF'}`;
        toggleBtn.setAttribute('aria-pressed', String(state.simulatedDemo));
        toggleBtn.classList.toggle('active', state.simulatedDemo);
      }
      if (corePill) {
        corePill.textContent = state.simulatedDemo ? '[SIMULATED DEMO] TELEMETRY ACTIVE' : 'TELEMETRY: IDLE';
        corePill.classList.toggle('online', state.simulatedDemo);
      }
      if (badge) {
        badge.textContent = `[SIMULATED DEMO]: ${state.simulatedDemo ? 'ON' : 'OFF'}`;
      }

      if (!state.simulatedDemo) {
        state.transientFeed = state.transientFeed.filter((item) => !item.text.startsWith('[SIMULATED DEMO]'));
        if (notice) notice.innerHTML = 'Simulated telemetry is disabled. Enable <strong>[SIMULATED DEMO]</strong> in the top bar to preview local demo metrics.';
        if (loadEl) loadEl.textContent = '—';
        if (loadBar) loadBar.style.width = '0%';
        if (cohEl) cohEl.textContent = '—';
        if (cohBar) cohBar.style.width = '0%';
        if (nodesEl) nodesEl.textContent = '—';
        if (tpEl) tpEl.textContent = '—';
        if (tempEl) tempEl.textContent = '—';
        renderActivityTimeline();
        return;
      }

      if (notice) notice.innerHTML = '<strong>[SIMULATED DEMO]</strong> Displaying synthetic local placeholder values (not real hardware telemetry).';

      const updateSimMetrics = () => {
        const load = (35 + Math.random() * 25).toFixed(1);
        const coh = (98.5 + Math.random() * 1.4).toFixed(1);
        if (loadEl) loadEl.textContent = `${load}%`;
        if (loadBar) loadBar.style.width = `${load}%`;
        if (cohEl) cohEl.textContent = `${coh}%`;
        if (cohBar) cohBar.style.width = `${coh}%`;
        if (nodesEl) nodesEl.textContent = '1,024 (SIM)';
        if (tpEl) tpEl.textContent = `${(78 + Math.random() * 12).toFixed(1)} TB/s (SIM)`;
        if (tempEl) tempEl.textContent = `${(11.8 + Math.random() * 1.5).toFixed(1)} mK (SIM)`;
      };

      const ambientEvents = [
        '[SIMULATED DEMO] Neural mesh pulse generated locally',
        '[SIMULATED DEMO] Synthetic coherence check completed',
        '[SIMULATED DEMO] Local ambient demo tick',
      ];

      updateSimMetrics();
      pushActivity('[SIMULATED DEMO] Ambient demo feed enabled', 'info');

      state.simIntervals.telemetry = setInterval(updateSimMetrics, 4000);
      state.simIntervals.feed = setInterval(() => {
        if (!state.simulatedDemo) return;
        const msg = ambientEvents[Math.floor(Math.random() * ambientEvents.length)];
        pushActivity(msg, 'info');
      }, 9000);
    }

    function initSimulatedDemoToggle() {
      setSimulatedDemo(false);
      document.getElementById('sim-demo-toggle')?.addEventListener('click', () => {
        const next = !state.simulatedDemo;
        setSimulatedDemo(next);
        appendAuditLog({
          action: 'SIM_DEMO_TOGGLE',
          target: 'telemetry',
          detail: `[SIMULATED DEMO] switched ${next ? 'ON' : 'OFF'}`,
        });
        renderActivityTimeline();
      });
    }

    // --- 5. AI Orb (Labeled Not Configured (No Backend)) ---
    function setOrbState(mode) {
      const orb = document.getElementById('ai-orb');
      const validModes = ['idle', 'listening', 'thinking', 'speaking'];
      const nextMode = validModes.includes(mode) ? mode : 'idle';
      state.orbMode = nextMode;

      if (orb) {
        orb.dataset.state = nextMode;
        validModes.forEach((m) => orb.classList.remove(`orb-${m}`));
        orb.classList.add(`orb-${nextMode}`);
      }

      const statusLabel = document.getElementById('orb-status');
      if (statusLabel) {
        statusLabel.textContent = 'Not Configured (No Backend)';
      }

      pushActivity(`AI Orb visual state -> ${nextMode.toUpperCase()} (Not Configured (No Backend))`, 'info');
    }

    function initOrb() {
      const orb = document.getElementById('ai-orb');
      if (!orb) return;

      const statusLabel = document.getElementById('orb-status');
      if (statusLabel) statusLabel.textContent = 'Not Configured (No Backend)';
      orb.dataset.state = 'idle';

      const cycleOrb = () => {
        const cycle = ['idle', 'listening', 'thinking', 'speaking'];
        const next = cycle[(cycle.indexOf(state.orbMode) + 1) % cycle.length];
        setOrbState(next);
      };

      orb.addEventListener('click', cycleOrb);
      orb.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          cycleOrb();
        }
      });
    }

    // --- 6. Theme Accent Switcher ---
    const THEME_ORDER = ['cyan', 'violet', 'emerald'];

    function applyTheme(nextTheme, silent = false) {
      const theme = THEME_ORDER.includes(nextTheme) ? nextTheme : 'cyan';
      state.themeAccent = theme;
      document.documentElement.dataset.theme = theme;

      const paletteMap = {
        cyan: { primary: '#00f0ff', secondary: '#8b5cf6' },
        violet: { primary: '#8b5cf6', secondary: '#00f0ff' },
        emerald: { primary: '#10b981', secondary: '#00f0ff' },
      };
      const colors = paletteMap[theme];
      document.documentElement.style.setProperty('--accent-primary', colors.primary);
      document.documentElement.style.setProperty('--accent-secondary', colors.secondary);

      document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.themeBtn === theme);
      });

      try {
        localStorage.setItem(STORAGE_KEYS.theme, theme);
      } catch (_) {}

      if (!silent) {
        appendAuditLog({ action: 'THEME_CHANGE', target: 'ui', detail: `Switched accent theme to ${theme}` });
        renderActivityTimeline();
      }
    }

    function toggleTheme(forceTheme) {
      if (forceTheme) {
        applyTheme(forceTheme);
        return;
      }
      const idx = THEME_ORDER.indexOf(state.themeAccent);
      const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      applyTheme(next);
    }

    function initThemeSwitcher() {
      let saved = 'cyan';
      try {
        saved = localStorage.getItem(STORAGE_KEYS.theme) || 'cyan';
      } catch (_) {}
      applyTheme(saved, true);

      document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          applyTheme(btn.dataset.themeBtn);
        });
      });
    }

    // --- 7. Confirmation Modal ---
    function openConfirmModal({ title = 'CONFIRM ACTION', message = 'Are you sure?', confirmLabel = 'Confirm', onConfirm }) {
      const modal = document.getElementById('confirm-modal');
      const titleEl = document.getElementById('confirm-title');
      const msgEl = document.getElementById('confirm-message');
      const acceptBtn = document.getElementById('confirm-accept');
      if (!modal || !onConfirm) return;

      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.textContent = message;
      if (acceptBtn) acceptBtn.textContent = confirmLabel;

      state.confirmCallback = onConfirm;
      state.confirmOpen = true;
      modal.classList.remove('hidden');
      modal.setAttribute('aria-hidden', 'false');
    }

    function closeConfirmModal() {
      const modal = document.getElementById('confirm-modal');
      if (!modal) return;
      state.confirmOpen = false;
      state.confirmCallback = null;
      modal.classList.add('hidden');
      modal.setAttribute('aria-hidden', 'true');
    }

    function initConfirmModal() {
      document.getElementById('confirm-cancel')?.addEventListener('click', closeConfirmModal);
      document.getElementById('confirm-close')?.addEventListener('click', closeConfirmModal);
      document.getElementById('confirm-backdrop')?.addEventListener('click', closeConfirmModal);
      document.getElementById('confirm-accept')?.addEventListener('click', () => {
        const cb = state.confirmCallback;
        closeConfirmModal();
        if (typeof cb === 'function') cb();
      });
    }

    // --- 8. GitHub Portfolio Overview & Events ---
    let activePortfolioController = null;
    let inFlightPortfolioPromise = null;

    function fetchPortfolioDeduped(forceRefresh = false) {
      if (!forceRefresh && inFlightPortfolioPromise) {
        return inFlightPortfolioPromise;
      }
      if (activePortfolioController) {
        activePortfolioController.abort();
      }
      const controller = new AbortController();
      activePortfolioController = controller;
      const promise = githubClient
        .fetchPortfolio({ forceRefresh, signal: controller.signal })
        .finally(() => {
          if (inFlightPortfolioPromise === promise) {
            inFlightPortfolioPromise = null;
          }
          if (activePortfolioController === controller) {
            activePortfolioController = null;
          }
        });
      inFlightPortfolioPromise = promise;
      return promise;
    }

    function renderPortfolio(result) {
      const grid = document.getElementById('portfolio-grid');
      const summary = document.getElementById('portfolio-summary');
      const statusBadge = document.getElementById('portfolio-status');
      if (!grid) return;

      const repos = result.data || [];
      const loadedCount = repos.filter((r) => !r.missing).length;
      const totalStars = repos.reduce((acc, r) => acc + toFiniteInt(r.stargazers_count), 0);

      if (statusBadge) {
        if (loadedCount === 0) {
          statusBadge.textContent = '[MISSING]';
          statusBadge.className = 'status-tag mono warn';
        } else if (result.source === 'live') {
          statusBadge.textContent = '[LIVE]';
          statusBadge.className = 'status-tag mono live';
        } else {
          statusBadge.textContent = `[CACHE: ${result.source}]`;
          statusBadge.className = 'status-tag mono live';
        }
      }

      if (summary) {
        summary.innerHTML = `
          <span>Repos: ${loadedCount} / ${PORTFOLIO_REPOS.length}</span>
          <span>Total Stars: ★ ${totalStars}</span>
          <span>Fetched: ${escapeHtml(formatUtcTime(result.fetchedAt))} UTC (${escapeHtml(result.source)})</span>
        `;
      }

      grid.innerHTML = '';
      repos.forEach((repo) => {
        const card = document.createElement('article');
        card.className = 'repo-card';
        card.innerHTML = buildRepoCardHtml(repo);
        grid.appendChild(card);
      });
    }

    async function refreshPortfolioGui(forceRefresh = false) {
      const statusBadge = document.getElementById('portfolio-status');
      if (statusBadge) {
        statusBadge.textContent = 'FETCHING...';
        statusBadge.className = 'status-tag mono warn';
      }
      try {
        const result = await fetchPortfolioDeduped(forceRefresh);
        renderPortfolio(result);
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        const grid = document.getElementById('portfolio-grid');
        const hasDisplayedCards = grid && grid.querySelector('.repo-card');
        if (statusBadge) {
          statusBadge.textContent = hasDisplayedCards ? 'CACHE (REFRESH FAILED)' : 'ERROR';
          statusBadge.className = 'status-tag mono error';
        }
        if (grid && !hasDisplayedCards) {
          const msg = document.createElement('div');
          msg.className = 'empty-state mono';
          msg.textContent = `Portfolio fetch failed: ${err.message}`;
          grid.innerHTML = '';
          grid.appendChild(msg);
        }
      }
    }

    async function refreshEventsGui(forceRefresh = false) {
      try {
        const result = await githubClient.fetchEvents({ forceRefresh });
        state.githubEvents = result.data || [];
        renderActivityTimeline();
      } catch (err) {
        pushActivity(`GitHub events unavailable: ${err.message}`, 'error');
      }
    }

    function initPortfolioWidget() {
      document.getElementById('portfolio-refresh-btn')?.addEventListener('click', () => refreshPortfolioGui(true));
      document.getElementById('timeline-refresh-btn')?.addEventListener('click', () => refreshEventsGui(true));
      document.getElementById('audit-export-btn')?.addEventListener('click', () => {
        const entries = loadAuditLog();
        const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `aether-audit-log-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        appendAuditLog({ action: 'AUDIT_EXPORT', target: 'audit-log', detail: `Exported ${entries.length} audit entry(s)` });
        renderActivityTimeline();
      });
      document.getElementById('audit-clear-btn')?.addEventListener('click', () => {
        openConfirmModal({
          title: 'CLEAR AUDIT LOG',
          message: 'This will permanently clear all local audit entries from browser storage. Proceed?',
          confirmLabel: 'Clear Audit Log',
          onConfirm: () => {
            clearAuditLogStorage();
            renderActivityTimeline();
          },
        });
      });
      refreshPortfolioGui(false);
      refreshEventsGui(false);
    }

    // --- 9. Render Monitor (PromptBench Lite) ---
    function renderMonitorUi(result, urlValue) {
      const badge = document.getElementById('render-status-badge');
      const endpointVal = document.getElementById('render-endpoint-val');
      const healthVal = document.getElementById('render-health-val');
      const checkedVal = document.getElementById('render-checked-val');

      if (!result || !result.configured) {
        if (badge) {
          badge.textContent = 'Not configured';
          badge.className = 'status-tag mono';
        }
        if (endpointVal) endpointVal.textContent = 'Not configured';
        if (healthVal) healthVal.textContent = 'Not configured';
        if (checkedVal) checkedVal.textContent = '—';
        return;
      }

      if (endpointVal) endpointVal.textContent = urlValue || 'Configured';
      if (healthVal) {
        healthVal.textContent = result.latencyMs !== null
          ? `${result.statusText} · ${result.latencyMs}ms`
          : result.statusText;
      }
      if (checkedVal) {
        checkedVal.textContent = result.checkedAt ? `${formatUtcTime(result.checkedAt)} UTC` : '—';
      }
      if (badge) {
        badge.textContent = result.healthy ? 'HEALTHY (200)' : 'UNHEALTHY / CHECK FAILED';
        badge.className = `status-tag mono ${result.healthy ? 'live' : 'error'}`;
      }
    }

    let activeRenderController = null;
    let inFlightRenderPromise = null;

    async function runPromptBenchLiteCheck(url) {
      if (inFlightRenderPromise) {
        if (activeRenderController) activeRenderController.abort();
      }
      const controller = new AbortController();
      activeRenderController = controller;
      const badge = document.getElementById('render-status-badge');
      if (url && badge) {
        badge.textContent = 'CHECKING...';
        badge.className = 'status-tag mono warn';
      }
      const promise = checkPromptBenchLiteHealth(url, { signal: controller.signal }).finally(() => {
        if (inFlightRenderPromise === promise) inFlightRenderPromise = null;
        if (activeRenderController === controller) activeRenderController = null;
      });
      inFlightRenderPromise = promise;
      try {
        const result = await promise;
        renderMonitorUi(result, url);
        return result;
      } catch (err) {
        if (err && err.name === 'AbortError') return null;
        throw err;
      }
    }

    function initRenderMonitor() {
      const form = document.getElementById('render-config-form');
      const input = document.getElementById('render-url-input');
      const clearBtn = document.getElementById('render-clear-btn');

      let savedUrl = '';
      try {
        savedUrl = localStorage.getItem(STORAGE_KEYS.renderUrl) || '';
      } catch (_) {}

      if (input && savedUrl) input.value = savedUrl;
      if (savedUrl) {
        runPromptBenchLiteCheck(savedUrl);
      } else {
        renderMonitorUi({ configured: false }, '');
      }

      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const raw = input ? input.value.trim() : '';
        if (!raw) return;
        const validation = validatePromptBenchLiteUrl(raw);
        if (!validation.valid) {
          renderMonitorUi({ configured: true, healthy: false, statusText: `Invalid URL: ${validation.reason}`, latencyMs: null, checkedAt: new Date().toISOString() }, raw);
          return;
        }
        try {
          localStorage.setItem(STORAGE_KEYS.renderUrl, validation.url);
        } catch (_) {}
        appendAuditLog({ action: 'RENDER_URL_SET', target: 'promptbench-lite', detail: `Configured Render monitor URL: ${validation.url}` });
        renderActivityTimeline();
        await runPromptBenchLiteCheck(validation.url);
      });

      clearBtn?.addEventListener('click', () => {
        openConfirmModal({
          title: 'CLEAR RENDER MONITOR',
          message: 'Remove the saved PromptBench Lite Render URL and reset status to Not configured?',
          confirmLabel: 'Reset Monitor',
          onConfirm: () => {
            try {
              localStorage.removeItem(STORAGE_KEYS.renderUrl);
            } catch (_) {}
            if (input) input.value = '';
            renderMonitorUi({ configured: false }, '');
            appendAuditLog({ action: 'RENDER_URL_CLEAR', target: 'promptbench-lite', detail: 'Cleared Render monitor endpoint' });
            renderActivityTimeline();
          },
        });
      });
    }

    // --- 10. Project Tasks UI (localStorage CRUD) ---
    function renderTasks() {
      const listEl = document.getElementById('task-list');
      const countEl = document.getElementById('tasks-count');
      if (!listEl) return;

      const allTasks = loadTasks();
      const filtered = state.taskFilter === 'all'
        ? allTasks
        : allTasks.filter((t) => t.status === state.taskFilter);

      if (countEl) countEl.textContent = `${allTasks.length} task${allTasks.length === 1 ? '' : 's'}`;

      listEl.innerHTML = '';
      if (filtered.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'empty-state';
        empty.textContent = 'No tasks matching this filter.';
        listEl.appendChild(empty);
        return;
      }

      filtered.forEach((task) => {
        const li = document.createElement('li');
        li.className = 'task-item';

        const main = document.createElement('div');
        main.className = 'task-main';

        const titleSpan = document.createElement('span');
        titleSpan.className = `task-title-text${task.status === 'done' ? ' done' : ''}`;
        titleSpan.textContent = task.title;

        const meta = document.createElement('div');
        meta.className = 'task-meta';
        meta.textContent = `${task.repo} · ${task.priority.toUpperCase()} · ${task.status}`;

        main.appendChild(titleSpan);
        main.appendChild(meta);

        const actions = document.createElement('div');
        actions.className = 'task-actions';

        const cycleBtn = document.createElement('button');
        cycleBtn.type = 'button';
        cycleBtn.className = 'widget-btn-text mono';
        const nextStatusMap = { todo: 'in-progress', 'in-progress': 'done', done: 'todo' };
        cycleBtn.textContent = task.status === 'done' ? 'Reopen' : (task.status === 'todo' ? 'Start' : 'Done');
        cycleBtn.addEventListener('click', () => {
          updateTask(task.id, { status: nextStatusMap[task.status] || 'todo' });
          renderTasks();
          renderActivityTimeline();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-danger-ghost mono';
        delBtn.textContent = 'Del';
        delBtn.addEventListener('click', () => {
          openConfirmModal({
            title: 'DELETE TASK',
            message: `Delete task "${task.title}"? This action cannot be undone.`,
            confirmLabel: 'Delete Task',
            onConfirm: () => {
              deleteTask(task.id);
              renderTasks();
              renderActivityTimeline();
            },
          });
        });

        actions.appendChild(cycleBtn);
        actions.appendChild(delBtn);
        li.appendChild(main);
        li.appendChild(actions);
        listEl.appendChild(li);
      });
    }

    function initTasksWidget() {
      const form = document.getElementById('task-form');
      const titleInput = document.getElementById('task-title-input');
      const repoSelect = document.getElementById('task-repo-select');
      const prioritySelect = document.getElementById('task-priority-select');

      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = titleInput ? titleInput.value.trim() : '';
        if (!title) return;
        createTask({
          title,
          repo: repoSelect ? repoSelect.value : 'general',
          priority: prioritySelect ? prioritySelect.value : 'medium',
        });
        if (titleInput) titleInput.value = '';
        renderTasks();
        renderActivityTimeline();
      });

      document.querySelectorAll('[data-task-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.taskFilter = btn.dataset.taskFilter || 'all';
          document.querySelectorAll('[data-task-filter]').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          renderTasks();
        });
      });

      document.getElementById('tasks-clear-done-btn')?.addEventListener('click', () => {
        const doneCount = loadTasks().filter((t) => t.status === 'done').length;
        if (doneCount === 0) return;
        openConfirmModal({
          title: 'CLEAR COMPLETED TASKS',
          message: `Remove ${doneCount} completed task(s) from localStorage?`,
          confirmLabel: 'Clear Done',
          onConfirm: () => {
            clearCompletedTasks();
            renderTasks();
            renderActivityTimeline();
          },
        });
      });

      renderTasks();
    }

    // --- 11. Command Palette ---
    const commands = [
      { id: 'portfolio-refresh', label: 'Refresh GitHub Portfolio (6 Repos)', shortcut: 'P', action: () => refreshPortfolioGui(true) },
      { id: 'events-refresh', label: 'Refresh GitHub Public Events', shortcut: 'E', action: () => refreshEventsGui(true) },
      { id: 'sim-toggle', label: 'Toggle [SIMULATED DEMO] Telemetry', shortcut: 'S', action: () => document.getElementById('sim-demo-toggle')?.click() },
      { id: 'orb-cycle', label: 'Cycle AI Orb Visual State (No Backend)', shortcut: 'O', action: () => document.getElementById('ai-orb')?.click() },
      { id: 'theme-toggle', label: 'Cycle Accent Theme (Cyan / Violet / Emerald)', shortcut: 'T', action: () => toggleTheme() },
      { id: 'help-open', label: 'Show Quick Help & Shortcuts', shortcut: '?', action: () => openHelpOverlay() },
      { id: 'term-focus', label: 'Focus Terminal Input', shortcut: '`', action: () => document.getElementById('terminal-input')?.focus() },
      { id: 'term-clear', label: 'Clear Terminal Output', shortcut: '', action: () => clearTerminal() },
      { id: 'widgets-collapse', label: 'Collapse All Expanded Widgets', shortcut: 'Esc', action: () => collapseAllWidgets() },
    ];

    function openCmdPalette() {
      const palette = document.getElementById('cmd-palette');
      if (!palette) return;
      state.cmdOpen = true;
      state.cmdSelectedIndex = 0;
      palette.classList.remove('hidden');
      palette.classList.add('open');
      palette.setAttribute('aria-hidden', 'false');

      const input = palette.querySelector('input');
      if (input) {
        input.value = '';
        renderCmdList('');
        setTimeout(() => input.focus(), 10);
      } else {
        renderCmdList('');
      }
    }

    function closeCmdPalette() {
      const palette = document.getElementById('cmd-palette');
      if (!palette) return;
      state.cmdOpen = false;
      palette.classList.remove('open');
      palette.classList.add('hidden');
      palette.setAttribute('aria-hidden', 'true');
    }

    function getFilteredCommands(query) {
      const q = query.trim().toLowerCase();
      if (!q) return commands;
      return commands.filter((c) => c.label.toLowerCase().includes(q));
    }

    function renderCmdList(query) {
      const palette = document.getElementById('cmd-palette');
      if (!palette) return;
      const list = palette.querySelector('.cmd-list, #cmd-list, ul');
      if (!list) return;

      const filtered = getFilteredCommands(query);
      if (state.cmdSelectedIndex >= filtered.length) {
        state.cmdSelectedIndex = Math.max(0, filtered.length - 1);
      }

      list.innerHTML = '';
      filtered.forEach((cmd, idx) => {
        const li = document.createElement('li');
        li.className = `cmd-item${idx === state.cmdSelectedIndex ? ' selected' : ''}`;
        li.innerHTML = `
          <span class="cmd-label">${escapeHtml(cmd.label)}</span>
          ${cmd.shortcut ? `<kbd class="cmd-kbd">${escapeHtml(cmd.shortcut)}</kbd>` : ''}
        `;
        li.addEventListener('click', () => {
          cmd.action();
          closeCmdPalette();
        });
        list.appendChild(li);
      });
    }

    function initCmdPalette() {
      const palette = document.getElementById('cmd-palette');
      if (!palette) return;

      const input = palette.querySelector('input');
      if (input) {
        input.addEventListener('input', (e) => {
          state.cmdSelectedIndex = 0;
          renderCmdList(e.target.value);
        });

        input.addEventListener('keydown', (e) => {
          const filtered = getFilteredCommands(input.value);
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            state.cmdSelectedIndex = (state.cmdSelectedIndex + 1) % Math.max(1, filtered.length);
            renderCmdList(input.value);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            state.cmdSelectedIndex = (state.cmdSelectedIndex - 1 + filtered.length) % Math.max(1, filtered.length);
            renderCmdList(input.value);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            const selected = filtered[state.cmdSelectedIndex];
            if (selected) {
              selected.action();
              closeCmdPalette();
            }
          }
        });
      }

      document.getElementById('cmd-trigger')?.addEventListener('click', openCmdPalette);

      palette.addEventListener('click', (e) => {
        if (e.target === palette || e.target.classList.contains('cmd-backdrop')) closeCmdPalette();
      });
    }

    // --- 12. Widgets Drag/Drop & Expand/Collapse ---
    function saveWidgetState() {
      const grid = document.querySelector('.workspace-grid');
      if (!grid) return;
      const order = [];
      const expanded = [];
      grid.querySelectorAll('.widget-card').forEach((card) => {
        const id = card.dataset.widget;
        if (!id) return;
        order.push(id);
        if (card.classList.contains('expanded')) {
          expanded.push(id);
        }
      });
      try {
        localStorage.setItem(STORAGE_KEYS.widgetOrder, JSON.stringify(order));
        localStorage.setItem(STORAGE_KEYS.widgetExpanded, JSON.stringify(expanded));
      } catch (_) {}
    }

    function collapseAllWidgets() {
      const expandedCards = document.querySelectorAll('.widget-card.expanded');
      expandedCards.forEach((card) => {
        card.classList.remove('expanded');
      });
      saveWidgetState();
      if (expandedCards.length > 0) {
        appendAuditLog({ action: 'WIDGET_COLLAPSE_ALL', target: 'workspace', detail: `Collapsed ${expandedCards.length} widget(s)` });
      }
    }

    function initWidgets() {
      const grid = document.querySelector('.workspace-grid');
      restoreWidgetState(grid);
      const cards = document.querySelectorAll('.widget-card');
      if (!cards.length) return;

      let draggedCard = null;

      cards.forEach((card) => {
        const expandBtn = card.querySelector('.expand-btn, .widget-expand, [data-action="expand"]');
        if (expandBtn) {
          expandBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isExpanded = card.classList.toggle('expanded');
            saveWidgetState();
            appendAuditLog({
              action: 'WIDGET_EXPAND',
              target: card.dataset.widget || card.id || 'widget',
              detail: isExpanded ? 'Expanded widget' : 'Collapsed widget',
            });
          });
        }

        card.setAttribute('draggable', 'true');

        card.addEventListener('dragstart', (e) => {
          draggedCard = card;
          card.classList.add('dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', card.dataset.widget || 'widget');
          }
        });

        card.addEventListener('dragend', () => {
          card.classList.remove('dragging');
          draggedCard = null;
          document.querySelectorAll('.widget-card.drag-over').forEach((c) => c.classList.remove('drag-over'));
        });

        card.addEventListener('dragover', (e) => {
          e.preventDefault();
          if (draggedCard && draggedCard !== card) {
            card.classList.add('drag-over');
          }
        });

        card.addEventListener('dragleave', () => {
          card.classList.remove('drag-over');
        });

        card.addEventListener('drop', (e) => {
          e.preventDefault();
          card.classList.remove('drag-over');
          if (draggedCard && draggedCard !== card && card.parentNode === draggedCard.parentNode) {
            const parent = card.parentNode;
            const all = Array.from(parent.children);
            const draggedIdx = all.indexOf(draggedCard);
            const targetIdx = all.indexOf(card);
            if (draggedIdx < targetIdx) {
              parent.insertBefore(draggedCard, card.nextSibling);
            } else {
              parent.insertBefore(draggedCard, card);
            }
            saveWidgetState();
            appendAuditLog({ action: 'LAYOUT_REORDER', target: 'workspace', detail: 'Reordered dashboard widgets' });
            renderActivityTimeline();
          }
        });
      });

      document.getElementById('layout-reset-btn')?.addEventListener('click', () => {
        openConfirmModal({
          title: 'RESET WORKSPACE LAYOUT',
          message: 'Reset widget order and expanded states to defaults?',
          confirmLabel: 'Reset Layout',
          onConfirm: () => {
            resetWidgetLayout(document.querySelector('.workspace-grid'));
            appendAuditLog({ action: 'LAYOUT_RESET', target: 'workspace', detail: 'Reset dashboard layout' });
            renderActivityTimeline();
          },
        });
      });
    }

    // --- 13. Interactive Terminal ---
    function appendTerminalLine(text, type = 'output') {
      const output = document.getElementById('terminal-output');
      if (!output) return;
      const line = document.createElement('div');
      line.className = `term-line term-${type}`;
      line.textContent = text;
      output.appendChild(line);
      output.scrollTop = output.scrollHeight;
    }

    function clearTerminal() {
      const output = document.getElementById('terminal-output');
      if (output) output.innerHTML = '';
    }

    async function runGithubPortfolioFetch(label) {
      appendTerminalLine(`Fetching GitHub portfolio (${PORTFOLIO_REPOS.join(', ')})...`);
      try {
        const result = await fetchPortfolioDeduped(false);
        renderPortfolio(result);
        const sourceTag = result.source === 'live' ? 'LIVE' : 'CACHE';
        appendTerminalLine(`[${sourceTag}] GitHub API (source: api.github.com/users/${GITHUB_USER}/repos, cache: ${result.source}, at: ${result.fetchedAt})`);
        result.data.forEach((repo) => {
          const iso = safeIsoDate(repo.updated_at);
          const updated = iso ? iso.split('T')[0] : 'unknown';
          const lang = repo.language ? ` | ${repo.language}` : '';
          const repoTag = repo.missing ? 'MISSING' : sourceTag;
          appendTerminalLine(`[${repoTag}] ${repo.name}${lang} | ★ ${toFiniteInt(repo.stargazers_count)} | Updated: ${updated}`);
        });
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        appendTerminalLine(`Failed to fetch ${label}: ${err.message}`, 'error');
      }
    }

    function executeTerminalCommand(raw) {
      const trimmed = raw.trim();
      if (!trimmed) return;

      appendTerminalLine(`aether@core:~$ ${trimmed}`, 'prompt');
      state.terminalHistory.unshift(trimmed);
      state.terminalHistoryIndex = -1;

      const [cmd, ...args] = trimmed.toLowerCase().split(/\s+/);

      switch (cmd) {
        case 'help':
          appendTerminalLine('Available commands: help, status, clear, orb [state], theme [cyan|violet|emerald], sim [on|off], time, project status, portfolio');
          break;
        case 'status': {
          const ts = new Date().toISOString();
          const simState = state.simulatedDemo ? '[SIMULATED DEMO ON]' : '[SIMULATED DEMO OFF]';
          appendTerminalLine(`AETHER v${APP_VERSION} | ${simState} | ORB: Not Configured (No Backend) (${state.orbMode.toUpperCase()}) | THEME: ${state.themeAccent.toUpperCase()} | AT: ${ts}`);
          break;
        }
        case 'clear':
          clearTerminal();
          break;
        case 'orb': {
          const target = args[0];
          if (target) {
            setOrbState(target);
            appendTerminalLine(`AI Orb visual state set to ${state.orbMode.toUpperCase()} (Not Configured (No Backend)).`);
          } else {
            appendTerminalLine(`AI Orb: Not Configured (No Backend) | visual=${state.orbMode.toUpperCase()}. Usage: orb [idle|listening|thinking|speaking]`);
          }
          break;
        }
        case 'theme': {
          const target = args[0];
          if (target === 'cyan' || target === 'violet' || target === 'emerald') {
            toggleTheme(target);
          } else {
            toggleTheme();
          }
          appendTerminalLine(`Theme set to ${state.themeAccent.toUpperCase()}.`);
          break;
        }
        case 'sim': {
          const mode = args[0];
          if (mode === 'on') setSimulatedDemo(true);
          else if (mode === 'off') setSimulatedDemo(false);
          else setSimulatedDemo(!state.simulatedDemo);
          appendAuditLog({
            action: 'SIM_DEMO_TOGGLE',
            target: 'telemetry',
            detail: `[SIMULATED DEMO] switched ${state.simulatedDemo ? 'ON' : 'OFF'} (terminal)`,
          });
          renderActivityTimeline();
          appendTerminalLine(`[SIMULATED DEMO] is now ${state.simulatedDemo ? 'ON' : 'OFF'}.`);
          break;
        }
        case 'time':
          appendTerminalLine(`SYSTEM TIME: ${new Date().toISOString()}`);
          break;
        case 'project': {
          if (args[0] === 'status') {
            runGithubPortfolioFetch('project status');
          } else {
            appendTerminalLine('Usage: project status');
          }
          break;
        }
        case 'portfolio': {
          runGithubPortfolioFetch('portfolio');
          break;
        }
        default:
          appendTerminalLine(`Command not found: ${cmd}. Type "help" for available commands.`, 'error');
      }
    }

    function initTerminal() {
      const input = document.getElementById('terminal-input');
      if (!input) return;

      appendTerminalLine(`AETHER OS Terminal v${APP_VERSION} — Type "help" for commands.`);

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          executeTerminalCommand(input.value);
          input.value = '';
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (state.terminalHistoryIndex < state.terminalHistory.length - 1) {
            state.terminalHistoryIndex++;
            input.value = state.terminalHistory[state.terminalHistoryIndex];
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (state.terminalHistoryIndex > 0) {
            state.terminalHistoryIndex--;
            input.value = state.terminalHistory[state.terminalHistoryIndex];
          } else {
            state.terminalHistoryIndex = -1;
            input.value = '';
          }
        }
      });
    }

    // --- 14. Keyboard Shortcuts & Help Overlay ---
    function openHelpOverlay() {
      const overlay = document.getElementById('help-overlay');
      if (!overlay) return;
      state.helpOpen = true;
      overlay.classList.remove('hidden');
      overlay.setAttribute('aria-hidden', 'false');
    }

    function closeHelpOverlay() {
      const overlay = document.getElementById('help-overlay');
      if (!overlay) return;
      state.helpOpen = false;
      overlay.classList.add('hidden');
      overlay.setAttribute('aria-hidden', 'true');
    }

    function toggleHelpOverlay() {
      if (state.helpOpen) closeHelpOverlay();
      else openHelpOverlay();
    }

    function initShortcuts() {
      document.getElementById('help-trigger')?.addEventListener('click', toggleHelpOverlay);
      document.getElementById('help-close')?.addEventListener('click', closeHelpOverlay);
      document.getElementById('help-backdrop')?.addEventListener('click', closeHelpOverlay);

      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (state.helpOpen) closeHelpOverlay();
          if (state.confirmOpen) closeConfirmModal();
          if (state.cmdOpen) closeCmdPalette();
          else openCmdPalette();
          return;
        }

        const tag = document.activeElement?.tagName;
        if (e.key === '?' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          if (state.cmdOpen) closeCmdPalette();
          toggleHelpOverlay();
          return;
        }

        if (e.key === 'Escape') {
          if (state.confirmOpen) {
            closeConfirmModal();
          } else if (state.helpOpen) {
            closeHelpOverlay();
          } else if (state.cmdOpen) {
            closeCmdPalette();
          } else {
            collapseAllWidgets();
          }
        }
      });
    }

    function init() {
      const verEl = document.getElementById('app-version');
      if (verEl) verEl.textContent = `OS v${APP_VERSION}`;

      initThemeSwitcher();
      initParticles();
      initClock();
      initSimulatedDemoToggle();
      initOrb();
      initConfirmModal();
      initCmdPalette();
      initWidgets();
      initTasksWidget();
      initRenderMonitor();
      initPortfolioWidget();
      initTerminal();
      initShortcuts();
      renderActivityTimeline();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  })();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    APP_VERSION,
    GITHUB_USER,
    PORTFOLIO_REPOS,
    DEFAULT_WIDGET_ORDER,
    STORAGE_KEYS,
    escapeHtml,
    sanitizeHttpUrl,
    buildRepoCardHtml,
    formatUtcTime,
    formatUtcClock,
    restoreWidgetState,
    resetWidgetLayout,
    loadAuditLog,
    appendAuditLog,
    clearAuditLogStorage,
    loadTasks,
    saveTasks,
    createTask,
    updateTask,
    deleteTask,
    clearCompletedTasks,
    fetchWithTimeout,
    createGithubClient,
    normalizePortfolioRepos,
    validatePromptBenchLiteUrl,
    checkPromptBenchLiteHealth,
    writeJsonStorage,
    safeIsoDate,
    toFiniteInt,
  };
}
