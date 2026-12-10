import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { auth } from './auth.js';
import { requireAdmin, requireUser, type AppEnv } from './http.js';
import { adminRoutes } from './routes/admin.js';
import { catalogRoutes } from './routes/catalog.js';
import { planRoutes } from './routes/plans.js';
import { profileRoutes } from './routes/profile.js';
import { statsRoutes } from './routes/stats.js';
import { todayRoutes } from './routes/today.js';
import { weightRoutes } from './routes/weights.js';
import { workoutRoutes } from './routes/workouts.js';

export const app = new Hono<AppEnv>().basePath('/api');

app.on(['GET', 'POST'], '/auth/*', (c) => auth.handler(c.req.raw));

app.use('/today/*', requireUser);
app.use('/plans/*', requireUser);
app.use('/workouts/*', requireUser);
app.use('/stats/*', requireUser);
app.use('/catalog/*', requireUser);
app.use('/profile/*', requireUser);
app.use('/weights/*', requireUser);
app.use('/admin/*', requireAdmin);

app.route('/today', todayRoutes);
app.route('/plans', planRoutes);
app.route('/workouts', workoutRoutes);
app.route('/stats', statsRoutes);
app.route('/catalog', catalogRoutes);
app.route('/profile', profileRoutes);
app.route('/weights', weightRoutes);
app.route('/admin', adminRoutes);

app.notFound((c) => c.json({ error: 'Not found.' }, 404));
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: 'Something went wrong. Please try again.' }, 500);
});
