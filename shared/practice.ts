export const practiceSet = {
  title: 'Pengetahuan Kuantitatif',
  questionCount: 15,
  startingCredits: 3,
  creditCost: 1,
} as const

export const choiceLetters = ['A', 'B', 'C', 'D', 'E'] as const

export type AnswerResult = 'wrong' | 'correct' | 'revealed' | 'skipped'

export type PracticeAction = { kind: 'answer', choice: number } | {
  kind: 'skip' | 'reveal' | 'next'
}

export type PracticeRequest = PracticeAction & { position: number, requestId: string }

export type ActivePractice = {
  stage: 'active'
  credits: number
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
  results: {
    position: number
    topic: string
    result: Exclude<AnswerResult, 'wrong'>
    wrongCount: number
  }[]
}
