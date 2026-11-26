import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getPracticeActionCost } from './practice.ts'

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

test('revealing costs one credit and advancing afterward is free', () => {
  assert.equal(getPracticeActionCost('reveal', 'wrong', true), 1)
  assert.equal(getPracticeActionCost('next', 'revealed', true), 0)
  assert.equal(getPracticeActionCost('next', 'revealed', false), 0)
})
