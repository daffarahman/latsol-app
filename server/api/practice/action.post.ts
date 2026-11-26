export default defineEventHandler(async (event) => {
  const practice = await getPracticeSession(event)
  if (!practice) throw createError({ statusCode: 401, statusMessage: 'Practice session expired' })

  const action = parsePracticeRequest(await readBody(event))
  const isGuest = !practice.userId
  if (action.isGuest !== undefined && action.isGuest !== isGuest) {
    throw createError({ statusCode: 401, statusMessage: 'Practice session changed' })
  }
  const db = practiceDb(event)
  await applyPracticeAction(db, practice, action)
  return getPracticeState(db, practice)
})
