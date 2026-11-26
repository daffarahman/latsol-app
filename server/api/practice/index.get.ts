export default defineEventHandler(async event => getPracticeState(practiceDb(event), await getPracticeSession(event)))
