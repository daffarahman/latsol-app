export default defineEventHandler(async (event) => {
  const { id } = await requireAccountMutation(event)
  const body = await readBody<{ code?: unknown }>(event)
  return redeemCreditCode(practiceDb(event), id, body?.code)
})
