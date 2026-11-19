export const USER_COLUMNS = 'id, email, username, first_name, last_name, reminders_enabled'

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
