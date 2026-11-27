import { and, eq, sql } from 'drizzle-orm'
import { getPracticeAttemptsRemaining, practiceSet, type PracticeState } from '../../shared/practice'
import { answers, questions, sessions } from '../db/schema'
import { practiceSessionWhere, type PracticeSession } from './practice-session'

export async function getPracticeState(db: ReturnType<typeof practiceDb>, practice?: PracticeSession): Promise<PracticeState> {
  if (!practice) return { stage: 'ready' }

  const questionPosition = sql<number>`coalesce(json_extract(${sessions.questionOrder}, '$[' || (${sessions.position} - 1) || ']'), ${sessions.position})`
  const [row] = await db.select().from(sessions)
    .leftJoin(questions, eq(questions.position, questionPosition))
    .leftJoin(answers, and(eq(answers.sessionId, sessions.id), eq(answers.position, questionPosition)))
    .where(practiceSessionWhere(practice))
  if (!row) return { stage: 'ready' }

  const { practice_sessions: session, practice_answers: answer, questions: question } = row
  const questionCount = session.questionOrder?.length ?? practiceSet.questionCount
  const isGuest = !practice.userId
  if (session.position > questionCount) {
    const results = await db.select({
      position: answers.position,
      topic: questions.topic,
      result: answers.result,
      wrongCount: answers.wrongCount,
    }).from(answers).innerJoin(questions, eq(answers.position, questions.position))
      .where(eq(answers.sessionId, practice.id))

    const practicePositions = new Map(session.questionOrder?.map((position, index) => [position, index + 1]))

    return {
      stage: 'complete',
      credits: session.credits,
      isGuest,
      runId: session.runId,
      results: results.flatMap(({ result, ...row }) => result === 'wrong' ? [] : [{
        ...row, result, position: practicePositions.get(row.position) ?? row.position,
      }]).sort((a, b) => a.position - b.position),
    }
  }

  if (!question || answer?.result === 'skipped') {
    throw createError({ statusCode: 500, statusMessage: 'The active question is unavailable' })
  }

  const hasSolution = answer?.result === 'correct' || answer?.result === 'revealed'
  return {
    stage: 'active',
    credits: session.credits,
    isGuest,
    runId: session.runId,
    attemptsRemaining: getPracticeAttemptsRemaining(answer?.wrongCount ?? 0, answer?.result),
    questionCount,
    question: { position: session.position, topic: question.topic, prompt: question.prompt, choices: question.choices },
    result: answer?.result ?? null,
    selectedChoice: answer?.selectedChoice ?? null,
    hint: answer?.result === 'wrong' ? question.hint : null,
    solution: hasSolution ? { correctChoice: question.correctChoice, steps: question.steps } : null,
  }
}
