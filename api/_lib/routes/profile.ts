import { and, eq, isNull, or } from 'drizzle-orm';
import { Hono } from 'hono';
import type { Profile } from '../../../src/app/shared/validation/api.types.js';
import { profileInput } from '../../../src/app/shared/validation/gym.schema.js';
import { db, schema } from '../db/index.js';
import { body, type AppEnv } from '../http.js';

const { user, workouts } = schema;

export const profileRoutes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const [row] = await db.select({ bodyWeight: user.bodyWeight }).from(user).where(eq(user.id, c.get('userId')));
    return c.json<Profile>({ bodyWeight: row?.bodyWeight ?? null });
  })
  .put('/', async (c) => {
    const userId = c.get('userId');
    const { bodyWeight } = await body(c, profileInput);
    // Past workouts keep the body weight they were logged with; ones logged without any take this value.
    await db.batch([
      db.update(user).set({ bodyWeight }).where(eq(user.id, userId)),
      db
        .update(workouts)
        .set({ bodyWeight })
        .where(and(eq(workouts.userId, userId), or(eq(workouts.status, 'in_progress'), isNull(workouts.bodyWeight)))),
    ]);
    return c.json<Profile>({ bodyWeight });
  });
