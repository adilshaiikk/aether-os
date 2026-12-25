import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const app = require(path.join(root, 'app.js'));

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('core files exist and HTML has no duplicate IDs', () => {
  const htmlPath = path.join(root, 'index.html');
  assert.ok(fs.existsSync(htmlPath), 'index.html should exist');
  assert.ok(fs.existsSync(path.join(root, 'app.js')), 'app.js should exist');
  assert.ok(fs.existsSync(path.join(root, 'styles.css')), 'styles.css should exist');

  const html = fs.readFileSync(htmlPath, 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  const duplicates = ids.filter((id, idx) => ids.indexOf(id) !== idx);
  assert.deepEqual(duplicates, [], `Unexpected duplicate IDs: ${duplicates.join(', ')}`);
});

test('version metadata is unified across package.json, index.html, and app.js', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.equal(app.APP_VERSION, pkg.version);
  assert.match(html, new RegExp(`OS v${pkg.version.replace(/\./g, '\\.')}`));
});

test('P0 honest status model: AI Orb Not Configured, [SIMULATED DEMO] isolated, dead [data-view] removed', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

  assert.match(html, /Not Configured \(No Backend\)/);
  assert.match(html, /\[SIMULATED DEMO\]: OFF/);
  assert.match(html, /id="confirm-modal"/);
  assert.match(html, /RENDER MONITOR \/\/ PROMPTBENCH LITE/);
  assert.doesNotMatch(html, /● LIVE/);
  assert.doesNotMatch(src, /querySelectorAll\(['"]\[data-view\]['"]\)/);
});

test('formatUtcTime and formatUtcClock format strictly in UTC', () => {
  const fixedDate = new Date('2026-12-24T23:45:12.000Z');
  assert.equal(app.formatUtcTime(fixedDate), '23:45:12');
  const clockText = app.formatUtcClock(fixedDate);
  assert.match(clockText, /DEC 24, 2026 \/\/ 23:45:12 UTC/);

  const midnight = new Date('2026-12-24T00:05:09.000Z');
  assert.equal(app.formatUtcTime(midnight), '00:05:09');
  assert.match(app.formatUtcClock(midnight), /DEC 24, 2026 \/\/ 00:05:09 UTC/);
  const exactMidnight = new Date('2026-12-24T00:00:00.000Z');
  assert.equal(app.formatUtcTime(exactMidnight), '00:00:00');
  assert.match(app.formatUtcClock(exactMidnight), /DEC 24, 2026 \/\/ 00:00:00 UTC/);
  assert.equal(app.formatUtcTime('not-a-date'), '--:--:--');
});

test('restoreWidgetState is immune to CSS selector injection', () => {
  const createCard = (widgetId) => ({
    dataset: { widget: widgetId },
    classList: {
      classes: new Set(),
      add(c) { this.classes.add(c); },
      contains(c) { return this.classes.has(c); },
    },
  });

  const cardA = createCard('portfolio');
  const cardB = createCard('tasks');
  const appended = [];

  const mockGrid = {
    querySelectorAll: (selector) => {
      assert.equal(selector, '.widget-card');
      return [cardA, cardB];
    },
    querySelector: () => {
      throw new Error('querySelector must not be called with untrusted widget IDs');
    },
    appendChild: (node) => appended.push(node.dataset.widget),
  };

  const maliciousStorage = makeMemoryStorage({
    [app.STORAGE_KEYS.widgetOrder]: JSON.stringify(['tasks', 'portfolio"], .evil, [data-widget="', 'portfolio']),
    [app.STORAGE_KEYS.widgetExpanded]: JSON.stringify(['portfolio', 'bad"] > *']),
  });

  const result = app.restoreWidgetState(mockGrid, maliciousStorage);
  assert.deepEqual(result.restoredOrder, ['tasks', 'portfolio']);
  assert.deepEqual(result.restoredExpanded, ['portfolio']);
  assert.deepEqual(appended, ['tasks', 'portfolio']);
  assert.equal(cardA.classList.contains('expanded'), true);
  assert.equal(cardB.classList.contains('expanded'), false);
});

test('GitHub portfolio client fetches all 6 repos, uses ETag/memory cache, handles timeouts and rate limits', async () => {
  let callCount = 0;
  const mockRepos = app.PORTFOLIO_REPOS.map((name, idx) => ({
    name,
    html_url: `https://github.com/adilshaiikk/${name}`,
    description: `${name} desc`,
    language: 'JavaScript',
    stargazers_count: idx + 1,
    forks_count: 1,
    open_issues_count: 0,
    updated_at: '2026-12-20T00:00:00Z',
  }));

  let now = 1000;
  const client = app.createGithubClient({
    nowFn: () => now,
    cacheTtlMs: 5000,
    fetchImpl: async (url, opts) => {
      callCount++;
      assert.match(url, /api\.github\.com\/users\/adilshaiikk\/repos/);
      if (callCount === 1) {
        return {
          ok: true,
          status: 200,
          headers: new Map([['etag', '"etag-1"'], ['x-ratelimit-remaining', '59']]),
          json: async () => mockRepos,
        };
      }
      assert.equal(opts.headers['If-None-Match'], '"etag-1"');
      return {
        ok: false,
        status: 304,
        headers: new Map([['etag', '"etag-1"']]),
      };
    },
  });

  const liveRes = await client.fetchPortfolio();
  assert.equal(liveRes.source, 'live');
  assert.equal(liveRes.data.length, 6);
  assert.deepEqual(liveRes.data.map((r) => r.name), app.PORTFOLIO_REPOS);

  // Within TTL -> memory cache
  const memRes = await client.fetchPortfolio();
  assert.equal(memRes.source, 'memory-cache');
  assert.equal(callCount, 1);

  // Past TTL -> ETag 304 cache hit
  now = 10000;
  const etagRes = await client.fetchPortfolio();
  assert.equal(etagRes.source, 'etag-304');
  assert.equal(callCount, 2);

  // HTTP 200 with x-ratelimit-remaining: 0 must still succeed (last allowed quota)
  const lastQuotaClient = app.createGithubClient({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: new Map([['x-ratelimit-remaining', '0']]),
      json: async () => mockRepos,
    }),
  });
  const lastQuotaRes = await lastQuotaClient.fetchPortfolio({ forceRefresh: true });
  assert.equal(lastQuotaRes.source, 'live');
  assert.equal(lastQuotaRes.data.length, 6);

  // Rate limit handling (403 / 429)
  const rateLimitedClient = app.createGithubClient({
    fetchImpl: async () => ({
      ok: false,
      status: 403,
      headers: new Map([
        ['x-ratelimit-remaining', '0'],
        ['x-ratelimit-reset', '1798113600'],
      ]),
    }),
  });
  await assert.rejects(() => rateLimitedClient.fetchPortfolio({ forceRefresh: true }), /rate limit exceeded/);

  // Timeout via AbortController
  const slowClient = app.createGithubClient({
    timeoutMs: 25,
    fetchImpl: (_url, opts) =>
      new Promise((_resolve, reject) => {
        opts.signal.addEventListener('abort', () => {
          const e = new Error('Aborted');
          e.name = 'AbortError';
          reject(e);
        });
      }),
  });
  await assert.rejects(() => slowClient.fetchPortfolio({ forceRefresh: true }), /timed out/);
});

test('Project Task CRUD persists to localStorage and records every write in Audit Log', () => {
  const storage = makeMemoryStorage();

  const task = app.createTask({ title: 'Verify PromptBench Lite endpoint', repo: 'promptbench-lite', priority: 'high' }, storage);
  assert.equal(task.status, 'todo');
  assert.equal(app.loadTasks(storage).length, 1);

  const updated = app.updateTask(task.id, { status: 'done' }, storage);
  assert.equal(updated.status, 'done');

  const cleared = app.clearCompletedTasks(storage);
  assert.equal(cleared, 1);
  assert.equal(app.loadTasks(storage).length, 0);

  const task2 = app.createTask({ title: 'Add ETag caching', repo: 'aether-os', priority: 'medium' }, storage);
  assert.equal(app.deleteTask(task2.id, storage), true);
  assert.equal(app.loadTasks(storage).length, 0);

  const audit = app.loadAuditLog(storage);
  assert.equal(audit.length, 5);
  assert.deepEqual(
    audit.map((a) => a.action),
    ['TASK_DELETE', 'TASK_CREATE', 'TASK_CLEAR_DONE', 'TASK_UPDATE', 'TASK_CREATE']
  );
});

test('Render Monitor is strictly scoped to PromptBench Lite and requires live HTTP 200', async () => {
  const unconfigured = await app.checkPromptBenchLiteHealth('');
  assert.equal(unconfigured.configured, false);
  assert.equal(unconfigured.healthy, false);
  assert.equal(unconfigured.statusText, 'Not configured');

  const unhealthy503 = await app.checkPromptBenchLiteHealth('https://promptbench-lite.onrender.com/health', {
    fetchImpl: async () => ({ status: 503, ok: false }),
  });
  assert.equal(unhealthy503.configured, true);
  assert.equal(unhealthy503.healthy, false);
  assert.match(unhealthy503.statusText, /UNHEALTHY \(HTTP 503\)/);

  const healthy200 = await app.checkPromptBenchLiteHealth('https://promptbench-lite.onrender.com/health', {
    fetchImpl: async () => ({ status: 200, ok: true }),
  });
  assert.equal(healthy200.configured, true);
  assert.equal(healthy200.healthy, true);
  assert.equal(healthy200.statusText, 'HEALTHY (HTTP 200)');

  const networkFail = await app.checkPromptBenchLiteHealth('https://promptbench-lite.onrender.com/health', {
    fetchImpl: async () => {
      throw new Error('Failed to fetch');
    },
  });
  assert.equal(networkFail.healthy, false);
  assert.match(networkFail.statusText, /UNREACHABLE/);
});

test('resetWidgetLayout removes persisted layout keys without re-persisting and restores default DOM order', () => {
  const createCard = (widgetId, expanded = false) => ({
    dataset: { widget: widgetId },
    classList: {
      classes: new Set(expanded ? ['expanded'] : []),
      remove(c) { this.classes.delete(c); },
      contains(c) { return this.classes.has(c); },
    },
  });

  // Start in scrambled order with an expanded card
  const scrambledOrder = ['terminal', 'telemetry', 'tasks', 'portfolio', 'activity', 'render-monitor'];
  const cards = scrambledOrder.map((id) => createCard(id, id === 'tasks'));
  const domOrder = [...cards];

  const mockGrid = {
    querySelectorAll: (selector) => {
      assert.equal(selector, '.widget-card');
      return [...domOrder];
    },
    appendChild: (node) => {
      const idx = domOrder.indexOf(node);
      if (idx !== -1) domOrder.splice(idx, 1);
      domOrder.push(node);
    },
  };

  const storage = makeMemoryStorage({
    [app.STORAGE_KEYS.widgetOrder]: JSON.stringify(scrambledOrder),
    [app.STORAGE_KEYS.widgetExpanded]: JSON.stringify(['tasks']),
    'aether.collapsedWidgets': JSON.stringify(['portfolio']),
  });

  const restored = app.resetWidgetLayout(mockGrid, storage);
  assert.deepEqual(restored, app.DEFAULT_WIDGET_ORDER);
  assert.deepEqual(domOrder.map((c) => c.dataset.widget), app.DEFAULT_WIDGET_ORDER);
  assert.equal(cards.every((c) => !c.classList.contains('expanded')), true);
  assert.equal(storage.getItem(app.STORAGE_KEYS.widgetOrder), null);
  assert.equal(storage.getItem(app.STORAGE_KEYS.widgetExpanded), null);
  assert.equal(storage.getItem('aether.collapsedWidgets'), null);
});

test('repo.html_url validates https?:// scheme and fallback single-repo fetch checks rate limit', async () => {
  assert.equal(app.sanitizeHttpUrl('https://github.com/adilshaiikk/aether-os'), 'https://github.com/adilshaiikk/aether-os');
  assert.equal(app.sanitizeHttpUrl('http://example.com/repo'), 'http://example.com/repo');
  assert.equal(app.sanitizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(app.sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(app.sanitizeHttpUrl('vbscript:msgbox(1)'), null);
  assert.equal(app.sanitizeHttpUrl(''), null);

  const normalized = app.normalizePortfolioRepos([
    { name: 'aether-os', html_url: 'javascript:alert(1)', description: 'Test', language: 'JS' },
  ]);
  const aether = normalized.find((r) => r.name === 'aether-os');
  assert.equal(aether.html_url, 'https://github.com/adilshaiikk/aether-os');

  const evilCardHtml = app.buildRepoCardHtml({
    name: 'aether-os',
    html_url: 'javascript:alert(1)',
    language: 'JS',
    description: 'desc',
    stargazers_count: 1,
    forks_count: 0,
    updated_at: '2026-12-20T00:00:00Z',
  });
  assert.doesNotMatch(evilCardHtml, /href=/i);
  assert.doesNotMatch(evilCardHtml, /javascript:/i);
  assert.match(evilCardHtml, /<span class="repo-name mono">aether-os<\/span>/);

  const validCardHtml = app.buildRepoCardHtml({
    name: 'aether-os',
    html_url: 'https://github.com/adilshaiikk/aether-os',
    language: 'JS',
    description: 'desc',
    stargazers_count: 1,
    forks_count: 0,
    updated_at: '2026-12-20T00:00:00Z',
  });
  assert.match(validCardHtml, /<a class="repo-name mono" href="https:\/\/github\.com\/adilshaiikk\/aether-os"/);

  // Fallback single-repo fetch must also invoke checkGithubRateLimit(res)
  const fallbackRateLimitedClient = app.createGithubClient({
    fetchImpl: async (url) => {
      if (url.includes('/users/')) {
        return {
          ok: true,
          status: 200,
          headers: new Map([['x-ratelimit-remaining', '5']]),
          json: async () => [], // trigger fallback single-repo fetches
        };
      }
      return {
        ok: false,
        status: 403,
        headers: new Map([
          ['x-ratelimit-remaining', '0'],
          ['x-ratelimit-reset', '1798113600'],
        ]),
      };
    },
  });
  await assert.rejects(() => fallbackRateLimitedClient.fetchPortfolio({ forceRefresh: true }), /rate limit exceeded/);

  // Fallback single-repo fetch must recover non-0th repos without clobbering initially loaded repos
  const fallbackRecoveryClient = app.createGithubClient({
    fetchImpl: async (url) => {
      if (url.includes('/users/')) {
        return {
          ok: true,
          status: 200,
          headers: new Map([['x-ratelimit-remaining', '10']]),
          json: async () => [
            {
              name: 'promptbench-lite',
              html_url: 'https://github.com/adilshaiikk/promptbench-lite',
              stargazers_count: 42,
              language: 'JavaScript',
            },
          ],
        };
      }
      const repoName = decodeURIComponent(url.split('/').pop());
      if (repoName === 'babel-translate') {
        return {
          ok: true,
          status: 200,
          headers: new Map([['x-ratelimit-remaining', '9']]),
          json: async () => ({
            name: 'babel-translate',
            html_url: 'javascript:alert(1)',
            stargazers_count: 17,
            language: 'JavaScript',
          }),
        };
      }
      return { ok: false, status: 404, headers: new Map() };
    },
  });
  const recoveredRes = await fallbackRecoveryClient.fetchPortfolio({ forceRefresh: true });
  const pbl = recoveredRes.data.find((r) => r.name === 'promptbench-lite');
  const babel = recoveredRes.data.find((r) => r.name === 'babel-translate');
  assert.equal(pbl.missing, false);
  assert.equal(pbl.stargazers_count, 42);
  assert.equal(babel.missing, false);
  assert.equal(babel.stargazers_count, 17);
  assert.equal(babel.html_url, 'https://github.com/adilshaiikk/babel-translate');
});

test('hidden modals set visibility: hidden in CSS and aria-hidden="true" in HTML', () => {
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

  assert.match(css, /\.cmd-palette\.hidden[\s\S]*?\.help-overlay\.hidden[\s\S]*?\.confirm-modal\.hidden\s*\{[^}]*visibility:\s*hidden/i);
  assert.match(html, /id="cmd-palette"[^>]*aria-hidden="true"/);
  assert.match(html, /id="help-overlay"[^>]*aria-hidden="true"/);
  assert.match(html, /id="confirm-modal"[^>]*aria-hidden="true"/);
});


test('validatePromptBenchLiteUrl blocks SSRF vectors and allows only https *.onrender.com', () => {
  const blocked = [
    'http://promptbench-lite.onrender.com/health',
    'https://localhost/health',
    'https://127.0.0.1:8080/health',
    'https://10.0.0.1/health',
    'https://172.16.5.4/health',
    'https://192.168.1.10/health',
    'https://169.254.169.254/latest/meta-data',
    'https://user:pass@promptbench-lite.onrender.com/health',
    'https://evil.com/health',
    'https://onrender.com/health',
  ];
  for (const url of blocked) {
    assert.equal(app.validatePromptBenchLiteUrl(url).valid, false, `Expected ${url} to be blocked`);
  }
  const ok = app.validatePromptBenchLiteUrl('https://promptbench-lite.onrender.com/health');
  assert.equal(ok.valid, true);
  assert.equal(ok.url, 'https://promptbench-lite.onrender.com/health');
});

test('malformed and overflowing dates/counts never throw RangeError or produce NaN', async () => {
  const normalized = app.normalizePortfolioRepos([
    {
      name: 'aether-os',
      stargazers_count: NaN,
      forks_count: Infinity,
      open_issues_count: -5,
      updated_at: 'not-a-valid-date',
    },
  ]);
  const aether = normalized.find((r) => r.name === 'aether-os');
  assert.equal(aether.stargazers_count, 0);
  assert.equal(aether.forks_count, 0);
  assert.equal(aether.open_issues_count, 0);
  assert.equal(aether.updated_at, null);

  const client = app.createGithubClient({
    fetchImpl: async () => ({
      ok: false,
      status: 403,
      headers: new Map([
        ['x-ratelimit-remaining', '0'],
        ['x-ratelimit-reset', '999999999999999999'],
      ]),
    }),
  });
  await assert.rejects(() => client.fetchPortfolio(), /rate limit exceeded \(resets at later\)/);
});

test('storage recovery filters corrupted entries and writeJsonStorage handles QuotaExceededError', () => {
  const fakeStorage = {
    getItem: () => JSON.stringify([null, 'bad', 42, { id: 't1', title: 'Valid' }]),
    setItem: () => {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    },
  };
  const tasks = app.loadTasks(fakeStorage);
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].id, 't1');

  const audit = app.loadAuditLog(fakeStorage);
  assert.equal(audit.length, 1);

  assert.equal(app.writeJsonStorage('k', { a: 1 }, fakeStorage), false);
});

test('fetchWithTimeout aborts hanging res.json() body parsing and supports external signal', async () => {
  await assert.rejects(
    () =>
      app.fetchWithTimeout(
        'https://api.github.com/users/test/repos',
        {
          parseBody: async () => new Promise((_, reject) => setTimeout(() => reject(new Error('late')), 200)),
        },
        30,
        async () => ({ ok: true, status: 200, headers: new Map(), json: async () => ({}) })
      ),
    (err) => err && err.name === 'TimeoutError'
  );

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () =>
      app.fetchWithTimeout(
        'https://api.github.com/users/test/repos',
        { signal: controller.signal },
        5000,
        async (_url, opts) => {
          if (opts.signal.aborted) {
            const e = new Error('Aborted');
            e.name = 'AbortError';
            throw e;
          }
          return { ok: true, status: 200 };
        }
      ),
    (err) => err && err.name === 'AbortError'
  );
});

test('createTask/updateTask validate inputs and index.html includes CSP and audit export', () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, v),
  };
  assert.throws(() => app.createTask({ title: '   ' }, storage), /required/);
  assert.throws(() => app.createTask({ title: 'Test', priority: 'urgent' }, storage), /Invalid task priority/);
  const created = app.createTask({ title: 'Valid task', priority: 'high' }, storage);
  assert.throws(() => app.updateTask(created.id, { status: 'bogus' }, storage), /Invalid task status/);

  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /<meta http-equiv="Content-Security-Policy"/i);
  assert.match(html, /id="audit-export-btn"/);
});
