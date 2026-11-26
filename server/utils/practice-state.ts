import { and, eq } from 'drizzle-orm'
import { practiceSet, type PracticeState } from '../../shared/practice'
import { answers, questions, sessions } from '../db/schema'

export async function getPracticeState(db: ReturnType<typeof practiceDb>, id?: string): Promise<PracticeState> {
  if (!id) return { stage: 'ready' }

  const [row] = await db.select().from(sessions)
    .leftJoin(questions, eq(sessions.position, questions.position))
    .leftJoin(answers, and(eq(answers.sessionId, sessions.id), eq(answers.position, sessions.position)))
    .where(eq(sessions.id, id))
  if (!row) return { stage: 'ready' }

  const { practice_sessions: session, practice_answers: answer, questions: question } = row
  if (session.position > practiceSet.questionCount) {
    const results = await db.select({
      position: answers.position,
      topic: questions.topic,
      result: answers.result,
      wrongCount: answers.wrongCount,
    }).from(answers).innerJoin(questions, eq(answers.position, questions.position))
      .where(eq(answers.sessionId, id))
      .orderBy(answers.position)

    return {
      stage: 'complete',
      credits: session.credits,
      results: results.flatMap(({ result, ...row }) => result === 'wrong' ? [] : [{ ...row, result }]),
    }
  }

  if (!question || answer?.result === 'skipped') {
    throw createError({ statusCode: 500, statusMessage: 'The active question is unavailable' })
  }

  const hasSolution = answer?.result === 'correct' || answer?.result === 'revealed'
  return {
    stage: 'active',
    credits: session.credits,
    question: { position: question.position, topic: question.topic, prompt: question.prompt, choices: question.choices },
    result: answer?.result ?? null,
    selectedChoice: answer?.selectedChoice ?? null,
    hint: answer?.result === 'wrong' ? question.hint : null,
    solution: hasSolution ? { correctChoice: question.correctChoice, steps: question.steps } : null,
  }
}
