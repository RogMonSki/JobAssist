import path from 'node:path'
import express from 'express'
import cookieParser from 'cookie-parser'
import config from './config.js'
import pool from './db.js'
import healthRouter from './routes/health.js'
import authRouter from './routes/auth.js'
import accountRouter from './routes/account.js'
import applicationsRouter from './routes/applications.js'
import cvsRouter from './routes/cvs.js'
import evaluationsRouter from './routes/evaluations.js'
import interviewPrepsRouter from './routes/interviewPreps.js'
import statsRouter from './routes/stats.js'
import { startReminderSchedule } from './reminderSchedule.js'

const app = express()

if (config.isProd) {
  // Railway's edge proxy is the single hop in front of the app; req.ip comes from its X-Forwarded-For entry.
  app.set('trust proxy', 1)
}

app.use(express.json())
app.use(cookieParser())

app.use('/api', healthRouter)
app.use('/api/auth', authRouter)
app.use('/api/account', accountRouter)
app.use('/api/applications', applicationsRouter)
app.use('/api/cvs', cvsRouter)
app.use('/api/evaluations', evaluationsRouter)
app.use('/api/interview-preps', interviewPrepsRouter)
app.use('/api/stats', statsRouter)

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'Not found' })
})

if (config.isProd) {
  const clientDist = path.resolve(import.meta.dirname, '../../client/dist')

  app.use(
    '/assets',
    express.static(path.join(clientDist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false })
  )
  app.use(express.static(clientDist))
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'))
  })
}

const server = app.listen(config.port, () => console.log(`Server running on port ${config.port}`))
const reminderSchedule = startReminderSchedule()

const SHUTDOWN_TIMEOUT_MS = 10_000
let shuttingDown = false

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) {
    return
  }
  shuttingDown = true
  console.log(`${signal} received, shutting down`)

  setTimeout(() => {
    console.error(`Shutdown took longer than ${SHUTDOWN_TIMEOUT_MS} ms, forcing exit`)
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS).unref()

  try {
    await Promise.all([
      new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
      reminderSchedule?.stop(),
    ])
    await pool.end()
    console.log('Shutdown complete')
    process.exit(0)
  } catch (err) {
    console.error('Error during shutdown', err)
    process.exit(1)
  }
}

process.on('SIGTERM', (signal) => void shutdown(signal))
process.on('SIGINT', (signal) => void shutdown(signal))
