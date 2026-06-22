# CLAUDE.md — Project Rules

## Branding

- **DO NOT** use the word "Igris" anywhere in the codebase — not in code, comments, strings, emails, UI text, alt attributes, or file names.
- The product name is **"TPRM"** or **"TPRM Platform"**.
- If you encounter any existing reference to "Igris", replace it with "TPRM" or remove it.
- Logo files are named `logo-dark.png` and `logo-light.png` (not `igris-logo-*`).
- Copyright text should use "TPRM Platform" (e.g., `© 2026 TPRM Platform. All rights reserved.`).

## Tech Stack

- **Backend**: Node.js + Express + MongoDB (multi-tenant architecture)
- **Frontend**: React + TypeScript + Tailwind CSS
- **Deployment**: Vercel (both frontend and backend)

## Environment

- `FRONTEND_URL` env var is comma-separated. Use `getFrontendUrl()` utility from `backend/src/modules/shared/utils/getFrontendUrl.js` to resolve the correct URL — never parse it manually.
- The SMTP credential `support@igrisecurity.com` in `.env` is a real email account — do not change it.
