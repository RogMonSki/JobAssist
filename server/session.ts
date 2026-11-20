import jwt from 'jsonwebtoken'
import type { Response } from 'express'
import config from './config.js'

const SESSION_DAYS = 7

export interface SessionPayload {
  userId: number
  tokenVersion: number
}

export function signToken(userId: number, tokenVersion: number): string {
  const payload: SessionPayload = { userId, tokenVersion }
  return jwt.sign(payload, config.jwtSecret, { expiresIn: `${SESSION_DAYS}d` })
}

export function verifyToken(token: string): SessionPayload {
  const payload = jwt.verify(token, config.jwtSecret)
  if (
    typeof payload === 'string' ||
    typeof payload.userId !== 'number' ||
    typeof payload.tokenVersion !== 'number'
  ) {
    throw new Error('Malformed token payload')
  }
  return { userId: payload.userId, tokenVersion: payload.tokenVersion }
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  })
}
