import { sql } from 'drizzle-orm';
import { MUSCLES } from '../../../src/app/shared/validation/gym.schema.js';
import { slugify } from '../catalog.js';
import { CATALOG_SEED } from './catalog-seed.js';
import { db, schema } from './index.js';

const names = new Set<string>();
for (const item of CATALOG_SEED) {
  const key = item.name.toLowerCase();
  if (names.has(key)) throw new Error(`Duplicate exercise: ${item.name}`);
  names.add(key);
  if (item.secondary.length > 3) throw new Error(`${item.name}: more than 3 secondary muscles`);
  if (item.secondary.includes(item.primary)) throw new Error(`${item.name}: primary muscle is also secondary`);
  for (const m of [item.primary, ...item.secondary]) if (!MUSCLES.includes(m)) throw new Error(`${item.name}: unknown muscle ${m}`);
}

const { exerciseCatalog } = schema;
await db
  .insert(exerciseCatalog)
  .values(
    CATALOG_SEED.map((item) => ({
      slug: slugify(item.name),
      name: item.name,
      aliases: item.aliases ?? [],
      primaryMuscle: item.primary,
      secondaryMuscles: item.secondary,
      equipment: item.equipment,
      pair: item.pair,
    })),
  )
  .onConflictDoUpdate({
    target: exerciseCatalog.slug,
    set: {
      name: sql`excluded.name`,
      aliases: sql`excluded.aliases`,
      primaryMuscle: sql`excluded.primary_muscle`,
      secondaryMuscles: sql`excluded.secondary_muscles`,
      equipment: sql`excluded.equipment`,
      pair: sql`excluded.pair`,
      updatedAt: sql`now()`,
    },
  });

const [{ total }] = (await db.select({ total: sql<number>`count(*)::int` }).from(exerciseCatalog)) as [{ total: number }];
console.log(`Seeded ${CATALOG_SEED.length} exercises; the library now has ${total}.`);
