import type { Server } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createAiPipelineApp } from '../src/app.js'
import { generateFriendSuggestions } from '../src/engines/friendMatcherEngine.js'
import { buildMemoriesCollage } from '../src/engines/memoriesCollageEngine.js'

const TEST_ENV = {
  port: 8001,
  serviceKey: 'test-secret-key',
  aiApiKey: '',
  aiModel: 'gemini-2.5-flash',
  aiTimeoutMs: 5000,
  enableTonePolish: false,
  allowedOrigins: ['http://localhost:5173']
}

describe('Friend Matcher Engine', () => {
  it('ranks candidates by compatibility and excludes existing friends & blocked users', () => {
    const res = generateFriendSuggestions({ useMockIfEmpty: true })

    expect(res.dataSource).toBe('MOCK')
    expect(res.totalExcluded).toBe(2) // existing friend u-minh-anh + blocked u-blocked-spam
    expect(res.suggestions.length).toBe(4)
    expect(res.suggestions.some((s) => s.userId === 'u-minh-anh')).toBe(false)
    expect(res.suggestions.some((s) => s.userId === 'u-blocked-spam')).toBe(false)

    // Top 2 are strong accountability matches (Linh Chi & Thảo Vy), Nam Phong ranks last
    expect(['u-linh-chi', 'u-thao-vy']).toContain(res.suggestions[0].userId)
    expect(res.suggestions[0].matchScore).toBeGreaterThanOrEqual(70)
    expect(res.suggestions[res.suggestions.length - 1].userId).toBe('u-nam-phong')

    const thaoVy = res.suggestions.find((s) => s.userId === 'u-thao-vy')
    expect(thaoVy).toBeDefined()
    expect(thaoVy?.mutualFriendsCount).toBe(2)
    expect(thaoVy?.matchTags.some((t) => t.includes('bạn chung'))).toBe(true)
    expect(thaoVy?.foxReason).toContain('Thảo Vy')
  })

  it('respects custom live candidates and limit parameter', () => {
    const res = generateFriendSuggestions({
      currentUser: {
        userId: 'u-a',
        username: 'alpha',
        displayName: 'Alpha',
        timezone: 'Asia/Ho_Chi_Minh',
        preferredActiveHour: 7,
        level: 5,
        currentStreak: 10,
        goalTitles: ['Chạy bộ 5km'],
        questCategories: ['sports'],
        friendIds: ['u-shared'],
        blockedUserIds: []
      },
      candidates: [
        {
          userId: 'u-b',
          username: 'beta',
          displayName: 'Beta',
          timezone: 'Asia/Ho_Chi_Minh',
          preferredActiveHour: 7,
          level: 5,
          currentStreak: 9,
          goalTitles: ['Chạy bộ 5km mỗi sáng'],
          questCategories: ['sports'],
          friendIds: ['u-shared']
        },
        {
          userId: 'u-c',
          username: 'gamma',
          displayName: 'Gamma',
          timezone: 'UTC',
          preferredActiveHour: 22,
          level: 1,
          currentStreak: 0,
          goalTitles: ['Vẽ tranh'],
          questCategories: ['art'],
          friendIds: []
        }
      ],
      limit: 1
    })

    expect(res.dataSource).toBe('LIVE')
    expect(res.suggestions).toHaveLength(1)
    expect(res.suggestions[0].userId).toBe('u-b')
  })
})

describe('Memories Cinema Collage Engine', () => {
  it('builds 8-slot Memories Cinema SVG collage using only FRIENDS photos from verified friends', () => {
    const res = buildMemoriesCollage({ useMockIfEmpty: true })

    expect(res.eligible).toBe(true)
    expect(res.dataSource).toBe('MOCK')
    expect(res.outputVisibility).toBe('FRIENDS')
    expect(res.allParticipantsAreFriends).toBe(true)
    expect(res.templateId).toBe('MEMORIES_CINEMA_PALETTE_V1')
    expect(res.canvas.totalSlots).toBe(8)
    expect(res.canvas.filledSlots).toBe(5)

    // Private post (post-mem-6) and non-friend post (post-mem-7) MUST be excluded
    expect(res.includedPostIds).not.toContain('post-mem-6')
    expect(res.includedPostIds).not.toContain('post-mem-7')
    expect(res.excludedPhotos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ postId: 'post-mem-6', reason: 'PRIVATE_POST_EXCLUDED' }),
        expect.objectContaining({ postId: 'post-mem-7', reason: 'NOT_A_FRIEND' })
      ])
    )

    expect(res.svgMarkup).toContain('MEMORIES CINEMA')
    expect(res.svgMarkup).toContain('PHOTO PALETTE')
    expect(res.svgDataUri?.startsWith('data:image/svg+xml;base64,')).toBe(true)
  })

  it('returns eligible=false when fewer than 2 friend photos remain after privacy filtering', () => {
    const res = buildMemoriesCollage({
      viewerUserId: 'u-self',
      viewerFriendIds: ['u-friend-1'],
      collageMode: 'FRIENDS_SOCIAL',
      useMockIfEmpty: false,
      photos: [
        {
          postId: 'p-1',
          mediaId: 'm-1',
          authorId: 'u-self',
          authorName: 'Bạn',
          visibility: 'PRIVATE',
          caption: 'Riêng tư'
        },
        {
          postId: 'p-2',
          mediaId: 'm-2',
          authorId: 'u-stranger',
          authorName: 'Người lạ',
          visibility: 'FRIENDS',
          caption: 'Không phải bạn'
        },
        {
          postId: 'p-3',
          mediaId: 'm-3',
          authorId: 'u-friend-1',
          authorName: 'Bạn thân',
          visibility: 'FRIENDS',
          caption: 'Chỉ có 1 ảnh hợp lệ'
        }
      ]
    })

    expect(res.eligible).toBe(false)
    expect(res.svgMarkup).toBeNull()
    expect(res.excludedPhotos).toHaveLength(2)
  })

  it('supports PERSONAL_PRIVATE mode including only owner photos and setting outputVisibility=PRIVATE', () => {
    const res = buildMemoriesCollage({
      viewerUserId: 'u-self',
      collageMode: 'PERSONAL_PRIVATE',
      useMockIfEmpty: false,
      photos: [
        {
          postId: 'p-own-1',
          mediaId: 'm-1',
          authorId: 'u-self',
          authorName: 'Khánh',
          visibility: 'PRIVATE',
          caption: 'Kỷ niệm cá nhân 1'
        },
        {
          postId: 'p-own-2',
          mediaId: 'm-2',
          authorId: 'u-self',
          authorName: 'Khánh',
          visibility: 'FRIENDS',
          caption: 'Kỷ niệm cá nhân 2'
        },
        {
          postId: 'p-other',
          mediaId: 'm-3',
          authorId: 'u-friend-1',
          authorName: 'Minh Anh',
          visibility: 'FRIENDS',
          caption: 'Ảnh bạn bè'
        }
      ]
    })

    expect(res.eligible).toBe(true)
    expect(res.outputVisibility).toBe('PRIVATE')
    expect(res.includedPostIds).toEqual(['p-own-1', 'p-own-2'])
    expect(res.excludedPhotos).toEqual([
      expect.objectContaining({ postId: 'p-other', reason: 'NOT_OWNER_IN_PERSONAL_MODE' })
    ])
  })
})

describe('Social Friends & Memories HTTP Routes', () => {
  let server: Server
  let baseUrl = ''

  beforeAll(async () => {
    const app = createAiPipelineApp(TEST_ENV)
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address()
        const port = typeof addr === 'object' && addr ? addr.port : 0
        baseUrl = `http://127.0.0.1:${port}`
        resolve()
      })
    })
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  async function postJson(path: string, body: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body)
    })
    return { status: res.status, body: (await res.json()) as Record<string, any> }
  }

  it('serves preview & protected endpoints for friend suggestions and memories collage', async () => {
    const previewFriends = await postJson('/v1/social/friend-suggestions-preview', {})
    expect(previewFriends.status).toBe(200)
    expect(previewFriends.body.success).toBe(true)
    expect(previewFriends.body.data.suggestions.length).toBeGreaterThan(0)

    const unauthFriends = await postJson('/v1/social/friend-suggestions', {})
    expect(unauthFriends.status).toBe(401)

    const authFriends = await postJson(
      '/v1/social/friend-suggestions',
      {},
      { 'x-ai-service-key': 'test-secret-key' }
    )
    expect(authFriends.status).toBe(200)
    expect(authFriends.body.data.suggestions[0].matchScore).toBeGreaterThanOrEqual(70)

    const previewCollage = await postJson('/v1/social/memories-collage-preview', {})
    expect(previewCollage.status).toBe(200)
    expect(previewCollage.body.data.eligible).toBe(true)
    expect(previewCollage.body.data.svgMarkup).toContain('MEMORIES CINEMA')

    const authCollage = await postJson(
      '/v1/social/memories-collage',
      {},
      { 'x-ai-service-key': 'test-secret-key' }
    )
    expect(authCollage.status).toBe(200)
    expect(authCollage.body.data.outputVisibility).toBe('FRIENDS')
  })
})
