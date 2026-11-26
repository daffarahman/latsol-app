export const defaultCodeCredits = 2
export const creditCodeListLimit = 20

export function normalizeCreditCode(input: string) {
  const letters = input.replace(/[\s-]/g, '')
  if (!/^[a-zA-Z]{12}$/.test(letters)) return null
  return `${letters.slice(0, 4)}-${letters.slice(4, 8)}-${letters.slice(8)}`.toUpperCase()
}
