import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth, type BetterAuthOptions } from 'better-auth/minimal'
import { createAuthEndpoint, createAuthMiddleware } from 'better-auth/api'
import { and, eq, gt } from 'drizzle-orm'
import type { H3Event } from 'h3'
import * as schema from '../db/auth-schema'
import { claimGuestPractice, guestPracticeCookie } from '../db/guest-practice'

let auth: ReturnType<typeof createAccountAuth> | undefined

export function getAccountAuth(event: H3Event) {
  const config = useRuntimeConfig(event)
  const { authBaseUrl, authSecret } = config
  if (!authBaseUrl || !authSecret) return

  if (!auth) {
    const credentials = {
      discord: [config.discordClientId, config.discordClientSecret],
      google: [config.googleClientId, config.googleClientSecret],
    } satisfies Partial<Record<keyof SocialProviders, [string, string]>>
    const socialProviders: SocialProviders = Object.fromEntries(Object.entries(credentials)
      .filter(([, [clientId, clientSecret]]) => clientId && clientSecret)
      .map(([id, [clientId, clientSecret]]) => [id, { clientId, clientSecret }]))
    if (!Object.keys(socialProviders).length) return

    auth = createAccountAuth(practiceDb(event), authBaseUrl, authSecret, socialProviders)
  }

  return auth
}

type SocialProviders = NonNullable<BetterAuthOptions['socialProviders']>

function createAccountAuth(
  db: ReturnType<typeof practiceDb>,
  baseURL: string,
  secret: string,
  socialProviders: SocialProviders,
) {
  return betterAuth({
    appName: 'Latsol',
    baseURL,
    secret,
    database: drizzleAdapter(db, { provider: 'sqlite', schema, transaction: true }),
    socialProviders,
    session: { cookieCache: { enabled: false } },
    account: {
      encryptOAuthTokens: true,
      accountLinking: { disableImplicitLinking: true, allowDifferentEmails: true },
    },
    onAPIError: { errorURL: new URL('/login?masuk=gagal', baseURL).href },
    plugins: [{
      id: 'latsol-replaced-session',
      endpoints: {
        isSessionReplaced: createAuthEndpoint.serverOnly({ method: 'GET' }, async (ctx) => {
          const token = await ctx.getSignedCookie(ctx.context.authCookies.sessionToken.name, ctx.context.secret)
          if (!token) return false

          const [record] = await db.select({ tokenPrefix: schema.replacedSession.tokenPrefix })
            .from(schema.replacedSession).where(and(
              eq(schema.replacedSession.tokenPrefix, token.slice(0, 24)),
              gt(schema.replacedSession.expiresAt, new Date()),
            ))
          return !!record
        }),
      },
    }],
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        const user = ctx.context.newSession?.user
        if (!user || !ctx.path.startsWith('/callback/')) return

        if (await claimGuestPractice(db, ctx.getCookie(guestPracticeCookie), user.id)) {
          ctx.setCookie(guestPracticeCookie, '', { path: '/', maxAge: 0 })
        }
      }),
    },
  })
}

export async function getAccountUser(event: H3Event) {
  const session = await getAccountAuth(event)?.api.getSession({
    headers: event.headers,
    query: { disableRefresh: true },
  })
  return session?.user
}

export async function requireAccountUser(event: H3Event) {
  const user = await getAccountUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign-in required' })
  return user
}

export async function requireAccountMutation(event: H3Event) {
  const user = await requireAccountUser(event)
  const origin = getHeader(event, 'origin')
  if (origin && origin !== new URL(useRuntimeConfig(event).authBaseUrl).origin) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid origin' })
  }
  if (getHeader(event, 'content-type')?.split(';')[0]?.trim() !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'Expected JSON' })
  }
  return user
}

export async function requireDeveloper(db: Pick<ReturnType<typeof practiceDb>, 'select'>, userId: string) {
  const [actor] = await db.select({ role: schema.user.role }).from(schema.user).where(eq(schema.user.id, userId))
  if (actor?.role !== 'developer') throw createError({ statusCode: 403, statusMessage: 'Developer role required' })
}
