import { createHash, randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { practiceSet } from '../../shared/practice'
import { sessions } from '../db/schema'

const cookieName = 'latsol_session'

function sessionId(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function getPracticeSession(event: H3Event) {
  const token = getCookie(event, cookieName)
  return token && /^[a-f0-9]{64}$/.test(token) ? sessionId(token) : undefined
}

export async function startPracticeSession(event: H3Event) {
  const db = practiceDb(event)
  const existingId = getPracticeSession(event)
  if (existingId) {
    const [existing] = await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.id, existingId))
    if (existing) return existing.id
  }

  const token = randomBytes(32).toString('hex')
  const id = sessionId(token)
  await db.insert(sessions).values({ id, credits: practiceSet.startingCredits })
  setCookie(event, cookieName, token, {
    httpOnly: true,
    secure: getRequestURL(event, { xForwardedProto: true }).protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 90,
  })
  return id
}
