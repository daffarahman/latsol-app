import { toWebRequest } from 'h3'

export default defineEventHandler((event) => {
  const auth = getAccountAuth(event)
  if (!auth) throw createError({ statusCode: 404, statusMessage: 'Sign-in is unavailable' })
  return auth.handler(toWebRequest(event))
})
