import type { Role } from '@/types/supabase'

const ALLOWED_INVITEE_ROLES: Record<Role, Role[]> = {
  owner: ['admin', 'member'],
  admin: ['member'],
  member: [],
  viewer: [],
}

export function allowedInviteeRoles(inviterRole: Role): Role[] {
  return [...(ALLOWED_INVITEE_ROLES[inviterRole] ?? [])]
}

export function canInvite(inviterRole: Role, inviteeRole: Role): boolean {
  return allowedInviteeRoles(inviterRole).includes(inviteeRole)
}

export function isInvitationAuthorized(
  inviterRole: Role,
  inviteeRole: Role,
): boolean {
  return canInvite(inviterRole, inviteeRole)
}
