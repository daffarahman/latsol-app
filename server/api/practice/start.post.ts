export default defineEventHandler(async (event) => {
  const id = await startPracticeSession(event)
  return getPracticeState(practiceDb(event), id)
})
