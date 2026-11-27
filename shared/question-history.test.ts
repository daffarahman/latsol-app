import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getQuestionHistoryPage, getQuestionHistorySearch, questionHistorySearchLimit } from './question-history.ts'

test('history pagination only accepts a single positive safe integer', () => {
  assert.equal(getQuestionHistoryPage('3'), 3)
  for (const value of [undefined, '', '0', '-1', '1.5', '1e4', '9007199254740992', ['2', '3']]) {
    assert.equal(getQuestionHistoryPage(value), 1)
  }
})

test('history search trims and bounds the single keyword string', () => {
  assert.equal(getQuestionHistorySearch('  pola bilangan  '), 'pola bilangan')
  assert.equal(getQuestionHistorySearch(['pola', 'bilangan']), '')
  assert.equal(getQuestionHistorySearch('a'.repeat(150)).length, questionHistorySearchLimit)
})
