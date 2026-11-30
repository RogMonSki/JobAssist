import type { RequestHandler } from 'express'
import pool from '../db.js'
import { setAuthCookie, shouldRenew, signToken, verifyToken, type SessionPayload } from '../session.js'

const requireAuth: RequestHandler = async (req, res, next) => {
  const token: unknown = req.cookies.token

  if (typeof token !== 'string' || token === '') {
    res.status(401).json({ message: 'Not logged in' })
    return
  }

  let session: SessionPayload
  try {
    session = verifyToken(token)
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' })
    return
  }

  try {
    const result = await pool.query<{ token_version: number }>(
      'SELECT token_version FROM users WHERE id = $1',
      [session.userId]
    )
    const user = result.rows[0]
    if (!user || user.token_version !== session.tokenVersion) {
      res.status(401).json({ message: 'Invalid or expired session' })
      return
    }
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Could not check session' })
    return
  }

  if (shouldRenew(session.issuedAt)) {
    setAuthCookie(res, signToken(session.userId, session.tokenVersion))
  }

  req.userId = session.userId
  next()
}

export default requireAuth
