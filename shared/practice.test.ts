import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getPracticeActionCost, getPracticeAttemptsRemaining, isPracticeActionAllowed } from './practice.ts'

test('answering and retrying never spend credits', () => {
  assert.equal(getPracticeActionCost('answer', null, true), 0)
  assert.equal(getPracticeActionCost('answer', 'wrong', true), 0)
  assert.equal(getPracticeActionCost('answer', null, false), 0)
})

test('advancing after a correct answer costs one credit only when another question exists', () => {
  assert.equal(getPracticeActionCost('next', 'correct', true), 1)
  assert.equal(getPracticeActionCost('next', 'correct', false), 0)
})

test('skipping costs three credits total, including on the final question', () => {
  assert.equal(getPracticeActionCost('skip', null, true), 3)
  assert.equal(getPracticeActionCost('skip', 'wrong', true), 3)
  assert.equal(getPracticeActionCost('skip', null, false), 3)
})

test('revealing costs two credits and advancing afterward is free', () => {
  assert.equal(getPracticeActionCost('reveal', 'wrong', true), 2)
  assert.equal(getPracticeActionCost('next', 'revealed', true), 0)
  assert.equal(getPracticeActionCost('next', 'revealed', false), 0)
})

test('each question allows two submissions and unlocks the solution only after two wrong answers', () => {
  const initial = getPracticeAttemptsRemaining(0)
  assert.equal(initial, 2)
  assert.equal(isPracticeActionAllowed('answer', undefined, initial), true)
  assert.equal(isPracticeActionAllowed('reveal', undefined, initial), false)

  const afterFirstWrong = getPracticeAttemptsRemaining(1, 'wrong')
  assert.equal(afterFirstWrong, 1)
  assert.equal(isPracticeActionAllowed('answer', 'wrong', afterFirstWrong), true)
  assert.equal(isPracticeActionAllowed('reveal', 'wrong', afterFirstWrong), false)

  const afterSecondWrong = getPracticeAttemptsRemaining(2, 'wrong')
  assert.equal(afterSecondWrong, 0)
  assert.equal(isPracticeActionAllowed('answer', 'wrong', afterSecondWrong), false)
  assert.equal(isPracticeActionAllowed('reveal', 'wrong', afterSecondWrong), true)
  assert.equal(isPracticeActionAllowed('skip', 'wrong', afterSecondWrong), true)
  assert.equal(isPracticeActionAllowed('next', 'wrong', afterSecondWrong), false)
  assert.equal(getPracticeAttemptsRemaining(4, 'wrong'), 0)
})

test('a correctly answered or revealed question can only advance', () => {
  assert.equal(getPracticeAttemptsRemaining(0, 'correct'), 1)
  assert.equal(getPracticeAttemptsRemaining(1, 'correct'), 0)
  for (const result of ['correct', 'revealed'] as const) {
    assert.equal(isPracticeActionAllowed('next', result, 0), true)
    assert.equal(isPracticeActionAllowed('answer', result, 1), false)
    assert.equal(isPracticeActionAllowed('reveal', result, 0), false)
    assert.equal(isPracticeActionAllowed('skip', result, 0), false)
  }
})
