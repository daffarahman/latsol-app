import { randomBytes, randomUUID } from 'node:crypto'
import { and, eq, isNull } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { practiceSet } from '../../shared/practice'
import { guestPracticeCookie, guestPracticeId, hashPracticeToken } from '../db/guest-practice'
import { createPracticeQuestionOrder } from '../db/practice-questions'
import { actions, answers, sessions } from '../db/schema'

type Database = ReturnType<typeof practiceDb>

export interface PracticeSession {
  id: string
  userId?: string
}

export function practiceSessionWhere({ id, userId }: PracticeSession) {
  return and(eq(sessions.id, id), userId ? eq(sessions.userId, userId) : isNull(sessions.userId))
}

function readGuestPractice(event: H3Event): PracticeSession | undefined {
  const id = guestPracticeId(getCookie(event, guestPracticeCookie))
  if (id) return { id }
}

async function findAccountPractice(db: ReturnType<typeof practiceDb>, userId: string) {
  const [session] = await db.select({ id: sessions.id })
    .from(sessions).where(eq(sessions.userId, userId))
  if (session) return { id: session.id, userId }
}

export async function getPracticeSession(event: H3Event) {
  const user = await getAccountUser(event)
  return user ? findAccountPractice(practiceDb(event), user.id) : readGuestPractice(event)
}

export async function startPracticeSession(event: H3Event): Promise<PracticeSession> {
  const db = practiceDb(event)
  const user = await getAccountUser(event)
  if (user) {
    const candidate = { id: randomUUID(), userId: user.id }
    const questionOrder = await createPracticeQuestionOrder(db, false)
    const [created] = await db.insert(sessions).values({
      ...candidate, credits: practiceSet.startingCredits, questionOrder, runId: randomUUID(),
    })
      .onConflictDoNothing({ target: sessions.userId }).returning({ id: sessions.id })
    if (created) return candidate

    const existing = await findAccountPractice(db, user.id)
    if (existing) return existing
    throw createError({ statusCode: 500, statusMessage: 'The account practice is unavailable' })
  }

  const guest = readGuestPractice(event)
  if (guest) {
    const [existing] = await db.select({ id: sessions.id }).from(sessions).where(practiceSessionWhere(guest))
    if (existing) return guest
  }

  const token = randomBytes(32).toString('hex')
  const id = hashPracticeToken(token)
  const questionOrder = await createPracticeQuestionOrder(db, true)
  await db.insert(sessions).values({ id, credits: practiceSet.startingCredits, questionOrder, runId: randomUUID() })
  setCookie(event, guestPracticeCookie, token, {
    httpOnly: true,
    secure: getRequestURL(event, { xForwardedProto: true }).protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 90,
  })
  return { id }
}

export async function resetPracticeRun(db: Pick<Database, 'select' | 'delete' | 'update'>, practice: PracticeSession) {
  const { id, userId } = practice
  const questionOrder = await createPracticeQuestionOrder(db, !userId)
  await db.delete(answers).where(eq(answers.sessionId, id))
  await db.delete(actions).where(eq(actions.sessionId, id))
  await db.update(sessions).set({ position: 1, questionOrder, runId: randomUUID() }).where(practiceSessionWhere(practice))
}

export async function restartCompletedPractice(db: Database, practice: PracticeSession, runId: string | null) {
  await db.transaction(async (tx) => {
    const [session] = await tx.select().from(sessions).where(practiceSessionWhere(practice))
    if (!session) throw createError({ statusCode: 401, statusMessage: 'Practice session expired' })
    if (session.runId !== runId || session.position <= (session.questionOrder?.length ?? practiceSet.questionCount)) return
    await resetPracticeRun(tx, practice)
  })
}
