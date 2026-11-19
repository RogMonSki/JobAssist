import type { Pool } from 'pg'
import type { Status } from './stats.js'

type ReminderStatus = 'saved' | 'applied' | 'interview'

export const REMINDER_WINDOW_DAYS: Record<ReminderStatus, number> = {
  saved: 7,
  applied: 14,
  interview: 14,
}

const DAY_MS = 24 * 60 * 60 * 1000

export interface ReminderCandidate {
  historyId: number
  userId: number
  email: string
  firstName: string
  applicationId: number
  title: string
  company: string
  status: Status
  changedAt: Date
}

export interface DueApplication {
  historyId: number
  applicationId: number
  title: string
  company: string
  status: ReminderStatus
  daysInStatus: number
}

export interface ReminderDigest {
  userId: number
  email: string
  firstName: string
  toApply: DueApplication[]
  awaitingReply: DueApplication[]
}

function isReminderStatus(status: Status): status is ReminderStatus {
  return Object.hasOwn(REMINDER_WINDOW_DAYS, status)
}

export function findDueReminders(candidates: ReminderCandidate[], now: Date): ReminderDigest[] {
  const digests = new Map<number, ReminderDigest>()

  for (const candidate of candidates) {
    if (!isReminderStatus(candidate.status)) {
      continue
    }
    const elapsedMs = now.getTime() - candidate.changedAt.getTime()
    if (elapsedMs < REMINDER_WINDOW_DAYS[candidate.status] * DAY_MS) {
      continue
    }

    const digest = digests.get(candidate.userId) ?? {
      userId: candidate.userId,
      email: candidate.email,
      firstName: candidate.firstName,
      toApply: [],
      awaitingReply: [],
    }
    const due: DueApplication = {
      historyId: candidate.historyId,
      applicationId: candidate.applicationId,
      title: candidate.title,
      company: candidate.company,
      status: candidate.status,
      daysInStatus: Math.floor(elapsedMs / DAY_MS),
    }
    if (due.status === 'saved') {
      digest.toApply.push(due)
    } else {
      digest.awaitingReply.push(due)
    }
    digests.set(candidate.userId, digest)
  }

  const longestWaitingFirst = (a: DueApplication, b: DueApplication) => b.daysInStatus - a.daysInStatus
  for (const digest of digests.values()) {
    digest.toApply.sort(longestWaitingFirst)
    digest.awaitingReply.sort(longestWaitingFirst)
  }
  return [...digests.values()]
}

export interface ReminderEmail {
  subject: string
  text: string
  html: string
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char])
}

function describeWait(due: DueApplication): string {
  switch (due.status) {
    case 'saved':
      return `saved ${due.daysInStatus} days ago, not applied yet`
    case 'applied':
      return `applied ${due.daysInStatus} days ago, no reply yet`
    case 'interview':
      return `at interview stage for ${due.daysInStatus} days, no update yet`
  }
}

interface Section {
  heading: string
  items: DueApplication[]
}

export function buildReminderEmail(digest: ReminderDigest, appUrl: string): ReminderEmail {
  const baseUrl = appUrl.replace(/\/+$/, '')
  const dashboardUrl = `${baseUrl}/dashboard`
  const accountUrl = `${baseUrl}/account`

  const count = digest.toApply.length + digest.awaitingReply.length
  const subject =
    count === 1 ? '1 job application needs a follow-up' : `${count} job applications need a follow-up`

  const sections: Section[] = [
    { heading: `Still to apply (saved ${REMINDER_WINDOW_DAYS.saved}+ days)`, items: digest.toApply },
    {
      heading: `Still waiting to hear back (${REMINDER_WINDOW_DAYS.applied}+ days)`,
      items: digest.awaitingReply,
    },
  ].filter((section) => section.items.length > 0)

  const text = [
    `Hi ${digest.firstName},`,
    '',
    ...sections.flatMap((section) => [
      `${section.heading}:`,
      ...section.items.map((due) => `- ${due.title} at ${due.company}: ${describeWait(due)}`),
      '',
    ]),
    `Open your dashboard: ${dashboardUrl}`,
    '',
    `You're receiving this because email reminders are on. Turn them off: ${accountUrl}`,
  ].join('\n')

  const htmlSections = sections
    .map(
      (section) =>
        `<h2 style="font-size:16px;margin:24px 0 8px">${escapeHtml(section.heading)}</h2>
<ul style="margin:0;padding-left:20px">${section.items
          .map(
            (due) =>
              `<li style="margin:4px 0"><strong>${escapeHtml(due.title)}</strong> at ${escapeHtml(due.company)}: ${escapeHtml(describeWait(due))}</li>`
          )
          .join('')}</ul>`
    )
    .join('\n')

  const html = `<div style="font-family:Arial,sans-serif;color:#1f2937;max-width:560px">
<p>Hi ${escapeHtml(digest.firstName)},</p>
${htmlSections}
<p style="margin-top:24px"><a href="${escapeHtml(dashboardUrl)}" style="color:#0f766e">Open your dashboard</a></p>
<p style="font-size:12px;color:#6b7280">You're receiving this because email reminders are on. <a href="${escapeHtml(accountUrl)}" style="color:#6b7280">Turn them off</a>.</p>
</div>`

  return { subject, text, html }
}

type Db = Pick<Pool, 'query'>

export type SendEmail = (message: { to: string } & ReminderEmail) => Promise<void>

interface CandidateRow {
  history_id: number
  user_id: number
  email: string
  first_name: string
  application_id: number
  title: string
  company: string
  status: Status
  changed_at: Date
}

async function getReminderCandidates(db: Db): Promise<ReminderCandidate[]> {
  const result = await db.query<CandidateRow>(
    `SELECT latest.history_id, u.id AS user_id, u.email, u.first_name,
            a.id AS application_id, a.title, a.company, latest.status, latest.changed_at
     FROM (
       SELECT DISTINCT ON (application_id)
              id AS history_id, application_id, status, changed_at, reminder_sent_at
       FROM status_history
       ORDER BY application_id, changed_at DESC, id DESC
     ) latest
     JOIN applications a ON a.id = latest.application_id
     JOIN users u ON u.id = a.user_id
     WHERE latest.reminder_sent_at IS NULL
       AND latest.status IN ('saved', 'applied', 'interview')
       AND u.reminders_enabled`
  )
  return result.rows.map((row) => ({
    historyId: row.history_id,
    userId: row.user_id,
    email: row.email,
    firstName: row.first_name,
    applicationId: row.application_id,
    title: row.title,
    company: row.company,
    status: row.status,
    changedAt: row.changed_at,
  }))
}

async function claimReminders(db: Db, historyIds: number[]): Promise<Set<number>> {
  const result = await db.query<{ id: number }>(
    `UPDATE status_history SET reminder_sent_at = NOW()
     WHERE id = ANY($1::int[]) AND reminder_sent_at IS NULL
     RETURNING id`,
    [historyIds]
  )
  return new Set(result.rows.map((row) => row.id))
}

async function releaseReminders(db: Db, historyIds: number[]): Promise<void> {
  await db.query('UPDATE status_history SET reminder_sent_at = NULL WHERE id = ANY($1::int[])', [historyIds])
}

function onlyClaimed(digest: ReminderDigest, claimed: Set<number>): ReminderDigest {
  return {
    ...digest,
    toApply: digest.toApply.filter((due) => claimed.has(due.historyId)),
    awaitingReply: digest.awaitingReply.filter((due) => claimed.has(due.historyId)),
  }
}

export interface ReminderRunOptions {
  appUrl: string
  dryRun?: boolean
}

export interface ReminderRunResult {
  digests: ReminderDigest[]
  usersEmailed: number
  remindersSent: number
  failures: number
}

export async function runReminders(
  db: Db,
  sendEmail: SendEmail,
  now: Date,
  { appUrl, dryRun = false }: ReminderRunOptions
): Promise<ReminderRunResult> {
  const digests = findDueReminders(await getReminderCandidates(db), now)
  const result: ReminderRunResult = { digests, usersEmailed: 0, remindersSent: 0, failures: 0 }
  if (dryRun) {
    return result
  }

  for (const digest of digests) {
    const historyIds = [...digest.toApply, ...digest.awaitingReply].map((due) => due.historyId)
    let claimedIds: number[] = []
    try {
      const claimed = await claimReminders(db, historyIds)
      if (claimed.size === 0) {
        continue
      }
      claimedIds = [...claimed]
      const email = buildReminderEmail(onlyClaimed(digest, claimed), appUrl)
      await sendEmail({ to: digest.email, ...email })
      result.usersEmailed += 1
      result.remindersSent += claimed.size
    } catch (err) {
      console.error(`Reminder email failed for user ${digest.userId}`, err)
      result.failures += 1
      if (claimedIds.length > 0) {
        await releaseReminders(db, claimedIds).catch((releaseErr: unknown) =>
          console.error(`Could not release reminders for user ${digest.userId}`, releaseErr)
        )
      }
    }
  }
  return result
}
