import { and, count, desc, eq, sql } from 'drizzle-orm'
import { getQuestionHistoryPage, getQuestionHistorySearch } from '../../../shared/question-history'
import { correctAnswerHistory, questions, sessions } from '../../db/schema'

const pageSize = 8

export default defineEventHandler(async (event) => {
  const { id } = await requireAccountUser(event)
  const db = practiceDb(event)
  const { halaman, cari } = getQuery(event)
  const page = getQuestionHistoryPage(halaman)
  const keywords = getQuestionHistorySearch(cari).toLowerCase().split(/\s+/).filter(Boolean)
  const searchable = sql`lower(${questions.topic} || ' ' || ${questions.prompt})`
  const filter = and(eq(sessions.userId, id), ...keywords.map(word => sql`instr(${searchable}, ${word}) > 0`))

  const [tally] = await db.select({ total: count() }).from(correctAnswerHistory)
    .innerJoin(sessions, eq(sessions.id, correctAnswerHistory.sessionId))
    .innerJoin(questions, eq(questions.position, correctAnswerHistory.questionPosition))
    .where(filter)
  const totalPages = Math.max(1, Math.ceil((tally?.total ?? 0) / pageSize))
  const currentPage = Math.min(page, totalPages)

  const rows = await db.select({
    id: correctAnswerHistory.id,
    answeredAt: correctAnswerHistory.answeredAt,
    topic: questions.topic,
    prompt: questions.prompt,
    choices: questions.choices,
    correctChoice: questions.correctChoice,
    steps: questions.steps,
  }).from(correctAnswerHistory)
    .innerJoin(sessions, eq(sessions.id, correctAnswerHistory.sessionId))
    .innerJoin(questions, eq(questions.position, correctAnswerHistory.questionPosition))
    .where(filter).orderBy(desc(correctAnswerHistory.id)).limit(pageSize).offset((currentPage - 1) * pageSize)

  return {
    page: currentPage,
    totalPages,
    items: rows.map(({ choices, correctChoice, answeredAt, ...question }) => ({
      ...question, answer: choices[correctChoice] ?? '', answeredAt: answeredAt?.toISOString() ?? null,
    })),
  }
})
