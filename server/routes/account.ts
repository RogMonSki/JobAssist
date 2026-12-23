import express from 'express'
import bcrypt from 'bcrypt'
import rateLimit from 'express-rate-limit'
import { DatabaseError } from 'pg'
import pool from '../db.js'
import requireAuth from '../middleware/requireAuth.js'
import { clearAuthCookie, setAuthCookie, signToken } from '../session.js'
import {
  BCRYPT_COST,
  USER_COLUMNS,
  parseAccountUpdate,
  passwordProblem,
  toPublicUser,
  type AccountUpdate,
  type UserRow,
} from '../services/users.js'

const router = express.Router()
router.use(requireAuth)

const FIELD_COLUMNS: [keyof AccountUpdate, string][] = [
  ['firstName', 'first_name'],
  ['lastName', 'last_name'],
  ['username', 'username'],
  ['remindersEnabled', 'reminders_enabled'],
]

const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => String(req.userId),
  message: { message: 'Too many password attempts. Try again later.' },
})

router.patch('/', async (req, res) => {
  const parsed = parseAccountUpdate(req.body)
  if (!parsed.ok) {
    return res.status(400).json({ message: parsed.message })
  }

  const assignments: string[] = []
  const values: unknown[] = []
  for (const [field, column] of FIELD_COLUMNS) {
    const value = parsed.fields[field]
    if (value !== undefined) {
      values.push(value)
      assignments.push(`${column} = $${values.length}`)
    }
  }
  values.push(req.userId)

  try {
    const result = await pool.query<UserRow>(
      `UPDATE users SET ${assignments.join(', ')}
       WHERE id = $${values.length}
       RETURNING ${USER_COLUMNS}`,
      values
    )
    const user = result.rows[0]
    if (!user) {
      return res.status(401).json({ message: 'Not logged in' })
    }
    res.json(toPublicUser(user))
  } catch (err) {
    if (err instanceof DatabaseError && err.constraint === 'users_username_lower_idx') {
      return res.status(409).json({ message: 'That username is already taken' })
    }
    console.error(err)
    res.status(500).json({ message: 'Could not update account' })
  }
})

router.post('/password', passwordLimiter, async (req, res) => {
  const body: unknown = req.body
  if (
    typeof body !== 'object' ||
    body === null ||
    !('currentPassword' in body) ||
    !('newPassword' in body) ||
    typeof body.currentPassword !== 'string' ||
    typeof body.newPassword !== 'string'
  ) {
    return res.status(400).json({ message: 'Current and new password are required' })
  }
  const { currentPassword, newPassword } = body
  const problem = passwordProblem(newPassword, 'New password')
  if (problem) {
    return res.status(400).json({ message: problem })
  }
  if (newPassword === currentPassword) {
    return res.status(400).json({ message: 'New password must be different from the current one' })
  }

  try {
    const current = await pool.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [
      req.userId,
    ])
    const oldHash = current.rows[0]?.password_hash
    if (oldHash === undefined) {
      return res.status(401).json({ message: 'Not logged in' })
    }
    if (!(await bcrypt.compare(currentPassword, oldHash))) {
      return res.status(400).json({ message: 'Current password is incorrect' })
    }

    const newHash = await bcrypt.hash(newPassword, BCRYPT_COST)
    const updated = await pool.query<{ id: number; token_version: number }>(
      `UPDATE users
       SET password_hash = $1, token_version = token_version + 1
       WHERE id = $2 AND password_hash = $3
       RETURNING id, token_version`,
      [newHash, req.userId, oldHash]
    )
    const user = updated.rows[0]
    if (!user) {
      return res.status(409).json({ message: 'Your password was changed elsewhere. Please try again.' })
    }

    setAuthCookie(res, signToken(user.id, user.token_version))
    res.status(204).end()
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Could not change password' })
  }
})

router.post('/sign-out-everywhere', async (req, res) => {
  try {
    const result = await pool.query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [
      req.userId,
    ])
    if (result.rowCount === 0) {
      return res.status(401).json({ message: 'Not logged in' })
    }
    clearAuthCookie(res)
    res.status(204).end()
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Could not sign out everywhere' })
  }
})

router.post('/delete', passwordLimiter, async (req, res) => {
  const body: unknown = req.body
  if (
    typeof body !== 'object' ||
    body === null ||
    !('password' in body) ||
    typeof body.password !== 'string' ||
    body.password === ''
  ) {
    return res.status(400).json({ message: 'Password is required' })
  }

  try {
    const current = await pool.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [
      req.userId,
    ])
    const passwordHash = current.rows[0]?.password_hash
    if (passwordHash === undefined) {
      return res.status(401).json({ message: 'Not logged in' })
    }
    if (!(await bcrypt.compare(body.password, passwordHash))) {
      return res.status(400).json({ message: 'Password is incorrect' })
    }

    const deleted = await pool.query('DELETE FROM users WHERE id = $1 AND password_hash = $2', [
      req.userId,
      passwordHash,
    ])
    if (deleted.rowCount === 0) {
      return res.status(409).json({ message: 'Your password was changed elsewhere. Please try again.' })
    }

    clearAuthCookie(res)
    res.status(204).end()
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Could not delete account' })
  }
})

export default router
