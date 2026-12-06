# CLAUDE.md

LoadIt: a web app where each user builds a weekly training plan (1–7 days), logs sets (reps × kg) per workout,
and tracks history and progress. Browser-only, mobile-first; native wrappers come later.

## Commands

```bash
npm start          # frontend only, http://localhost:4200 (no /api)
npm run dev:full   # full stack via `vercel dev` on http://localhost:3000 (uses Vercel "development" env vars)
npm run build      # SPA build to dist/loadit/browser
npm run lint       # angular-eslint + type-check of api/
npm run db:generate  # create a migration in drizzle/ after editing api/_lib/db/schema.ts
npm run db:migrate   # apply migrations (reads .env.local; uses DATABASE_URL_UNPOOLED)
```

The script is `dev:full`, not `dev`: `vercel dev` refuses to run when the `dev` script calls itself.
Before saying a task is done, run `npm run build` and `npm run lint` and fix any errors.

## Stack

- Angular 21 (standalone, signals, zoneless, OnPush) + SCSS. Plain SPA, no SSR. Don't upgrade to Angular 22
  (needs Node ≥ 22.22.3; the machine runs 22.21).
- Data: `httpResource` for reads, `ApiService` (HttpClient + `firstValueFrom`) for writes. Route params bind to
  component inputs (`withComponentInputBinding`).
- Backend: one Vercel Function, `api/index.ts`, running a Hono app (`api/_lib/app.ts`). `vercel.json` rewrites
  `/api/*` to it; everything else falls back to `index.html`.
- DB: Neon Postgres (Vercel Marketplace) via Drizzle `neon-http`. No interactive transactions: use `db.batch([...])`
  for multi-statement writes. Schema in `api/_lib/db/schema.ts`, migrations in `drizzle/`.
- Auth: Better Auth (email+password, Google) mounted at `/api/auth/*`, cookie sessions, tables in the same DB.
  Every app route goes through `requireUser` and must scope queries by `userId`.
- `api/` is ESM with `NodeNext`: relative imports need the `.js` extension.
- Validation: zod (`zod/mini`) schemas in `src/app/shared/validation/gym.schema.ts`, API response types in
  `api.types.ts`. Both are shared by Angular and `api/`; keep them free of Angular imports.
- Env vars (never commit): `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`,
  `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Local copies in `.env.local` (`vercel env pull`).

## Domain rules

- A plan has N days (1–7), each pinned to a weekday (0 = Sunday). One active plan per user.
  Today = active plan's day for the client's local weekday; otherwise a rest day. The client sends `?date=YYYY-MM-DD`.
- Editing a plan keeps day ids per weekday so existing workouts stay linked. Exercises are per-user and matched
  case-insensitively by name, which keeps progress charts continuous across plans.
- Only `done` workouts count for history, stats and "last time" values. Units are kg.

## Conventions

- File/class suffixes: `today-page.component.ts` → `TodayPageComponent`, `api.service.ts` → `ApiService`.
- Pages use separate `.html` / `.scss`; small shared components may inline template/styles.
- Short class names, rely on Angular style scoping; no BEM. Globals in `src/styles.scss` (`.card`, `.btn`, `.chip`,
  `.field`, `.input`, `.page`, `.page-head`, `.eyebrow`, `.empty`, `.skeleton`).
- No comments unless the logic is genuinely non-obvious. `input()`/`output()`/`model()`, `computed()`, native
  control flow, `inject()`, no `ngClass`/`ngStyle`.
- Accessibility: WCAG AA, labelled controls, visible focus, `aria-*` on custom controls.

## Design

- Monochrome, from `inspo/`: neutral scale, no accent colour. Light and dark themes via CSS variables on
  `[data-theme]` (`src/styles.scss`); `ThemeService` stores system/light/dark and an inline script in `index.html`
  applies it before first paint. Use the variables (`--surface`, `--text-3`, …), never raw colours.
- Green/red only for small trend chips (`--up`, `--down`). Big rounded cards (24px), pill buttons, large bold
  tabular numbers, dashed "tag" outlines for day names.
- Geist (UI) and Geist Mono (labels/eyebrows), self-hosted via `@fontsource-variable/*`.
- Tokens and mixins in `src/styles/_tokens.scss`. Charts are hand-written SVG/HTML in `src/app/shared/charts`.
