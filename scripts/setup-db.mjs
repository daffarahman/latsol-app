import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createClient } from '@libsql/client/node'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { practiceSet } from '../shared/practice.ts'
import { questions } from '../server/db/schema.ts'
import { questionBank } from './questions.mjs'

if (existsSync('.env')) process.loadEnvFile()
if (questionBank.length !== practiceSet.questionCount) {
  throw new Error('The question bank count does not match the practice set.')
}

const url = process.env.NUXT_DATABASE_URL || 'file:.data/latsol.db'
if (url.startsWith('file:')) mkdirSync(dirname(url.slice('file:'.length)), { recursive: true })

const client = createClient({ url, authToken: process.env.NUXT_DATABASE_AUTH_TOKEN || undefined })
const db = drizzle(client)

try {
  await migrate(db, { migrationsFolder: 'drizzle' })
  await db.insert(questions)
    .values(questionBank.map((question, index) => ({ position: index + 1, guestEligible: false, ...question })))
    .onConflictDoUpdate({ target: questions.position, set: { guestEligible: sql`excluded.guest_eligible` } })
  console.log('Latsol database is ready with ' + questionBank.length + ' questions.')
} finally {
  client.close()
}
