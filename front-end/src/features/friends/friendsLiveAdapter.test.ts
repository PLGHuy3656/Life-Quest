import { beforeEach, describe, expect, it, vi } from 'vitest'
import { friendsKeys } from '@/hooks/useFriendsData'
import { friendsApi } from '@/services/api/friendsApi'
import { usersApi } from '@/services/api/usersApi'
import { useAuthStore } from '@/stores/authStore'
import {
  mapAcceptedFriendToPerson,
  mapRequestToPerson,
  mapSearchResultToPerson,
  mapSearchStatusToRelation,
} from './friendsLiveAdapter'

describe('INT-01B Profile & Friends Live Adapters & Session Isolation', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    vi.restoreAllMocks()
  })

  it('maps accepted friends, incoming/outgoing requests, and search relationship statuses', () => {
    const accepted = mapAcceptedFriendToPerson({
      friendshipId: 'fs-1',
      friendId: 'user-b',
      username: 'minhanh_b',
      profile: { displayName: 'Minh Anh B', bio: 'Focus every day', title: 'Adventurer' },
      level: 4,
      totalXp: 520,
      since: '2026-11-28T10:00:00.000Z',
    })
    expect(accepted.id).toBe('user-b')
    expect(accepted.friendshipId).toBe('fs-1')
    expect(accepted.relation).toBe('FRIEND')
    expect(accepted.level).toBe(4)

    const incoming = mapRequestToPerson(
      {
        id: 'req-1',
        requesterId: 'user-c',
        receiverId: 'user-a',
        status: 'PENDING',
        createdAt: '2026-11-29T08:00:00.000Z',
        requester: { id: 'user-c', username: 'giabao_c', profile: { displayName: 'Gia Bảo C' } },
        receiver: { id: 'user-a', username: 'user_a', profile: null },
      },
      'incoming'
    )
    expect(incoming.id).toBe('user-c')
    expect(incoming.requestId).toBe('req-1')
    expect(incoming.relation).toBe('PENDING_IN')

    expect(mapSearchStatusToRelation('NONE')).toBe('NON_FRIEND')
    expect(mapSearchStatusToRelation('PENDING_INCOMING')).toBe('PENDING_IN')
    expect(mapSearchStatusToRelation('PENDING_OUTGOING')).toBe('PENDING_OUT')
    expect(mapSearchStatusToRelation('ACCEPTED')).toBe('FRIEND')

    const incomingMap = new Map([['user-c', 'req-1']])
    const searchMapped = mapSearchResultToPerson(
      {
        id: 'user-c',
        username: 'giabao_c',
        profile: { displayName: 'Gia Bảo C' },
        gamification: { level: 3 },
        relationshipStatus: 'PENDING_INCOMING',
      },
      incomingMap
    )
    expect(searchMapped.requestId).toBe('req-1')
    expect(searchMapped.relation).toBe('PENDING_IN')
    expect(searchMapped.level).toBe(3)
  })

  it('uses distinct user-scoped query keys and bumps sessionGeneration on account switch', () => {
    expect(friendsKeys.list('user-a')).not.toEqual(friendsKeys.list('user-b'))
    expect(friendsKeys.requests('user-a', 'incoming')).not.toEqual(
      friendsKeys.requests('user-b', 'incoming')
    )
    expect(friendsKeys.search('user-a', 'minh')).not.toEqual(friendsKeys.search('user-b', 'minh'))

    const gen0 = useAuthStore.getState().sessionGeneration
    useAuthStore.getState().setSession({
      accessToken: 'tok-a',
      refreshToken: 'ref-a',
      user: { id: 'user-a', email: 'a@example.com', username: 'usera', status: 'ACTIVE' },
    })
    const gen1 = useAuthStore.getState().sessionGeneration
    useAuthStore.getState().clearSession()
    const gen2 = useAuthStore.getState().sessionGeneration
    expect(gen1).toBeGreaterThan(gen0)
    expect(gen2).toBeGreaterThan(gen1)
    expect(useAuthStore.getState().accessToken).toBe('')
    expect(useAuthStore.getState().user).toBeNull()
  })

  it('calls exact Backend endpoints for usersApi and friendsApi contract', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'tok-contract-test',
      refreshToken: null,
      user: { id: 'u1', email: 'u1@example.com', username: 'u1', status: 'ACTIVE' },
    })
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/users/me')) {
        return new Response(JSON.stringify({ success: true, data: { id: 'u1', username: 'u1' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url.includes('/users/u2')) {
        return new Response(
          JSON.stringify({ success: true, data: { id: 'u2', username: 'u2', profile: null } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (url.includes('/friends/search')) {
        return new Response(JSON.stringify({ success: true, data: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ success: true, data: { id: 'fs-1', status: 'BLOCKED' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    await usersApi.getMe()
    await usersApi.getUserById('u2')
    await friendsApi.searchUsers('minh')
    await friendsApi.blockUser('u2')

    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]))
    expect(calledUrls.some((u) => u.endsWith('/users/me'))).toBe(true)
    expect(calledUrls.some((u) => u.endsWith('/users/u2'))).toBe(true)
    expect(calledUrls.some((u) => u.includes('/friends/search?q=minh'))).toBe(true)
    expect(calledUrls.some((u) => u.endsWith('/friends/u2/block'))).toBe(true)
  })
})
