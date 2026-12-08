import { Hono } from 'hono';
import { listCatalog } from '../catalog.js';
import type { AppEnv } from '../http.js';

export const catalogRoutes = new Hono<AppEnv>().get('/', async (c) => c.json(await listCatalog()));
