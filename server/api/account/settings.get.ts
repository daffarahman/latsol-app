import { eq } from 'drizzle-orm'
import { account, user } from '../../db/auth-schema'

export default defineEventHandler(async (event) => {
  const { id, name, email, image } = await requireAccountUser(event)
  const db = practiceDb(event)
  const [[profile], accounts] = await Promise.all([
    db.select({ role: user.role }).from(user).where(eq(user.id, id)),
    db.selectDistinct({ provider: account.providerId }).from(account).where(eq(account.userId, id)),
  ])
  const enabled = Object.keys(getAccountAuth(event)?.options.socialProviders ?? {})
  const linked = new Set(accounts.map(({ provider }) => provider))
  const role = profile?.role === 'developer' ? 'developer' : 'user'

  return {
    name,
    email,
    image: image ?? null,
    role,
    providers: Array.from(new Set([...enabled, ...linked]), id => ({ id, enabled: enabled.includes(id), linked: linked.has(id) })),
    practice: role === 'developer' ? await getDeveloperPractice(db, id) : null,
  }
})
