import type { Context, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as z from 'zod/mini';
import { auth } from './auth.js';

export interface AppEnv {
  Variables: { userId: string; adminId?: string };
}

export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) throw new HTTPException(401, { message: 'Not signed in.' });
  c.set('userId', session.user.id);
  await next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) throw new HTTPException(401, { message: 'Not signed in.' });
  if (session.user.role !== 'admin' || !session.user.emailVerified) {
    throw new HTTPException(403, { message: 'Admins only.' });
  }
  c.set('userId', session.user.id);
  c.set('adminId', session.user.id);
  await next();
};

export async function body<T extends z.ZodMiniType>(c: Context, schema: T): Promise<z.infer<T>> {
  const raw: unknown = await c.req.json().catch(() => {
    throw new HTTPException(400, { message: 'Invalid JSON body.' });
  });
  const result = z.safeParse(schema, raw);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new HTTPException(400, { message: first?.message ?? 'Invalid input.' });
  }
  return result.data;
}

export function notFound(what = 'Not found.'): never {
  throw new HTTPException(404, { message: what });
}

export function queryDate(c: Context): string {
  const value = c.req.query('date');
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Date().toISOString().slice(0, 10);
}
