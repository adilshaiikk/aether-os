import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

test('core files exist', () => {
  assert.ok(fs.existsSync(path.join(root, 'index.html')), 'index.html should exist');
  assert.ok(fs.existsSync(path.join(root, 'app.js')), 'app.js should exist');
  assert.ok(fs.existsSync(path.join(root, 'styles.css')), 'styles.css should exist');
});

test('app.js defines project status terminal command', () => {
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(src, /case 'project':/);
  assert.match(src, /https:\/\/api\.github\.com\/users\/adilshaiikk\/repos\?per_page=6/);
  assert.match(src, /stargazers_count/);
  assert.match(src, /updated_at/);
});

test('honest status model: index.html labels simulated telemetry as [DEMO]', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /\[DEMO\] NEURAL CORE: SIMULATED/);
  assert.match(html, /\[DEMO\] LATENCY: 0\.4ms/);
  assert.match(html, /\[DEMO\] SIMULATED/);
  assert.doesNotMatch(html, /● LIVE/);
});

test('honest status model: app.js distinguishes [DEMO] status from [LIVE] GitHub project status', () => {
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(src, /\[DEMO\] Simulated Telemetry \(source: local-sim, at:/);
  assert.match(src, /\[LIVE\] GitHub API \(source: api\.github\.com\/users\/adilshaiikk\/repos, at:/);
});

test('app.js defines portfolio terminal command with rate-limit handling', () => {
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(src, /case 'portfolio':/);
  assert.match(src, /x-ratelimit-remaining/);
  assert.match(src, /rate limit exceeded/);
});
