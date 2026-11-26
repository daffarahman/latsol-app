import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createClient } from '@libsql/client/node'
import { drizzle } from 'drizzle-orm/libsql'
import type { H3Event } from 'h3'

let database: ReturnType<typeof drizzle> | undefined

export function practiceDb(event: H3Event) {
  if (!database) {
    const { databaseUrl, databaseAuthToken } = useRuntimeConfig(event)
    if (databaseUrl.startsWith('file:')) {
      mkdirSync(dirname(databaseUrl.slice('file:'.length)), { recursive: true })
    }

    database = drizzle(createClient({ url: databaseUrl, authToken: databaseAuthToken || undefined }))
  }

  return database
}
