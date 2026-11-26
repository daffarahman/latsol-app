import { randomBytes, randomUUID } from 'node:crypto'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { practiceSet } from '../../shared/practice'
import { guestPracticeCookie, guestPracticeId, hashPracticeToken } from '../db/guest-practice'
import { questions, sessions } from '../db/schema'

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
    const [created] = await db.insert(sessions).values({ ...candidate, credits: practiceSet.startingCredits })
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
  const guestQuestions = await db.select({ position: questions.position }).from(questions)
    .where(eq(questions.guestEligible, true)).orderBy(sql`random()`)
  if (!guestQuestions.length) throw createError({ statusCode: 503, statusMessage: 'Guest questions are unavailable' })

  const questionOrder = guestQuestions.map(question => question.position)
  await db.insert(sessions).values({ id, credits: practiceSet.startingCredits, questionOrder })
  setCookie(event, guestPracticeCookie, token, {
    httpOnly: true,
    secure: getRequestURL(event, { xForwardedProto: true }).protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 90,
  })
  return { id }
}
