export default defineEventHandler(async (event) => {
  const id = getPracticeSession(event)
  if (!id) throw createError({ statusCode: 401, statusMessage: 'Practice session expired' })

  const action = parsePracticeRequest(await readBody(event))
  const db = practiceDb(event)
  await applyPracticeAction(db, id, action)
  return getPracticeState(db, id)
})
