import jwt from 'jsonwebtoken'
import type { Response } from 'express'
import config from './config.js'

const SESSION_DAYS = 7
const RENEW_AFTER_SECONDS = 24 * 60 * 60
const COOKIE_NAME = 'token'

export interface SessionPayload {
  userId: number
  tokenVersion: number
  issuedAt: number
}

export function signToken(userId: number, tokenVersion: number): string {
  return jwt.sign({ userId, tokenVersion }, config.jwtSecret, { expiresIn: `${SESSION_DAYS}d` })
}

export function verifyToken(token: string): SessionPayload {
  const payload = jwt.verify(token, config.jwtSecret)
  if (
    typeof payload === 'string' ||
    typeof payload.userId !== 'number' ||
    typeof payload.tokenVersion !== 'number' ||
    typeof payload.iat !== 'number'
  ) {
    throw new Error('Malformed token payload')
  }
  return { userId: payload.userId, tokenVersion: payload.tokenVersion, issuedAt: payload.iat }
}

export function shouldRenew(issuedAt: number, nowMs = Date.now()): boolean {
  return nowMs / 1000 - issuedAt >= RENEW_AFTER_SECONDS
}

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.isProd,
} as const

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 })
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, cookieOptions)
}
