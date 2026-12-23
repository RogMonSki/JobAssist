import { todayIsoDate } from '../../format'
import type { ApplicationStatus } from '../../types'

export function appliedOnForStatus(status: ApplicationStatus, current: string | null): string | null {
  if (status === 'saved') {
    return null
  }
  if (status === 'applied') {
    return current || todayIsoDate()
  }
  return current
}
