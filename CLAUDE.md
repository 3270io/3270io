# CLAUDE.md

The landing page for 3270.io (React, TypeScript, Vite, Tailwind, shadcn/Radix UI) and the shared brand kit
for 3270Connect and 3270Web. Prerendered and deployed to GitHub Pages.

## Checks (what CI runs)

```bash
npm ci
npm run lint
npx tsc --noEmit
npm run build      # tsc, vite build, then scripts/prerender.mjs
```

There is no test runner. `npm run dev` serves locally; `npm run brand` regenerates `brand/assets/`.

## Where things live

- `src/components/site/` page sections; `src/components/ui/` UI primitives: reuse these, do not add parallel ones.
- `src/lib/site-data.ts`, `src/lib/product-facts.json` page copy and product facts; keep them consistent with `README.md`.
- `src/styles/tokens.css` design tokens; `brand/README.md` the rules for the marks.
- Images live under `src/assets/` and are imported, never referenced by `dist/` path. Keep the `@/` alias.

## Rules

- External links keep `target="_blank" rel="noopener noreferrer"`. Never interpolate untrusted HTML.
- No heavy dependency for a small UI change. No secrets or `.env` values in commits.
- Small, surgical edits; no unrelated refactors.

Fuller guidance written for Copilot is in `.github/copilot-instructions.md`; where it disagrees with this file
or the code (it predates `eslint.config.js`), the code wins.
