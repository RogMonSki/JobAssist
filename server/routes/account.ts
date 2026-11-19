import express from 'express'
import pool from '../db.js'
import requireAuth from '../middleware/requireAuth.js'
import { USER_COLUMNS, toPublicUser, type UserRow } from '../users.js'

const router = express.Router()
router.use(requireAuth)

router.patch('/', async (req, res) => {
  const body: unknown = req.body
  if (
    typeof body !== 'object' ||
    body === null ||
    !('remindersEnabled' in body) ||
    typeof body.remindersEnabled !== 'boolean'
  ) {
    return res.status(400).json({ message: 'remindersEnabled must be true or false' })
  }

  try {
    const result = await pool.query<UserRow>(
      `UPDATE users SET reminders_enabled = $1 WHERE id = $2 RETURNING ${USER_COLUMNS}`,
      [body.remindersEnabled, req.userId]
    )
    const user = result.rows[0]
    if (!user) {
      return res.status(401).json({ message: 'Not logged in' })
    }
    res.json(toPublicUser(user))
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Could not update account' })
  }
})

export default router
