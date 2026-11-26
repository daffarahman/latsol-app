export default defineEventHandler(event => getPracticeState(practiceDb(event), getPracticeSession(event)))
