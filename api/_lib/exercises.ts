import { and, eq, inArray } from 'drizzle-orm';
import { db, schema } from './db/index.js';

export async function ownedExerciseIds(userId: string, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db
    .select({ id: schema.exercises.id })
    .from(schema.exercises)
    .where(and(eq(schema.exercises.userId, userId), inArray(schema.exercises.id, [...new Set(ids)])));
  return new Set(rows.map((r) => r.id));
}

