import 'dotenv/config'

const REQUIRED_ENV_VARS = ['DATABASE_URL', 'JWT_SECRET', 'GROQ_API_KEY', 'SMTP_URL', 'EMAIL_FROM', 'APP_URL']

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

export default {
  port: process.env.PORT || 3001,
  databaseUrl: requireEnv('DATABASE_URL'),
  jwtSecret: requireEnv('JWT_SECRET'),
  groqApiKey: requireEnv('GROQ_API_KEY'),
  smtpUrl: requireEnv('SMTP_URL'),
  emailFrom: requireEnv('EMAIL_FROM'),
  appUrl: requireEnv('APP_URL'),
  reminderCron: process.env.REMINDER_CRON || '0 9 * * *',
  remindersScheduleEnabled: process.env.REMINDERS_SCHEDULE_ENABLED !== 'false',
  isProd: process.env.NODE_ENV === 'production',
}
