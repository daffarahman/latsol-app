import { randomInt, randomUUID } from 'node:crypto'
import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import { maxDeveloperCreditGrant } from '../../shared/account'
import { creditCodeListLimit, defaultCodeCredits, normalizeCreditCode } from '../../shared/credits'
import { practiceSet } from '../../shared/practice'
import { createPracticeQuestionOrder } from '../db/practice-questions'
import { creditCodes, sessions } from '../db/schema'

type Database = ReturnType<typeof practiceDb>

export async function addAccountCredits(db: Pick<Database, 'insert' | 'select'>, userId: string, amount: number) {
  const questionOrder = await createPracticeQuestionOrder(db, false)
  const [wallet] = await db.insert(sessions).values({
    id: randomUUID(), userId, credits: practiceSet.startingCredits + amount, questionOrder, runId: randomUUID(),
  })
    .onConflictDoUpdate({ target: sessions.userId, set: { credits: sql`${sessions.credits} + ${amount}` } })
    .returning({ credits: sessions.credits })
  return wallet!.credits
}

export async function listCreditCodes(db: Database, userId: string) {
  await requireDeveloper(db, userId)
  return db.select({
    code: creditCodes.code,
    credits: creditCodes.credits,
    redeemed: isNotNull(creditCodes.redeemedBy).mapWith(Boolean),
  }).from(creditCodes).where(eq(creditCodes.createdBy, userId))
    .orderBy(desc(creditCodes.createdAt), creditCodes.code).limit(creditCodeListLimit)
}

export async function createCreditCode(db: Database, userId: string, amount: unknown = defaultCodeCredits) {
  return db.transaction(async (tx) => {
    await requireDeveloper(tx, userId)
    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < 1 || amount > maxDeveloperCreditGrant) {
      throw createError({ statusCode: 400, statusMessage: 'Invalid credit amount' })
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const letters = Array.from({ length: 12 }, () => String.fromCharCode(65 + randomInt(26))).join('')
      const code = normalizeCreditCode(letters)!
      const [created] = await tx.insert(creditCodes).values({ code, credits: amount, createdBy: userId, createdAt: new Date() })
        .onConflictDoNothing({ target: creditCodes.code }).returning({ code: creditCodes.code, credits: creditCodes.credits })
      if (created) return { ...created, redeemed: false }
    }

    throw createError({ statusCode: 503, statusMessage: 'Could not generate a unique code' })
  })
}

export async function redeemCreditCode(db: Database, userId: string, input: unknown) {
  const code = typeof input === 'string' && input.length <= 64 ? normalizeCreditCode(input) : null
  if (!code) throw createError({ statusCode: 400, statusMessage: 'Invalid code format' })

  return db.transaction(async (tx) => {
    const [claimed] = await tx.update(creditCodes).set({ redeemedBy: userId })
      .where(and(eq(creditCodes.code, code), isNull(creditCodes.redeemedBy)))
      .returning({ credits: creditCodes.credits })
    if (claimed) {
      const credits = await addAccountCredits(tx, userId, claimed.credits)
      return { credits, added: claimed.credits }
    }

    const [existing] = await tx.select({ redeemedBy: creditCodes.redeemedBy }).from(creditCodes).where(eq(creditCodes.code, code))
    if (!existing) throw createError({ statusCode: 404, statusMessage: 'Credit code not found' })
    if (existing.redeemedBy !== userId) throw createError({ statusCode: 409, statusMessage: 'Credit code already redeemed' })

    // A retry after a lost response returns the wallet without granting credits again.
    const [wallet] = await tx.select({ credits: sessions.credits }).from(sessions).where(eq(sessions.userId, userId))
    return { credits: wallet?.credits ?? practiceSet.startingCredits, added: 0 }
  })
}
