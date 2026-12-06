import { and, eq, inArray, sql } from 'drizzle-orm';
import { db, schema } from './db/index.js';

const key = (name: string) => name.trim().toLowerCase();

export async function ensureExercises(userId: string, names: string[]): Promise<Map<string, string>> {
  const unique = [...new Map(names.map((n) => [key(n), n.trim()])).entries()];
  if (unique.length === 0) return new Map();
  await db
    .insert(schema.exercises)
    .values(unique.map(([, name]) => ({ userId, name })))
    .onConflictDoNothing();
  const rows = await db
    .select({ id: schema.exercises.id, name: schema.exercises.name })
    .from(schema.exercises)
    .where(
      and(
        eq(schema.exercises.userId, userId),
        inArray(
          sql`lower(${schema.exercises.name})`,
          unique.map(([k]) => k),
        ),
      ),
    );
  return new Map(rows.map((r) => [key(r.name), r.id]));
}

export async function ownedExerciseIds(userId: string, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db
    .select({ id: schema.exercises.id })
    .from(schema.exercises)
    .where(and(eq(schema.exercises.userId, userId), inArray(schema.exercises.id, [...new Set(ids)])));
  return new Set(rows.map((r) => r.id));
}

export { key as exerciseKey };
