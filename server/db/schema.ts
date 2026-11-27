import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { AnswerResult, PracticeAction } from '../../shared/practice.ts'
import { user } from './auth-schema.ts'

export const questions = sqliteTable('questions', {
  position: integer('position').primaryKey(),
  topic: text('topic').notNull(),
  prompt: text('prompt').notNull(),
  choices: text('choices', { mode: 'json' }).$type<string[]>().notNull(),
  correctChoice: integer('correct_choice').notNull(),
  hint: text('hint').notNull(),
  steps: text('steps', { mode: 'json' }).$type<string[]>().notNull(),
  guestEligible: integer('guest_eligible', { mode: 'boolean' }).notNull().default(false),
})

export const sessions = sqliteTable('practice_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').unique().references(() => user.id),
  position: integer('position').notNull().default(1),
  credits: integer('credits').notNull(),
  questionOrder: text('question_order', { mode: 'json' }).$type<number[]>(),
  runId: text('run_id'),
}, table => [check('nonnegative_credits', sql`${table.credits} >= 0`)])

export const answers = sqliteTable('practice_answers', {
  sessionId: text('session_id').notNull().references(() => sessions.id),
  position: integer('position').notNull().references(() => questions.position),
  result: text('result').$type<AnswerResult>().notNull(),
  wrongCount: integer('wrong_count').notNull(),
  selectedChoice: integer('selected_choice'),
}, table => [primaryKey({ columns: [table.sessionId, table.position] })])

export const correctAnswerHistory = sqliteTable('correct_answer_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: text('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  questionPosition: integer('question_position').notNull().references(() => questions.position),
  answeredAt: integer('answered_at', { mode: 'timestamp_ms' }),
}, table => [index('correct_answer_history_session_idx').on(table.sessionId, table.id)])

export const actions = sqliteTable('practice_actions', {
  sessionId: text('session_id').notNull().references(() => sessions.id),
  requestId: text('request_id').notNull(),
  position: integer('position').notNull().references(() => questions.position),
  kind: text('kind').$type<PracticeAction['kind']>().notNull(),
  creditDelta: integer('credit_delta').notNull(),
}, table => [primaryKey({ columns: [table.sessionId, table.requestId] })])

export const creditCodes = sqliteTable('credit_codes', {
  code: text('code').primaryKey(),
  credits: integer('credits').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  createdBy: text('created_by').notNull().references(() => user.id),
  redeemedBy: text('redeemed_by').references(() => user.id),
}, table => [
  check('positive_code_credits', sql`${table.credits} > 0`),
  index('credit_codes_creator_idx').on(table.createdBy, table.createdAt),
])
