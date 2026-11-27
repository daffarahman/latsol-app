export default defineEventHandler(async (event) => {
  const { runId, isGuest } = (await readBody(event) ?? {}) as { runId?: unknown, isGuest?: unknown }
  if ((runId !== null && typeof runId !== 'string') || typeof isGuest !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid practice request' })
  }

  const practice = await getPracticeSession(event)
  if (!practice || isGuest !== !practice.userId) {
    throw createError({ statusCode: 401, statusMessage: 'Practice session changed' })
  }

  const db = practiceDb(event)
  await restartCompletedPractice(db, practice, runId)
  return getPracticeState(db, practice)
})
