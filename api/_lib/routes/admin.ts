import { eq, ne, sql } from 'drizzle-orm';
import { Hono, type MiddlewareHandler } from 'hono';
import type { AdminUser } from '../../../src/app/shared/validation/api.types.js';
import { db, schema } from '../db/index.js';
import { catalogExerciseInput } from '../../../src/app/shared/validation/gym.schema.js';
import { createCatalogExercise, updateCatalogExercise } from '../catalog.js';
import { body, notFound, type AppEnv } from '../http.js';
import { planRoutes } from './plans.js';

const { user } = schema;

const columns = {
  id: user.id,
  name: user.name,
  email: user.email,
  emailVerified: user.emailVerified,
  role: user.role,
  createdAt: user.createdAt,
  workoutCount: sql<number>`(select count(*) from workouts w where w.user_id = "user".id and w.status = 'done')`.mapWith(Number),
  lastWorkoutDate: sql<string | null>`(select max(w.date)::text from workouts w where w.user_id = "user".id and w.status = 'done')`,
  planCount: sql<number>`(select count(*) from plans p where p.user_id = "user".id)`.mapWith(Number),
  activePlanName: sql<string | null>`(select p.name from plans p where p.user_id = "user".id and p.is_active limit 1)`,
};

const toAdminUser = (r: Omit<AdminUser, 'createdAt'> & { createdAt: Date }): AdminUser => ({
  ...r,
  createdAt: r.createdAt.toISOString(),
});

// Runs plan routes as the target user: they read `userId` from the context.
const asTargetUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const targetId = c.req.param('userId') ?? '';
  const [target] = await db.select({ id: user.id }).from(user).where(eq(user.id, targetId));
  if (!target) notFound('User not found.');
  c.set('userId', target.id);
  await next();
};

export const adminRoutes = new Hono<AppEnv>()
  .get('/users', async (c) => {
    const rows = await db
      .select(columns)
      .from(user)
      .where(ne(user.id, c.get('adminId') ?? ''))
      .orderBy(user.name);
    return c.json(rows.map(toAdminUser));
  })
  .get('/users/:userId', async (c) => {
    const [row] = await db.select(columns).from(user).where(eq(user.id, c.req.param('userId')));
    return row ? c.json(toAdminUser(row)) : notFound('User not found.');
  })
  .post('/catalog', async (c) => c.json(await createCatalogExercise(await body(c, catalogExerciseInput), c.get('adminId') ?? ''), 201))
  .put('/catalog/:id', async (c) => c.json(await updateCatalogExercise(c.req.param('id'), await body(c, catalogExerciseInput))))
  .use('/users/:userId/plans/*', asTargetUser)
  .route('/users/:userId/plans', planRoutes);
