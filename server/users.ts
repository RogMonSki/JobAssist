export const USER_COLUMNS = 'id, email, username, first_name, last_name, reminders_enabled'

export const BCRYPT_COST = 12
export const MIN_PASSWORD_LENGTH = 8
// bcrypt ignores everything after the first 72 bytes of a password.
export const MAX_PASSWORD_BYTES = 72
export const MAX_NAME_LENGTH = 100

// Mirrors the username_shape CHECK constraint on users.
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/

export const USERNAME_RULES = 'Username must be 3-30 characters: letters, numbers, underscores only'

export interface UserRow {
  id: number
  email: string
  username: string
  first_name: string
  last_name: string
  reminders_enabled: boolean
}

export interface PublicUser {
  id: number
  email: string
  username: string
  firstName: string
  lastName: string
  remindersEnabled: boolean
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    firstName: row.first_name,
    lastName: row.last_name,
    remindersEnabled: row.reminders_enabled,
  }
}

export function passwordProblem(password: string, label = 'Password'): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `${label} must be at least ${MIN_PASSWORD_LENGTH} characters`
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return `${label} must be at most ${MAX_PASSWORD_BYTES} characters (fewer if it uses emoji or accented letters)`
  }
  return null
}

export function parseName(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  return trimmed !== '' && trimmed.length <= MAX_NAME_LENGTH ? trimmed : null
}

export interface AccountUpdate {
  firstName?: string
  lastName?: string
  username?: string
  remindersEnabled?: boolean
}

export type AccountUpdateResult = { ok: true; fields: AccountUpdate } | { ok: false; message: string }

export function parseAccountUpdate(body: unknown): AccountUpdateResult {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, message: 'Nothing to update' }
  }

  const fields: AccountUpdate = {}

  if ('firstName' in body) {
    const firstName = parseName(body.firstName)
    if (firstName === null) {
      return { ok: false, message: `First name is required (max ${MAX_NAME_LENGTH} characters)` }
    }
    fields.firstName = firstName
  }
  if ('lastName' in body) {
    const lastName = parseName(body.lastName)
    if (lastName === null) {
      return { ok: false, message: `Last name is required (max ${MAX_NAME_LENGTH} characters)` }
    }
    fields.lastName = lastName
  }
  if ('username' in body) {
    if (typeof body.username !== 'string' || !USERNAME_PATTERN.test(body.username)) {
      return { ok: false, message: USERNAME_RULES }
    }
    fields.username = body.username
  }
  if ('remindersEnabled' in body) {
    if (typeof body.remindersEnabled !== 'boolean') {
      return { ok: false, message: 'remindersEnabled must be true or false' }
    }
    fields.remindersEnabled = body.remindersEnabled
  }

  if (Object.keys(fields).length === 0) {
    return { ok: false, message: 'Nothing to update' }
  }
  return { ok: true, fields }
}
