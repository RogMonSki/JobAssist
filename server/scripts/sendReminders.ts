import { parseArgs } from 'node:util'
import config from '../config.js'
import pool from '../db.js'
import { sendEmail } from '../adapters/mailer.js'
import { runReminders, type ReminderDigest } from '../services/reminders.js'

function parseNow(value: string | undefined): Date {
  if (value === undefined) {
    return new Date()
  }
  const now = new Date(value)
  if (Number.isNaN(now.getTime())) {
    throw new Error(`--now is not a valid date: "${value}"`)
  }
  return now
}

function printDigest(digest: ReminderDigest): void {
  console.log(`User ${digest.userId} <${digest.email}>`)
  for (const due of [...digest.toApply, ...digest.awaitingReply]) {
    console.log(`  [${due.status}, ${due.daysInStatus}d] ${due.title} at ${due.company}`)
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      'dry-run': { type: 'boolean', default: false },
      now: { type: 'string' },
    },
  })
  const dryRun = values['dry-run']
  const now = parseNow(values.now)

  console.log(`${dryRun ? 'Dry run' : 'Sending reminders'} as of ${now.toISOString()}`)
  const result = await runReminders(pool, sendEmail, now, { appUrl: config.appUrl, dryRun })

  if (dryRun) {
    result.digests.forEach(printDigest)
    console.log(`${result.digests.length} user(s) would be emailed`)
  } else {
    console.log(
      `${result.remindersSent} reminder(s) sent to ${result.usersEmailed} user(s), ${result.failures} failure(s)`
    )
  }
}

main()
  .then(() => pool.end())
  .catch((err) => {
    console.error(err)
    pool.end()
    process.exit(1)
  })
