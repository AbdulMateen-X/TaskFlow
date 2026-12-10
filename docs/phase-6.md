# Phase 6 — Testing, security and UI refinement

## Scope and compatibility

All Phase 1–5 modules are retained. No MongoDB schema migration or new mandatory runtime service. Playwright is a new development-only dependency. The MongoDB/Mongoose, Nodemailer, Zod pins and ws override are preserved. Keep your existing backend/.env and JWT secret. Existing .env need not add any keys. Optional REQUEST_LOGGING=true emits privacy-safe JSON access logs in development (production defaults to on unless explicitly false).

## Changes

- API responses (including errors and protected downloads) default to Cache-Control: no-store and have a generated X-Request-ID. Request logging uses an allowlist, not bodies, URLs, tokens, cookies or raw errors. Startup messages avoid printing raw connection errors. Dev-only reset logging remains explicitly opt-in; do not use it in production.
- Cross-site browser mutations rejected using Fetch Metadata in addition to the existing Origin and JSON checks; non-browser clients without Origin still supported. Global IP API limit: 600 requests/minute in addition to existing narrower limits. Single process counters; do not treat them as a distributed defense.
- Disable file/URL access in the reset-mail transport. WebSocket compression explicitly disabled. Existing authorization, validation, JWT session revocation and task revisions remain in place.
- Light/dark/system appearance, persisted locally per browser; no account data added. Improved keyboard focus, skip link, active tab state, small-screen controls, session-expiration redirect and render error fallback. Full accessibility conformance is not claimed.
- Backend security regression tests and optional Node coverage report; isolated Playwright suite exercises registration, sessions, appearance, keyboard navigation, multi-user synchronization, revoked access, mobile width.

## Upgrade and verification (PowerShell)

Stop TaskFlow, back up source, overlay the complete ZIP, keep .env and lockfile. Run from the root:

```powershell
npm install
npm audit
npm test
npm run build
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017"
npm run test:integration
```

If npm reports esbuild's install script as unapproved, inspect `npm install-scripts ls`, then `npm install-scripts approve esbuild` and `npm rebuild esbuild`. Review any audit findings; do not blindly force fix.

Optional browser checks (stop any application already using ports 4001 or 4174):

```powershell
npx playwright install chromium
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017"
npm run test:e2e
npm run test:coverage
```

The browser runner generates a dedicated `taskflow_e2e_<random>` database and separate API/UI servers on 4001/4174; refuses nonlocal test URI and never loads backend/.env. It drops only the generated database on normal completion. If interrupted, inspect MongoDB for leftover test databases; never drop `taskflow`. Redis and SMTP are disabled in this suite. The browser download requires internet. Existing `test:redis` remains optional. Then start normal development with `npm run dev`.

## Manual checks

1. Switch between Light, Dark and System; refresh; change OS preference in System mode.
2. Use Tab to focus Skip to content and Enter to jump to main content; navigate between routes, verify focus and visible tab state. Test status dropdown as the keyboard alternative to drag-and-drop.
3. Resize to mobile width. Test dashboard, board scrolling, menus, dialogs/confirmations, forms and analytics in both themes.
4. Use two browser contexts to confirm task and comment updates, logout/revocation, access restrictions, attachment download and notification behavior.
5. With REQUEST_LOGGING=true, verify a request yields JSON with ID/status/duration, no personal data. Browser Network tab shows X-Request-ID and no-store.

## Verification and remaining risks

Dependency-free unit tests and syntax/import checks can run without npm install. Actual npm audit, Vite build, MongoDB integration, browser suite, coverage of full app, Redis/BullMQ/SMTP and visual/accessibility verification require local dependencies/services and are not represented as passed unless executed. Remaining production concerns: email ownership verification; cross-document races between membership changes and mutations, attachment count race; malware scanning; durable outbox and horizontal Socket.IO/cache coordination; distributed rate limits; public deployment configuration and transport security. Phase 7 will supply deployment/docs, not automatically resolve every production risk. No performance or security certification is claimed.
