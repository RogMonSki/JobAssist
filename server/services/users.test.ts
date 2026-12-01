import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_NAME_LENGTH, MAX_PASSWORD_BYTES, parseAccountUpdate, passwordProblem } from './users.js'

describe('passwordProblem', () => {
  it('accepts passwords from the minimum length up to the bcrypt byte limit', () => {
    assert.equal(passwordProblem('12345678'), null)
    assert.equal(passwordProblem('a'.repeat(MAX_PASSWORD_BYTES)), null)
  })

  it('rejects short passwords, using the given label', () => {
    assert.match(passwordProblem('1234567', 'New password') ?? '', /^New password must be at least 8/)
  })

  it('rejects passwords over the limit in bytes, not characters', () => {
    assert.notEqual(passwordProblem('a'.repeat(MAX_PASSWORD_BYTES + 1)), null)
    assert.notEqual(passwordProblem('🔑'.repeat(19)), null)
    assert.equal(passwordProblem('🔑'.repeat(18)), null)
  })
})

describe('parseAccountUpdate', () => {
  it('accepts a single field', () => {
    assert.deepEqual(parseAccountUpdate({ remindersEnabled: false }), {
      ok: true,
      fields: { remindersEnabled: false },
    })
  })

  it('trims names and accepts several fields at once', () => {
    assert.deepEqual(parseAccountUpdate({ firstName: '  Ada ', lastName: 'Lovelace', username: 'ada_l' }), {
      ok: true,
      fields: { firstName: 'Ada', lastName: 'Lovelace', username: 'ada_l' },
    })
  })

  it('ignores unknown keys but rejects a body with nothing to update', () => {
    assert.deepEqual(parseAccountUpdate({ email: 'new@example.com', firstName: 'Ada' }), {
      ok: true,
      fields: { firstName: 'Ada' },
    })
    assert.equal(parseAccountUpdate({ email: 'new@example.com' }).ok, false)
    assert.equal(parseAccountUpdate({}).ok, false)
    assert.equal(parseAccountUpdate(null).ok, false)
    assert.equal(parseAccountUpdate('firstName=Ada').ok, false)
  })

  it('rejects blank, non-string and over-long names', () => {
    assert.equal(parseAccountUpdate({ firstName: '   ' }).ok, false)
    assert.equal(parseAccountUpdate({ lastName: 42 }).ok, false)
    assert.equal(parseAccountUpdate({ firstName: 'a'.repeat(MAX_NAME_LENGTH + 1) }).ok, false)
    assert.equal(parseAccountUpdate({ firstName: 'a'.repeat(MAX_NAME_LENGTH) }).ok, true)
  })

  it('rejects usernames that break the username rules', () => {
    assert.equal(parseAccountUpdate({ username: 'ab' }).ok, false)
    assert.equal(parseAccountUpdate({ username: 'has space' }).ok, false)
    assert.equal(parseAccountUpdate({ username: 'a'.repeat(31) }).ok, false)
  })

  it('rejects the whole update when one field is invalid', () => {
    assert.equal(parseAccountUpdate({ firstName: 'Ada', username: 'no!' }).ok, false)
  })

  it('only accepts a real boolean for remindersEnabled', () => {
    assert.equal(parseAccountUpdate({ remindersEnabled: 'false' }).ok, false)
    assert.equal(parseAccountUpdate({ remindersEnabled: 0 }).ok, false)
  })
})
