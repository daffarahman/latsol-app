import { createHash } from 'node:crypto'
import { and, eq, isNull, notExists } from 'drizzle-orm'
import { assignPracticeQuestion, listPracticeQuestionPositions } from './practice-questions'
import { sessions } from './schema'

export const guestPracticeCookie = 'latsol_session'

export function hashPracticeToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function guestPracticeId(token: string | undefined | null) {
  return token && /^[a-f0-9]{64}$/.test(token) ? hashPracticeToken(token) : undefined
}

export async function claimGuestPractice(db: ReturnType<typeof practiceDb>, token: string | null, userId: string) {
  const id = guestPracticeId(token)
  if (!id) return false

  return db.transaction(async (tx) => {
    const accountPractice = tx.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId))
    const unclaimed = and(eq(sessions.id, id), isNull(sessions.userId), notExists(accountPractice))
    const [guest] = await tx.select({ questionOrder: sessions.questionOrder, position: sessions.position })
      .from(sessions).where(unclaimed)
    if (!guest) return false

    let questionOrder = guest.questionOrder
    if (questionOrder) {
      const existing = new Set(questionOrder)
      const all = await listPracticeQuestionPositions(tx, false)
      questionOrder = [...questionOrder, ...all.filter(position => !existing.has(position))]
      if (guest.position > existing.size) questionOrder = assignPracticeQuestion(questionOrder, guest.position - 1)
    }

    const [claimed] = await tx.update(sessions).set({ userId, questionOrder }).where(unclaimed)
      .returning({ id: sessions.id })
    return Boolean(claimed)
  })
}
