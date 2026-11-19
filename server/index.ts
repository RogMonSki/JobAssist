import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import config from './config.js'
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

app.use(cors())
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

app.listen(config.port, () => console.log(`Server running on port ${config.port}`))

startReminderSchedule()
