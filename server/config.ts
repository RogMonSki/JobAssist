import 'dotenv/config'

const REQUIRED_ENV_VARS = ['DATABASE_URL', 'JWT_SECRET', 'GROQ_API_KEY', 'EMAIL_FROM', 'APP_URL']

const missing = REQUIRED_ENV_VARS.filter((name) => !process.env[name])

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variable(s): ${missing.join(', ')}. Check server/.env.`
  )
}

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

export type EmailTransport = { kind: 'smtp'; url: string } | { kind: 'brevo'; apiKey: string }

export interface Mailbox {
  name: string | null
  email: string
}

function readEmailTransport(): EmailTransport {
  const smtpUrl = process.env.SMTP_URL
  const brevoApiKey = process.env.BREVO_API_KEY
  if (smtpUrl && brevoApiKey) {
    throw new Error('Set only one of SMTP_URL or BREVO_API_KEY, not both.')
  }
  if (brevoApiKey) {
    return { kind: 'brevo', apiKey: brevoApiKey }
  }
  if (smtpUrl) {
    return { kind: 'smtp', url: smtpUrl }
  }
  throw new Error('Missing email transport: set SMTP_URL (e.g. Mailpit in dev) or BREVO_API_KEY.')
}

function parseMailbox(name: string, value: string): Mailbox {
  const trimmed = value.trim()
  const angle = /^(.*)<([^<>]+)>$/.exec(trimmed)
  const displayName = angle ? angle[1].trim() : ''
  const email = (angle ? angle[2] : trimmed).trim()
  if (!/^[^\s@<>]+@[^\s@<>]+$/.test(email)) {
    throw new Error(`${name} must look like "Name <address@example.com>" or "address@example.com".`)
  }
  return { name: displayName || null, email }
}

export default {
  port: process.env.PORT || 3001,
  databaseUrl: requireEnv('DATABASE_URL'),
  jwtSecret: requireEnv('JWT_SECRET'),
  groqApiKey: requireEnv('GROQ_API_KEY'),
  emailTransport: readEmailTransport(),
  emailFrom: parseMailbox('EMAIL_FROM', requireEnv('EMAIL_FROM')),
  appUrl: requireEnv('APP_URL'),
  reminderCron: process.env.REMINDER_CRON || '0 9 * * *',
  remindersScheduleEnabled: process.env.REMINDERS_SCHEDULE_ENABLED !== 'false',
  isProd: process.env.NODE_ENV === 'production',
  clientIpHeader: process.env.CLIENT_IP_HEADER?.trim() || null,
}
