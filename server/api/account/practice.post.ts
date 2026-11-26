export default defineEventHandler(async (event) => {
  const { id } = await requireAccountMutation(event)
  return updateDeveloperPractice(practiceDb(event), id, await readBody(event))
})
