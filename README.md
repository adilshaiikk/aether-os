# AETHER — Futuristic AI Command Center (v1.4.0)

![AETHER](https://img.shields.io/badge/AETHER-v1.4.0-00f0ff?style=flat-square)
![Zero Dependencies](https://img.shields.io/badge/dependencies-zero-8b5cf6?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)

**AETHER** is a zero-dependency futuristic AI command center featuring glassmorphism UI, a live GitHub portfolio & activity dashboard for `adilshaiikk`, a PromptBench Lite Render health monitor, `localStorage` project task CRUD with audit logging, and an interactive terminal.

## Features
- **GitHub Portfolio Overview**: Fetches all 6 `adilshaiikk` repositories (`promptbench-lite`, `prompt-bench`, `aether-os`, `neural-viz`, `signal-rf`, `babel-translate`) with `AbortController` timeouts, ETag (`If-None-Match`) + in-memory caching, and rate-limit handling.
- **Activity & Audit Timeline**: Combines real GitHub public events with a persistent `localStorage` Audit Log of write actions.
- **Project Task Management**: Create, update, filter, and delete repository tasks in `localStorage`, protected by a **Confirmation Modal** for destructive actions.
- **PromptBench Lite Render Monitor**: Strictly scoped to PromptBench Lite; defaults to `Not configured` and reports healthy only after a live HTTP `200` response.
- **Honest Telemetry & AI Orb**: Simulated telemetry and ambient demo ticks are isolated behind an explicit `[SIMULATED DEMO]` toggle (OFF by default), and the AI Orb is explicitly labeled `Not Configured (No Backend)`.
- **Interactive Terminal & Command Palette (`Ctrl+K`)**: Supports `help`, `status`, `clear`, `orb`, `theme`, `sim`, `time`, `project status`, and `portfolio`.

## Quick Start
```bash
python -m http.server 8090
```
Then visit `http://127.0.0.1:8090`.

## Testing
```bash
node --check app.js
node --test tests/smoke.test.mjs
```
