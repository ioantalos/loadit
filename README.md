# LoadIt

Plan your training week, log every set, and track your progress.

- Build a plan with 1–7 training days a week, each with its own exercises and targets.
- **Today** shows the training (with last time's reps × kg for every exercise) or a rest day.
- Log sets as you go, then browse your **history** and **progress** charts.
- Light and dark themes, mobile-first.

Live at [gym.binary-art.com](https://gym.binary-art.com).

## Stack

Angular 21 (signals, zoneless) · Hono on a Vercel Function · Neon Postgres + Drizzle · Better Auth (email + Google)

## Development

```bash
npm install
vercel link && vercel env pull .env.local   # DATABASE_URL, BETTER_AUTH_SECRET, …
npm run db:migrate
npm start                                   # web on :4200, API on :3001 (proxied)
```

See `CLAUDE.md` for commands, architecture and conventions, and `.env.example` for the env vars.
