import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db, schema } from './db/index.js';

const env = (key: string) => process.env[key] ?? '';

export const auth = betterAuth({
  basePath: '/api/auth',
  baseURL: env('BETTER_AUTH_URL') || undefined,
  secret: env('BETTER_AUTH_SECRET'),
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
  }),
  emailAndPassword: { enabled: true, minPasswordLength: 8, autoSignIn: true },
  socialProviders:
    env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET')
      ? { google: { clientId: env('GOOGLE_CLIENT_ID'), clientSecret: env('GOOGLE_CLIENT_SECRET') } }
      : {},
  account: { accountLinking: { enabled: true, trustedProviders: ['google'], requireLocalEmailVerified: false } },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24, cookieCache: { enabled: true, maxAge: 300 } },
  advanced: { database: { generateId: () => crypto.randomUUID() } },
});
