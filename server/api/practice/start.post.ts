export default defineEventHandler(async (event) => {
  const practice = await startPracticeSession(event)
  return getPracticeState(practiceDb(event), practice)
})
