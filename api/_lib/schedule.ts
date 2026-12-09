import { and, eq, gte, lte, or } from 'drizzle-orm';
import type { Plan, PlanDay } from '../../src/app/shared/validation/api.types.js';
import { addDays, weekday } from './dates.js';
import { db, schema } from './db/index.js';

export interface Move {
  planDayId: string;
  fromDate: string;
  toDate: string;
  createdAt: Date;
}

const { scheduleMoves } = schema;
/** How far a shift may push days before the last one is dropped. */
const MAX_SHIFT = 7;

export async function loadMoves(userId: string, from: string, to: string): Promise<Move[]> {
  return db
    .select({ planDayId: scheduleMoves.planDayId, fromDate: scheduleMoves.fromDate, toDate: scheduleMoves.toDate, createdAt: scheduleMoves.createdAt })
    .from(scheduleMoves)
    .where(
      and(
        eq(scheduleMoves.userId, userId),
        or(and(gte(scheduleMoves.toDate, from), lte(scheduleMoves.toDate, to)), and(gte(scheduleMoves.fromDate, from), lte(scheduleMoves.fromDate, to))),
      ),
    );
}

const movedAway = (moves: Move[], planDayId: string, date: string) => moves.some((m) => m.planDayId === planDayId && m.fromDate === date);

/** The plan day to train on `date`: one moved there, else the weekday's own, unless it was moved away. */
export function scheduledDay(plan: Plan, moves: Move[], date: string): PlanDay | null {
  const movedIn = moves
    .filter((m) => m.toDate === date && !movedAway(moves, m.planDayId, date))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((m) => plan.days.find((d) => d.id === m.planDayId))
    .find((d) => d !== undefined);
  if (movedIn) return movedIn;
  const own = plan.days.find((d) => d.weekday === weekday(date));
  return own && !movedAway(moves, own.id, date) ? own : null;
}

/** Whether `date` had a training that was moved somewhere else. */
export const anyMovedAway = (moves: Move[], date: string) => moves.some((m) => m.fromDate === date);

/**
 * Pushes the training on `date` to the next day, and whatever that day had on by one more, until a rest day
 * takes the last one. Returns the moves to insert, in order.
 */
export function shiftFrom(plan: Plan, moves: Move[], date: string): Omit<Move, 'createdAt'>[] {
  const out: Omit<Move, 'createdAt'>[] = [];
  let carry = scheduledDay(plan, moves, date);
  let from = date;
  for (let i = 0; carry && i < MAX_SHIFT; i++) {
    const to = addDays(from, 1);
    const occupant = scheduledDay(plan, moves, to);
    out.push({ planDayId: carry.id, fromDate: from, toDate: to });
    carry = occupant;
    from = to;
  }
  return out;
}
