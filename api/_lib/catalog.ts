import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import type { CatalogExercise } from '../../src/app/shared/validation/api.types.js';
import type { CatalogExerciseInput } from '../../src/app/shared/validation/gym.schema.js';
import { db, schema } from './db/index.js';

const { exerciseCatalog, exercises } = schema;

export const slugify = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const isBodyweight = sql<boolean>`coalesce(${exerciseCatalog.equipment} = 'bodyweight', false)`;
export const isPair = sql<boolean>`coalesce(${exerciseCatalog.pair}, false)`;

const columns = {
  id: exerciseCatalog.id,
  name: exerciseCatalog.name,
  aliases: exerciseCatalog.aliases,
  primaryMuscle: exerciseCatalog.primaryMuscle,
  secondaryMuscles: exerciseCatalog.secondaryMuscles,
  equipment: exerciseCatalog.equipment,
  pair: exerciseCatalog.pair,
};

export async function listCatalog(): Promise<CatalogExercise[]> {
  return db.select(columns).from(exerciseCatalog).orderBy(asc(exerciseCatalog.name));
}

function values(input: CatalogExerciseInput) {
  const name = input.name.trim();
  const aliases = [...new Set(input.aliases.map((a) => a.trim()).filter((a) => a && a.toLowerCase() !== name.toLowerCase()))];
  return { name, slug: slugify(name), aliases, primaryMuscle: input.primaryMuscle, secondaryMuscles: input.secondaryMuscles, equipment: input.equipment, pair: input.equipment === 'dumbbell' && (input.pair ?? true) };
}

async function assertNameFree(name: string, exceptId?: string) {
  const [clash] = await db
    .select({ id: exerciseCatalog.id })
    .from(exerciseCatalog)
    .where(sql`lower(${exerciseCatalog.name}) = ${name.toLowerCase()} or ${exerciseCatalog.slug} = ${slugify(name)}`);
  if (clash && clash.id !== exceptId) throw new HTTPException(409, { message: 'An exercise with this name already exists.' });
}

export async function createCatalogExercise(input: CatalogExerciseInput, createdBy: string): Promise<CatalogExercise> {
  const row = values(input);
  await assertNameFree(row.name);
  const [created] = await db.insert(exerciseCatalog).values({ ...row, createdBy }).returning(columns);
  return created!;
}

export async function updateCatalogExercise(id: string, input: CatalogExerciseInput): Promise<CatalogExercise> {
  const row = values(input);
  await assertNameFree(row.name, id);
  const [updated] = await db.update(exerciseCatalog).set(row).where(eq(exerciseCatalog.id, id)).returning(columns);
  if (!updated) throw new HTTPException(404, { message: 'Exercise not found.' });
  // Users' copies carry the official name, which history and progress read.
  await db.update(exercises).set({ name: updated.name }).where(eq(exercises.catalogId, id));
  return updated;
}

/** Maps library ids to the user's own exercise ids, creating the user's copies as needed. */
export async function ensureUserExercises(userId: string, catalogIds: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(catalogIds)];
  if (unique.length === 0) return new Map();
  const entries = await db
    .select({ id: exerciseCatalog.id, name: exerciseCatalog.name })
    .from(exerciseCatalog)
    .where(inArray(exerciseCatalog.id, unique));
  if (entries.length !== unique.length) throw new HTTPException(400, { message: 'Unknown exercise. Choose one from the list.' });

  // Adopt older exercises with the same name so their history carries over.
  for (const entry of entries) {
    await db
      .update(exercises)
      .set({ catalogId: entry.id, name: entry.name })
      .where(
        and(
          eq(exercises.userId, userId),
          isNull(exercises.catalogId),
          sql`lower(${exercises.name}) = ${entry.name.toLowerCase()}`,
          sql`not exists (select 1 from exercises x where x.user_id = ${userId} and x.catalog_id = ${entry.id})`,
        ),
      );
  }
  await db
    .insert(exercises)
    .values(entries.map((entry) => ({ userId, catalogId: entry.id, name: entry.name })))
    .onConflictDoNothing();
  const rows = await db
    .select({ id: exercises.id, catalogId: exercises.catalogId })
    .from(exercises)
    .where(and(eq(exercises.userId, userId), inArray(exercises.catalogId, unique)));
  if (rows.length !== unique.length) {
    throw new HTTPException(409, { message: 'One of these exercises clashes with an older exercise of the same name.' });
  }
  return new Map(rows.map((r) => [r.catalogId!, r.id]));
}
