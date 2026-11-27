import { randomInt } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { questions } from './schema'

export async function listPracticeQuestionPositions(db: Pick<ReturnType<typeof practiceDb>, 'select'>, isGuest: boolean) {
  const rows = await db.select({ position: questions.position }).from(questions)
    .where(isGuest ? eq(questions.guestEligible, true) : undefined).orderBy(questions.position)
  return rows.map(question => question.position)
}

export function assignPracticeQuestion(order: number[], index: number) {
  if (index >= order.length) return order

  // The earlier positions are already assigned. Draw from the remaining positions only.
  const picked = randomInt(index, order.length)
  const assigned = [...order]
  assigned[index] = order[picked]!
  assigned[picked] = order[index]!
  return assigned
}

export async function createPracticeQuestionOrder(db: Pick<ReturnType<typeof practiceDb>, 'select'>, isGuest: boolean) {
  const order = await listPracticeQuestionPositions(db, isGuest)
  if (!order.length) throw createError({ statusCode: 503, statusMessage: 'Practice questions are unavailable' })
  return assignPracticeQuestion(order, 0)
}
