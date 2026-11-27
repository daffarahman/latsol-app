export const practiceSet = {
  title: 'Pengetahuan Kuantitatif',
  questionCount: 15,
  startingCredits: 3,
} as const

export const maxPracticeAttempts = 2
export const practiceCreditCosts = { next: 1, skip: 3, reveal: 2 } as const

export const choiceLetters = ['A', 'B', 'C', 'D', 'E'] as const

export type AnswerResult = 'wrong' | 'correct' | 'revealed' | 'skipped'

export type CreditAction = keyof typeof practiceCreditCosts

export type PracticeAction = { kind: 'answer', choice: number } | { kind: CreditAction }

export function getPracticeAttemptsRemaining(wrongCount: number, result?: AnswerResult | null) {
  return Math.max(0, maxPracticeAttempts - wrongCount - (result === 'correct' ? 1 : 0))
}

export function isPracticeActionAllowed(kind: PracticeAction['kind'], result: AnswerResult | undefined, attemptsRemaining: number) {
  if (result === 'correct' || result === 'revealed') return kind === 'next'
  if (result === 'skipped' || kind === 'next') return false
  if (kind === 'skip') return true
  if (kind === 'answer') return attemptsRemaining > 0
  return result === 'wrong' && attemptsRemaining === 0
}

export function getPracticeActionCost(kind: PracticeAction['kind'], result: AnswerResult | null | undefined, hasNextQuestion: boolean) {
  if (kind === 'answer' || (kind === 'next' && (result !== 'correct' || !hasNextQuestion))) return 0
  return practiceCreditCosts[kind]
}

export type PracticeRequest = PracticeAction & { position: number, requestId: string, isGuest?: boolean, runId?: string | null }

export type ActivePractice = {
  stage: 'active'
  credits: number
  isGuest: boolean
  runId: string | null
  attemptsRemaining: number
  questionCount: number
  question: {
    position: number
    topic: string
    prompt: string
    choices: string[]
  }
  result: Exclude<AnswerResult, 'skipped'> | null
  selectedChoice: number | null
  hint: string | null
  solution: { correctChoice: number, steps: string[] } | null
}

export type PracticeState = { stage: 'ready' } | ActivePractice | {
  stage: 'complete'
  credits: number
  isGuest: boolean
  runId: string | null
  results: {
    position: number
    topic: string
    result: Exclude<AnswerResult, 'wrong'>
    wrongCount: number
  }[]
}
