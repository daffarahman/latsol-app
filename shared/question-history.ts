export const questionHistorySearchLimit = 100

export function getQuestionHistoryPage(value: unknown) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return 1
  const page = Number(value)
  return Number.isSafeInteger(page) && page > 0 ? page : 1
}

export function getQuestionHistorySearch(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, questionHistorySearchLimit).trimEnd() : ''
}
