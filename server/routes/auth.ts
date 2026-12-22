import express, { type Request } from 'express'
import bcrypt from 'bcrypt'
import rateLimit, { ipKeyGenerator } from 'express-rate-limit'
import { DatabaseError } from 'pg'
import config from '../config.js'
import pool from '../db.js'
import requireAuth from '../middleware/requireAuth.js'
import { clearAuthCookie, setAuthCookie, signToken } from '../session.js'
import {
  BCRYPT_COST,
  MAX_NAME_LENGTH,
  USERNAME_PATTERN,
  USERNAME_RULES,
  USER_COLUMNS,
  parseName,
  passwordProblem,
  toPublicUser,
  type UserRow,
} from '../services/users.js'

const router = express.Router()

// CLIENT_IP_HEADER must only be set behind a proxy that overwrites that header on every request; otherwise clients can choose their own key.
function clientIpKey(req: Request): string {
  const proxied = config.clientIpHeader ? req.get(config.clientIpHeader) : undefined
  return ipKeyGenerator(proxied ?? req.ip ?? '')
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: clientIpKey,
  message: { message: 'Too many attempts. Try again later.' },
})

const usernameCheckLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator: clientIpKey,
  message: { message: 'Too many checks. Try again later.' },
})

router.get('/username-available', usernameCheckLimiter, async (req, res) => {
  const { username } = req.query
  if (typeof username !== 'string' || !USERNAME_PATTERN.test(username)) {
    return res.status(400).json({ message: USERNAME_RULES })
  }

  try {
    const result = await pool.query('SELECT 1 FROM users WHERE LOWER(username) = LOWER($1)', [username])
    res.json({ available: result.rows.length === 0 })
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Could not check username' })
  }
})

router.post('/signup', authLimiter, async (req, res) => {
  const { email, username, firstName, lastName, password } = req.body || {}

  if (typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ message: 'A valid email is required' })
  }
  if (typeof username !== 'string' || !USERNAME_PATTERN.test(username)) {
    return res.status(400).json({ message: USERNAME_RULES })
  }
  const first = parseName(firstName)
  if (first === null) {
    return res.status(400).json({ message: `First name is required (max ${MAX_NAME_LENGTH} characters)` })
  }
  const last = parseName(lastName)
  if (last === null) {
    return res.status(400).json({ message: `Last name is required (max ${MAX_NAME_LENGTH} characters)` })
  }
  if (typeof password !== 'string') {
    return res.status(400).json({ message: 'Password is required' })
  }
  const problem = passwordProblem(password)
  if (problem) {
    return res.status(400).json({ message: problem })
  }

  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST)

    const result = await pool.query<UserRow & { token_version: number }>(
      `INSERT INTO users (email, username, first_name, last_name, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${USER_COLUMNS}, token_version`,
      [email, username, first, last, passwordHash]
    )

    const user = result.rows[0]
    setAuthCookie(res, signToken(user.id, user.token_version))
    res.status(201).json(toPublicUser(user))
  } catch (err) {
    if (err instanceof DatabaseError && err.code === '23505') {
      if (err.constraint === 'users_email_lower_idx') {
        return res.status(409).json({ message: 'That email is already registered' })
      }
      if (err.constraint === 'users_username_lower_idx') {
        return res.status(409).json({ message: 'That username is already taken' })
      }
      return res.status(409).json({ message: 'Account already exists' })
    }
    console.error(err)
    res.status(500).json({ message: 'Could not create account' })
  }
})

router.post('/login', authLimiter, async (req, res) => {
  const { identifier, password } = req.body || {}

  if (typeof identifier !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Invalid credentials' })
  }

  try {
    const result = await pool.query<UserRow & { password_hash: string; token_version: number }>(
      `SELECT ${USER_COLUMNS}, password_hash, token_version
       FROM users
       WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1)`,
      [identifier]
    )

    const user = result.rows[0]

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash)
    if (!passwordMatches) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    setAuthCookie(res, signToken(user.id, user.token_version))
    res.json(toPublicUser(user))
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Could not log in' })
  }
})

router.post('/logout', (req, res) => {
  clearAuthCookie(res)
  res.status(204).end()
})

router.get('/me', requireAuth, async (req, res) => {
  try {
    const result = await pool.query<UserRow>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
      [req.userId]
    )
    const user = result.rows[0]
    if (!user) {
      return res.status(401).json({ message: 'Not logged in' })
    }
    res.json(toPublicUser(user))
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Could not load user' })
  }
})

export default router
