import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { buildReminderEmail, findDueReminders, type ReminderCandidate, type ReminderDigest } from './reminders.js'

const DAY_MS = 24 * 60 * 60 * 1000
const MINUTE_MS = 60 * 1000
const NOW = new Date('2026-11-19T09:00:00Z')

let nextId = 1

function candidate(overrides: Partial<ReminderCandidate> & { msAgo: number }): ReminderCandidate {
  const { msAgo, ...rest } = overrides
  const id = nextId++
  return {
    historyId: id,
    userId: 1,
    email: 'ada@example.com',
    firstName: 'Ada',
    applicationId: id,
    title: `Job ${id}`,
    company: 'Acme',
    status: 'saved',
    changedAt: new Date(NOW.getTime() - msAgo),
    ...rest,
  }
}

describe('findDueReminders windows', () => {
  it('makes a saved application due at exactly 7 days, not a minute before', () => {
    const due = findDueReminders([candidate({ status: 'saved', msAgo: 7 * DAY_MS })], NOW)
    const notYet = findDueReminders([candidate({ status: 'saved', msAgo: 7 * DAY_MS - MINUTE_MS })], NOW)

    assert.equal(due.length, 1)
    assert.equal(due[0].toApply.length, 1)
    assert.deepEqual(notYet, [])
  })

  it('makes applied and interview applications due at 14 days, not at 13', () => {
    const due = findDueReminders(
      [candidate({ status: 'applied', msAgo: 14 * DAY_MS }), candidate({ status: 'interview', msAgo: 14 * DAY_MS })],
      NOW
    )
    const notYet = findDueReminders(
      [
        candidate({ status: 'applied', msAgo: 14 * DAY_MS - MINUTE_MS }),
        candidate({ status: 'interview', msAgo: 13 * DAY_MS }),
      ],
      NOW
    )

    assert.equal(due[0].awaitingReply.length, 2)
    assert.deepEqual(notYet, [])
  })

  it('never makes offer or rejected applications due', () => {
    const digests = findDueReminders(
      [candidate({ status: 'offer', msAgo: 365 * DAY_MS }), candidate({ status: 'rejected', msAgo: 365 * DAY_MS })],
      NOW
    )

    assert.deepEqual(digests, [])
  })
})

describe('findDueReminders grouping', () => {
  it('builds one digest per user and keeps users apart', () => {
    const digests = findDueReminders(
      [
        candidate({ userId: 1, msAgo: 8 * DAY_MS }),
        candidate({ userId: 2, email: 'bo@example.com', firstName: 'Bo', msAgo: 9 * DAY_MS }),
        candidate({ userId: 1, msAgo: 10 * DAY_MS }),
      ],
      NOW
    )

    assert.equal(digests.length, 2)
    const ada = digests.find((digest) => digest.userId === 1)
    const bo = digests.find((digest) => digest.userId === 2)
    assert.equal(ada?.toApply.length, 2)
    assert.equal(bo?.toApply.length, 1)
    assert.equal(bo?.email, 'bo@example.com')
  })

  it('files saved applications under toApply and the rest under awaitingReply, longest waiting first', () => {
    const [digest] = findDueReminders(
      [
        candidate({ status: 'applied', msAgo: 15 * DAY_MS, title: 'Applied 15' }),
        candidate({ status: 'saved', msAgo: 7 * DAY_MS, title: 'Saved 7' }),
        candidate({ status: 'interview', msAgo: 20 * DAY_MS, title: 'Interview 20' }),
      ],
      NOW
    )

    assert.deepEqual(
      digest.toApply.map((due) => due.title),
      ['Saved 7']
    )
    assert.deepEqual(
      digest.awaitingReply.map((due) => [due.title, due.daysInStatus]),
      [
        ['Interview 20', 20],
        ['Applied 15', 15],
      ]
    )
  })
})

function digestWith(overrides: Partial<ReminderDigest>): ReminderDigest {
  return { userId: 1, email: 'ada@example.com', firstName: 'Ada', toApply: [], awaitingReply: [], ...overrides }
}

describe('buildReminderEmail', () => {
  it('uses a singular subject for one application and links without a doubled slash', () => {
    const email = buildReminderEmail(
      digestWith({
        toApply: [{ historyId: 1, applicationId: 1, title: 'Dev', company: 'Acme', status: 'saved', daysInStatus: 8 }],
      }),
      'http://localhost:5173/'
    )

    assert.equal(email.subject, '1 job application needs a follow-up')
    assert.match(email.text, /saved 8 days ago, not applied yet/)
    assert.match(email.text, /http:\/\/localhost:5173\/dashboard/)
    assert.doesNotMatch(email.text, /Still waiting to hear back/)
  })

  it('escapes user-entered text in the HTML but not in the plain text', () => {
    const email = buildReminderEmail(
      digestWith({
        awaitingReply: [
          {
            historyId: 1,
            applicationId: 1,
            title: 'Dev',
            company: '<img src=x onerror=alert(1)>',
            status: 'applied',
            daysInStatus: 15,
          },
          { historyId: 2, applicationId: 2, title: 'Ops', company: 'B&Q', status: 'interview', daysInStatus: 14 },
        ],
      }),
      'http://localhost:5173'
    )

    assert.equal(email.subject, '2 job applications need a follow-up')
    assert.doesNotMatch(email.html, /<img/)
    assert.match(email.html, /&lt;img src=x onerror=alert\(1\)&gt;/)
    assert.match(email.html, /B&amp;Q/)
    assert.match(email.text, /<img src=x onerror=alert\(1\)>/)
  })
})
