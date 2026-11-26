export default defineEventHandler(async (event) => {
  const { id } = await requireAccountMutation(event)
  const body = await readBody<{ credits?: unknown }>(event)
  return createCreditCode(practiceDb(event), id, body?.credits)
})
