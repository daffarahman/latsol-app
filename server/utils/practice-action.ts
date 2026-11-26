import { and, eq } from 'drizzle-orm'
import { choiceLetters, getPracticeActionCost, practiceSet, type PracticeRequest } from '../../shared/practice'
import { actions, answers, questions, sessions } from '../db/schema'
import { practiceSessionWhere, type PracticeSession } from './practice-session'

const uuidPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i

export function parsePracticeRequest(body: unknown): PracticeRequest {
  if (typeof body !== 'object' || body === null) throw invalidRequest()

  const { kind, position, requestId, choice, isGuest, runId } = body as Record<string, unknown>
  if (typeof position !== 'number' || !Number.isInteger(position) || position < 1 || position > practiceSet.questionCount ||
    typeof requestId !== 'string' || !uuidPattern.test(requestId) ||
    (isGuest !== undefined && typeof isGuest !== 'boolean') ||
    (runId != null && (typeof runId !== 'string' || !uuidPattern.test(runId)))) {
    throw invalidRequest()
  }

  if (kind === 'answer' && typeof choice === 'number' && Number.isInteger(choice) && choice >= 0 && choice < choiceLetters.length) {
    return { kind, position, requestId, choice, isGuest, runId }
  }
  if (kind === 'skip' || kind === 'reveal' || kind === 'next') return { kind, position, requestId, isGuest, runId }
  throw invalidRequest()
}

function invalidRequest() {
  return createError({ statusCode: 400, statusMessage: 'Invalid practice request' })
}

export async function applyPracticeAction(db: ReturnType<typeof practiceDb>, practice: PracticeSession, action: PracticeRequest) {
  const { id } = practice
  await db.transaction(async (tx) => {
    const [session] = await tx.select().from(sessions).where(practiceSessionWhere(practice))
    if (!session) throw createError({ statusCode: 401, statusMessage: 'Practice session expired' })
    if (session.runId !== (action.runId ?? null)) {
      throw createError({ statusCode: 409, statusMessage: 'Practice run changed' })
    }
    const questionPosition = session.questionOrder ? session.questionOrder[action.position - 1] : action.position

    const [previous] = await tx.select({ kind: actions.kind, position: actions.position }).from(actions)
      .where(and(eq(actions.sessionId, id), eq(actions.requestId, action.requestId)))
    if (previous) {
      if (previous.kind !== action.kind || previous.position !== questionPosition) throw invalidRequest()
      return
    }

    if (session.position !== action.position || !questionPosition) {
      throw createError({ statusCode: 409, statusMessage: 'The question has changed' })
    }

    const [answer] = await tx.select().from(answers)
      .where(and(eq(answers.sessionId, id), eq(answers.position, questionPosition)))
    const resolved = answer?.result === 'correct' || answer?.result === 'revealed'
    const allowed = action.kind === 'next' ? resolved : !resolved && (action.kind !== 'reveal' || answer?.result === 'wrong')
    if (!allowed) throw createError({ statusCode: 409, statusMessage: 'The question has already been updated' })

    const questionCount = session.questionOrder?.length ?? practiceSet.questionCount
    const spend = getPracticeActionCost(action.kind, answer?.result, action.position < questionCount)
    if (spend > session.credits) throw createError({ statusCode: 409, statusMessage: 'Insufficient credits' })

    if (action.kind === 'answer') {
      const [question] = await tx.select({ correctChoice: questions.correctChoice })
        .from(questions).where(eq(questions.position, questionPosition))
      if (!question) throw createError({ statusCode: 500, statusMessage: 'The active question is unavailable' })

      const correct = question.correctChoice === action.choice
      const response = {
        wrongCount: (answer?.wrongCount ?? 0) + (correct ? 0 : 1),
        selectedChoice: action.choice,
        result: correct ? 'correct' as const : 'wrong' as const,
      }
      await tx.insert(answers).values({ sessionId: id, position: questionPosition, ...response })
        .onConflictDoUpdate({ target: [answers.sessionId, answers.position], set: response })
    }

    if (action.kind === 'skip' || action.kind === 'reveal') {
      const result = action.kind === 'skip' ? 'skipped' : 'revealed'
      await tx.insert(answers).values({
        sessionId: id,
        position: questionPosition,
        result,
        wrongCount: answer?.wrongCount ?? 0,
        selectedChoice: answer?.selectedChoice ?? null,
      }).onConflictDoUpdate({ target: [answers.sessionId, answers.position], set: { result } })
    }

    const advance = action.kind === 'next' || action.kind === 'skip'
    if (advance || spend) {
      await tx.update(sessions).set({
        position: session.position + (advance ? 1 : 0),
        credits: session.credits - spend,
      }).where(eq(sessions.id, id))
    }

    await tx.insert(actions).values({
      sessionId: id, position: questionPosition, requestId: action.requestId, kind: action.kind, creditDelta: -spend,
    })
  })
}
