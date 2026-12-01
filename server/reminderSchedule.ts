import cron from 'node-cron'
import config from './config.js'
import pool from './db.js'
import { sendEmail } from './adapters/mailer.js'
import { runReminders } from './services/reminders.js'

const REMINDER_TIMEZONE = 'Europe/London'

export function startReminderSchedule(): void {
  if (!config.remindersScheduleEnabled) {
    console.log('Reminder schedule disabled (REMINDERS_SCHEDULE_ENABLED=false)')
    return
  }
  if (!cron.validate(config.reminderCron)) {
    throw new Error(`Invalid REMINDER_CRON expression: "${config.reminderCron}"`)
  }

  cron.schedule(
    config.reminderCron,
    async () => {
      try {
        const result = await runReminders(pool, sendEmail, new Date(), { appUrl: config.appUrl })
        console.log(
          `Reminders: ${result.remindersSent} sent to ${result.usersEmailed} user(s), ${result.failures} failure(s)`
        )
      } catch (err) {
        console.error('Reminder run failed', err)
      }
    },
    { name: 'reminders', timezone: REMINDER_TIMEZONE, noOverlap: true }
  )
  console.log(`Reminders scheduled: "${config.reminderCron}" (${REMINDER_TIMEZONE})`)
}
