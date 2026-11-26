import discordLogo from 'simple-icons/icons/discord.svg?url'
import googleLogo from 'simple-icons/icons/google.svg?url'

const brands: Record<string, { title: string, logo: string, color?: string } | undefined> = {
  discord: { title: 'Discord', logo: discordLogo, color: '#5865f2' },
  google: { title: 'Google', logo: googleLogo },
}

export function loginProvider(id: string) {
  return { id, title: id.charAt(0).toUpperCase() + id.slice(1), ...brands[id] }
}
