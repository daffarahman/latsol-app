export default defineEventHandler(async (event) => {
  const auth = getAccountAuth(event)
  const user = auth ? await getAccountUser(event) : undefined
  return {
    enabled: Boolean(auth),
    name: user?.name ?? null,
    image: user?.image ?? null,
    sessionReplaced: auth && !user ? await auth.api.isSessionReplaced({ headers: event.headers }) : false,
    providers: Object.keys(auth?.options.socialProviders ?? {}),
  }
})
