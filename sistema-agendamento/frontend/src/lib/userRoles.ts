import type { User } from '../types'

export function userRoleLabel(role: User['role']): string {
  switch (role) {
    case 'therapist':
      return 'Massoterapeuta'
    case 'ti':
      return 'TI'
    case 'admin':
      return 'Admin'
    default:
      return role
  }
}