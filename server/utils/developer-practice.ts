import { randomUUID } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { maxDeveloperCreditGrant, type DeveloperPractice } from '../../shared/account'
import { practiceSet } from '../../shared/practice'
import { actions, answers, sessions } from '../db/schema'

type Database = ReturnType<typeof practiceDb>
type PracticeStore = Pick<Database, 'select' | '$count'>

export async function getDeveloperPractice(db: PracticeStore, userId: string): Promise<DeveloperPractice> {
  const [current] = await db.select({
    credits: sessions.credits,
    position: sessions.position,
    questionCount: sql<number>`coalesce(json_array_length(${sessions.questionOrder}), ${practiceSet.questionCount})`,
    attempted: db.$count(answers, eq(answers.sessionId, sessions.id)),
  }).from(sessions).where(eq(sessions.userId, userId))

  return current ?? { credits: practiceSet.startingCredits, position: 1, questionCount: practiceSet.questionCount, attempted: 0 }
}

export async function updateDeveloperPractice(db: Database, userId: string, body: unknown) {
  return db.transaction(async (tx) => {
    await requireDeveloper(tx, userId)

    const { kind, amount } = (body ?? {}) as { kind?: unknown, amount?: unknown }
    if (kind === 'credits' && typeof amount === 'number' && Number.isInteger(amount) && amount >= 1 && amount <= maxDeveloperCreditGrant) {
      await addAccountCredits(tx, userId, amount)
    } else if (kind === 'reset') {
      const [current] = await tx.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId))
      if (current) {
        await tx.delete(answers).where(eq(answers.sessionId, current.id))
        await tx.delete(actions).where(eq(actions.sessionId, current.id))
        // A new run ID invalidates requests from tabs still showing the previous run.
        await tx.update(sessions).set({ runId: randomUUID(), position: 1, questionOrder: null }).where(eq(sessions.id, current.id))
      }
    } else {
      throw createError({ statusCode: 400, statusMessage: 'Invalid developer action' })
    }

    return getDeveloperPractice(tx, userId)
  })
}
