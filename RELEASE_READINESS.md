# AETHER OS — Release Readiness

**Status:** Draft PR preparation; no release or deployment performed.

## Version
- Current package metadata: **1.4.0**.
- Zero-dependency static application.

## Build and test
```bash
npm test
python -m http.server 8090
```

## Release verification
- Test GitHub API rate-limit handling and partial API failures.
- Distinguish live repository state, cached state, stale state and unavailable state.
- Ensure portfolio health labels never imply a service is healthy without a successful check.
- Confirm Render monitoring uses only intended public health endpoints and handles timeout, DNS and non-2xx responses.
- Verify task CRUD and audit history persistence behavior.
- Test empty, loading, error and stale-data states.
- Check responsive layout, keyboard access, focus management and accessible status announcements.
- Confirm no credentials or privileged tokens are embedded in browser code.

## Known release gates
- Verify API quota behavior under rate limits.
- Verify all six repository links and monitoring targets against current public endpoints.
- Confirm privacy and data-retention behavior for localStorage tasks and audit log.
- Re-run CI against the latest PR head before promotion.

No merge, draft-to-ready transition, tag, release or deployment is authorized.
