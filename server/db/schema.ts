import { sql } from 'drizzle-orm'
import { check, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { AnswerResult, PracticeAction } from '../../shared/practice.ts'

export const questions = sqliteTable('questions', {
  position: integer('position').primaryKey(),
  topic: text('topic').notNull(),
  prompt: text('prompt').notNull(),
  choices: text('choices', { mode: 'json' }).$type<string[]>().notNull(),
  correctChoice: integer('correct_choice').notNull(),
  hint: text('hint').notNull(),
  steps: text('steps', { mode: 'json' }).$type<string[]>().notNull(),
})

export const sessions = sqliteTable('practice_sessions', {
  id: text('id').primaryKey(),
  position: integer('position').notNull().default(1),
  credits: integer('credits').notNull(),
}, table => [check('nonnegative_credits', sql`${table.credits} >= 0`)])

export const answers = sqliteTable('practice_answers', {
  sessionId: text('session_id').notNull().references(() => sessions.id),
  position: integer('position').notNull().references(() => questions.position),
  result: text('result').$type<AnswerResult>().notNull(),
  wrongCount: integer('wrong_count').notNull(),
  selectedChoice: integer('selected_choice'),
}, table => [primaryKey({ columns: [table.sessionId, table.position] })])

export const actions = sqliteTable('practice_actions', {
  sessionId: text('session_id').notNull().references(() => sessions.id),
  requestId: text('request_id').notNull(),
  position: integer('position').notNull().references(() => questions.position),
  kind: text('kind').$type<PracticeAction['kind']>().notNull(),
  creditDelta: integer('credit_delta').notNull(),
}, table => [primaryKey({ columns: [table.sessionId, table.requestId] })])
