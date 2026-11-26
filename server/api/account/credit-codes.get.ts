export default defineEventHandler(async (event) => {
  const { id } = await requireAccountUser(event)
  return listCreditCodes(practiceDb(event), id)
})
