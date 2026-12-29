import { describe, it, expect } from 'vitest'
import type { Role } from '@/types/supabase'
import {
  allowedInviteeRoles,
  canInvite,
  isInvitationAuthorized,
} from './rbac'

describe('role-authorization (invitations)', () => {
  describe('allowedInviteeRoles', () => {
    it('owner peut inviter administrateur et employé', () => {
      expect(allowedInviteeRoles('owner')).toEqual(['admin', 'member'])
    })

    it('administrateur peut inviter uniquement un employé', () => {
      expect(allowedInviteeRoles('admin')).toEqual(['member'])
    })

    it('employé ne peut inviter personne', () => {
      expect(allowedInviteeRoles('member')).toEqual([])
    })

    it('observateur ne peut inviter personne', () => {
      expect(allowedInviteeRoles('viewer')).toEqual([])
    })
  })

  describe('canInvite', () => {
    it.each([
      ['owner', 'admin', true],
      ['owner', 'member', true],
      ['owner', 'owner', false],
      ['owner', 'viewer', false],
      ['admin', 'member', true],
      ['admin', 'admin', false],
      ['admin', 'owner', false],
      ['member', 'member', false],
      ['viewer', 'member', false],
    ])('canInvite(%s, %s) = %s', (inviter, invitee, expected) => {
      expect(canInvite(inviter as Role, invitee as Role)).toBe(expected)
    })
  })

  describe('isInvitationAuthorized', () => {
    it('rejette un rôle d\'invité non autorisé pour l\'inviteur', () => {
      expect(isInvitationAuthorized('admin', 'owner')).toBe(false)
      expect(isInvitationAuthorized('member', 'member')).toBe(false)
    })

    it('accepte un rôle d\'invité autorisé', () => {
      expect(isInvitationAuthorized('owner', 'admin')).toBe(true)
      expect(isInvitationAuthorized('admin', 'member')).toBe(true)
    })
  })
})
