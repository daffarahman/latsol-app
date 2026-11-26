import { createHash } from 'node:crypto'
import { and, eq, isNull, notExists } from 'drizzle-orm'
import { questions, sessions } from './schema'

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

  const accountPractice = db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId))
  const unclaimed = and(eq(sessions.id, id), isNull(sessions.userId), notExists(accountPractice))
  const [guest] = await db.select({ questionOrder: sessions.questionOrder }).from(sessions).where(unclaimed)
  if (!guest) return false

  let questionOrder = guest.questionOrder
  if (questionOrder) {
    const existing = new Set(questionOrder)
    const all = await db.select({ position: questions.position }).from(questions).orderBy(questions.position)
    questionOrder = [...questionOrder, ...all.map(question => question.position).filter(position => !existing.has(position))]
  }

  const [claimed] = await db.update(sessions).set({ userId, questionOrder }).where(unclaimed)
    .returning({ id: sessions.id })
  return Boolean(claimed)
}
