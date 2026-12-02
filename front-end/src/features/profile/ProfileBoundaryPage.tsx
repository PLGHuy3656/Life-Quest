import { AvatarFace } from '@/components/ui/PrivateAvatar'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import {
  Award,
  Backpack,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  Flag,
  Flame,
  Glasses,
  HardHat,
  Heart,
  Lock,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Share2,
  Shield,
  ShieldOff,
  Shirt,
  ShoppingBag,
  Smile,
  Sparkles,
  Star,
  Sun,
  Swords,
  Timer,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import {
  ClothCover,
  DecorativeLabel,
  FoxStage,
  JournalIllustration,
  MountedPhoto,
  PrivacyPill,
  type ClothColor,
} from '@/features/journal/JournalPrimitives'
import { useAlbumStore } from '@/features/album/albumStore'
import { useOptionalCompanion } from '@/features/mascot/CompanionProvider'
import { getCatalogItemById, WARDROBE_OUTFIT_PRESETS } from '@/features/wardrobe/wardrobeCatalog'
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/StateViews'
import {
  useGamificationMeQuery,
  useStreaksQuery,
  useTodayQuery,
  useUserMeQuery,
} from '@/hooks/useDashboardData'
import { useFriendRequestsQuery, useFriendsQuery } from '@/hooks/useFriendsData'
import { useWorkGoalsQuery } from '@/hooks/useWorkData'
import { friendsApi } from '@/services/api/friendsApi'
import { usersApi } from '@/services/api/usersApi'
import { useAuthStore } from '@/stores/authStore'
import { useFriendsStore } from '@/stores/friendsStore'
import { LiveFriendsPanel } from './LiveFriendsPanel'
import { LiveFriendProfileView } from './LiveFriendProfileView'
import { OwnerSavedPostsPanel } from './OwnerSavedPostsPanel'
import { LiveOwnerMomentsPanel } from '@/features/album/LiveOwnerMomentsPanel'
import { PrivateMediaImage } from '@/features/album/PrivateMediaImage'
import { LiveAchievementsPanel } from './LiveAchievementsPanel'
import { albumsApi } from '@/services/api/albumsApi'
import { shopApi } from '@/services/api/shopApi'
import {
  MOCK_LOGIN_CREDENTIALS,
  PROFILE_AVATAR_PRESETS,
  useMockProfileStore,
  type EditableProfileData,
} from '@/stores/mockProfileStore'
import {
  BASE_PROFILE_BADGES,
  DECORATIVE_TITLES_MOCK,
  MOCK_OTHER_PROFILES,
  OWN_SAMPLE_MOMENTS,
  projectProfileForViewer,
  type ViewerRelation,
} from './profileFixtures'
import { ProfileEditDrawer } from './ProfileEditDrawer'
import { getAvatarInitials } from '@/stores/profileAvatarPreview'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import { mediaApi } from '@/services/api/mediaApi'
import { avatarPreviewBlob, processCustomAvatarFile } from './avatarUpload'
import jStyles from '@/features/journal/journal.module.css'
import styles from './AdventureProfile.module.css'

type ProfileTab = 'overview' | 'badges' | 'album' | 'moments' | 'friends' | 'saved'
type AlbumTabFilter = 'all' | 'mine' | 'group' | 'quest'


const BADGE_VISUALS: Record<string, { icon: typeof Trophy; bg: string; color: string }> = {
  'streak-fire': { icon: Flame, bg: '#FFF1EB', color: '#F26B3A' },
  'xp-master': { icon: Star, bg: '#FEF6E4', color: '#D99B1E' },
  champion: { icon: Trophy, bg: '#EEF2FF', color: '#3955A3' },
  'quest-voyager': { icon: Flag, bg: '#FFF1EB', color: '#E05528' },
  'early-bird': { icon: Sun, bg: '#E6F6F2', color: '#168C78' },
  'focus-keeper': { icon: Timer, bg: '#EEF2FF', color: '#16324A' },
  'coin-collector': { icon: Coins, bg: '#FEF6E4', color: '#C58716' },
  'task-finisher': { icon: CheckCircle2, bg: '#E6F6F2', color: '#168C78' },
  photographer: { icon: Camera, bg: '#FFF1EB', color: '#F26B3A' },
  'companion-duo': { icon: Users, bg: '#EEF2FF', color: '#3955A3' },
  bookworm: { icon: BookOpen, bg: '#E6F6F2', color: '#168C78' },
  trailblazer: { icon: Compass, bg: '#FEF6E4', color: '#D99B1E' },
}

const BADGE_TONE_STYLE = {
  orange: { bg: '#FFF1EB', color: '#F26B3A' },
  teal: { bg: '#E6F6F2', color: '#168C78' },
  navy: { bg: '#EEF2FF', color: '#16324A' },
  gold: { bg: '#FEF6E4', color: '#C58716' },
} as const

const PROFILE_COSMETIC_SLOT_META = [
  { slot: 'HEAD', label: 'HEAD', defaultName: null, icon: HardHat },
  { slot: 'BACK', label: 'BACK', defaultName: 'Balo mặc định', icon: Backpack },
  { slot: 'HAND_RIGHT', label: 'HAND', defaultName: null, icon: Glasses },
  { slot: 'NECK', label: 'NECK', defaultName: 'Khăn đỏ (mặc định)', icon: Sparkles },
  { slot: 'BODY', label: 'BODY', defaultName: null, icon: Shirt },
  { slot: 'FACE', label: 'FACE', defaultName: null, icon: Smile },
] as const

export function ProfileBoundaryPage() {
  const { userId: routeUserId } = useParams<{ userId?: string }>()
  const queryClient = useQueryClient()

  const authUser = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const setSession = useAuthStore((s) => s.setSession)
  const clearSession = useAuthStore((s) => s.clearSession)

  const isMockSession = useMockProfileStore((s) => s.isMockSession)
  const mockProfile = useMockProfileStore((s) => s.profile)
  const mockStats = useMockProfileStore((s) => s.stats)
  const lastSavedAt = useMockProfileStore((s) => s.lastSavedAt)
  const activateMockSession = useMockProfileStore((s) => s.activateMockSession)
  const deactivateMockSession = useMockProfileStore((s) => s.deactivateMockSession)
  const updateProfile = useMockProfileStore((s) => s.updateProfile)
  const resetProfile = useMockProfileStore((s) => s.resetProfile)

  const albums = useAlbumStore((s) => s.albums)
  const photos = useAlbumStore((s) => s.photos)
  const companion = useOptionalCompanion()
  const userQuery = useUserMeQuery()
  const todayQuery = useTodayQuery()
  const gamificationQuery = useGamificationMeQuery()
  const liveGoalsQuery = useWorkGoalsQuery()
  const streaksQuery = useStreaksQuery()
  const liveFriendsQuery = useFriendsQuery()
  const liveIncomingRequestsQuery = useFriendRequestsQuery('incoming')
  const liveEquippedInventoryQuery = useQuery({
    queryKey: ['inventory', 'equipped'],
    queryFn: () => shopApi.getInventory({ isEquipped: true }),
    enabled: isAuthenticated,
    staleTime: 15_000,
  })
  const liveOwnerAlbumsQuery = useQuery({
    queryKey: ['int01g', 'albums'],
    queryFn: () => albumsApi.listAlbums(),
    enabled: isAuthenticated,
    staleTime: 15_000,
  })

  const equippedProfileFrameGradient = useMemo(() => {
    if (!isAuthenticated || !liveEquippedInventoryQuery.data) return null
    const inv = liveEquippedInventoryQuery.data.find((x) => x.equipSlot === 'PROFILE_FRAME')
    const meta = (inv?.rewardItem?.metadata ?? {}) as Record<string, unknown>
    return typeof meta.ringGradient === 'string' ? meta.ringGradient : null
  }, [isAuthenticated, liveEquippedInventoryQuery.data])

  const equippedProfileTitleName = useMemo(() => {
    if (!isAuthenticated || !liveEquippedInventoryQuery.data) return null
    const inv = liveEquippedInventoryQuery.data.find((x) => x.equipSlot === 'PROFILE_TITLE')
    return inv?.rewardItem?.name ?? null
  }, [isAuthenticated, liveEquippedInventoryQuery.data])

  const liveCosmeticSlots = useMemo(() => {
    const equipped: Record<string, string | undefined> = { ...(companion?.equippedCosmetics ?? {}) }
    if (isAuthenticated && liveEquippedInventoryQuery.data) {
      for (const inv of liveEquippedInventoryQuery.data) {
        if (inv.equipSlot && inv.rewardItem?.code) {
          equipped[inv.equipSlot] = inv.rewardItem.code
        }
      }
    }
    return PROFILE_COSMETIC_SLOT_META.map((meta) => {
      const itemId =
        meta.slot === 'HAND_RIGHT'
          ? (equipped.HAND_RIGHT ?? equipped.HAND_LEFT)
          : equipped[meta.slot]
      const catalogItem = itemId ? getCatalogItemById(itemId as Parameters<typeof getCatalogItemById>[0]) : undefined
      if (catalogItem) {
        return {
          slot: meta.label,
          name: catalogItem.displayNameVi,
          icon: meta.icon,
          equipped: true,
        }
      }
      if (meta.defaultName) {
        return {
          slot: meta.label,
          name: meta.defaultName,
          icon: meta.icon,
          equipped: true,
        }
      }
      return {
        slot: meta.label,
        name: 'Trống',
        icon: meta.icon,
        equipped: false,
      }
    })
  }, [companion?.equippedCosmetics, isAuthenticated, liveEquippedInventoryQuery.data])

  const ownFoxOutfitCaption = useMemo(() => {
    const equipped = companion?.equippedCosmetics ?? {}
    const equippedIds = Object.values(equipped).filter(Boolean)
    if (equippedIds.length === 0) {
      return 'Trang phục mặc định · Khăn đỏ & Balo'
    }
    const matchedPreset = WARDROBE_OUTFIT_PRESETS.find((preset) => {
      const presetSlots = Object.entries(preset.slots)
      return (
        presetSlots.length === equippedIds.length &&
        presetSlots.every(([slot, id]) => equipped[slot as keyof typeof equipped] === id)
      )
    })
    if (matchedPreset) {
      return `Bộ ${matchedPreset.nameVi} · ${equippedIds.length} món`
    }
    return `Đang mặc ${equippedIds.length} món từ Tủ đồ`
  }, [companion?.equippedCosmetics])

  const [activeTab, setActiveTab] = useState<ProfileTab>('overview')
  const [albumFilter, setAlbumFilter] = useState<AlbumTabFilter>('all')
  const [clothColor, setClothColor] = useState<ClothColor>('navy')
  const [editDrawerOpen, setEditDrawerOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [cheeredMoments, setCheeredMoments] = useState<Record<string, boolean>>({})
  const menuRef = useRef<HTMLDivElement>(null)
  const quickAvatarInputRef = useRef<HTMLInputElement>(null)

  const friendsPeople = useFriendsStore((s) => s.people)
  const sendFriendRequest = useFriendsStore((s) => s.sendRequest)
  const acceptFriendRequest = useFriendsStore((s) => s.acceptRequest)
  const declineFriendRequest = useFriendsStore((s) => s.declineRequest)
  const cancelFriendRequest = useFriendsStore((s) => s.cancelRequest)
  const unfriendUser = useFriendsStore((s) => s.unfriend)
  const blockFriendUser = useFriendsStore((s) => s.blockUser)
  const unblockFriendUser = useFriendsStore((s) => s.unblockUser)

  const isLiveAuthSelf = isAuthenticated && !isMockSession
  const ownFriendsList = useMemo(
    () => friendsPeople.filter((p) => p.relation === 'FRIEND'),
    [friendsPeople]
  )
  const ownFriendCount = isLiveAuthSelf
    ? (liveFriendsQuery.data?.length ?? 0)
    : ownFriendsList.length
  const incomingRequestsCount = useMemo(
    () =>
      isLiveAuthSelf
        ? (liveIncomingRequestsQuery.data?.length ?? 0)
        : friendsPeople.filter((p) => p.relation === 'PENDING_IN').length,
    [friendsPeople, isLiveAuthSelf, liveIncomingRequestsQuery.data]
  )

  useEffect(() => {
    setActiveTab('overview')
    setMenuOpen(false)
  }, [routeUserId])

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const isOwnRoute = !routeUserId || routeUserId === 'me' || routeUserId === authUser?.id

  const livePeer = useQuery({
    queryKey: ['friends', authUser?.id, 'public-profile', routeUserId],
    enabled: isLiveAuthSelf && Boolean(authUser?.id) && !isOwnRoute &&
      /^[0-9a-f-]{36}$/i.test(routeUserId ?? ''),
    queryFn: async () => {
      const profile = await usersApi.getUserById(routeUserId!)
      const visible = await friendsApi.searchUsers(profile.username)
      return visible.some((person) => person.id === profile.id) ? profile : null
    }
  })

  const otherProfileProjection = useMemo(() => {
    if (isOwnRoute || isLiveAuthSelf) return null
    const raw =
      MOCK_OTHER_PROFILES.find((u) => u.slug === routeUserId || u.id === routeUserId) ?? null
    const storeEntry = raw
      ? friendsPeople.find((p) => p.id === raw.id || p.slug === raw.slug)
      : undefined
    return projectProfileForViewer(raw, storeEntry?.relation, storeEntry?.isBlocker)
  }, [isOwnRoute, isLiveAuthSelf, routeUserId, friendsPeople])

  const liveUser = userQuery.data?.source === 'LIVE' ? userQuery.data.data : null
  const liveToday = todayQuery.data?.source === 'LIVE' ? todayQuery.data.data : null
  const liveGamification = isLiveAuthSelf ? gamificationQuery.data ?? liveToday?.gamification ?? null : null
  const primaryStreak =
    isLiveAuthSelf && Array.isArray(streaksQuery.data) && streaksQuery.data.length > 0
      ? streaksQuery.data[0]
      : null
  const useMockSelf = isMockSession || (!isAuthenticated && !liveUser)

  const ownDisplayName = useMockSelf
    ? mockProfile.displayName
    : liveUser?.profile?.displayName?.trim() || liveUser?.username || authUser?.username || 'Bạn'
  const ownHandle = useMockSelf
    ? mockProfile.username
    : liveUser?.username || authUser?.username || 'lifequest_user'
  const ownTitle = useMockSelf
    ? mockProfile.title
    : equippedProfileTitleName || liveUser?.profile?.title?.trim() || ''
  const ownBio = useMockSelf
    ? mockProfile.bio
    : liveUser?.profile?.bio?.trim() || ''

  const ownStreak = useMockSelf
    ? mockStats.streakDays
    : primaryStreak?.currentCount ?? liveToday?.streak.currentCount ?? 0
  const ownXp = useMockSelf ? mockStats.totalXp : liveGamification?.totalXp ?? 0
  const ownLevel = useMockSelf ? mockStats.level : liveGamification?.level ?? 1
  const ownNextXp = useMockSelf
    ? mockStats.nextLevelXp
    : gamificationQuery.data?.nextLevelXp ?? Math.max(100, ownLevel * 200)
  const ownCoins = useMockSelf ? mockStats.coinBalance : liveGamification?.coinBalance ?? 0
  const ownTasks = useMockSelf ? mockStats.completedTasks : liveToday?.summary.completedTasks ?? 0
  const ownQuests = useMockSelf
    ? mockStats.activeQuests
    : (Array.isArray(liveGoalsQuery.data) ? liveGoalsQuery.data : []).filter(
        (g) => g.status === 'COMPLETED'
      ).length

  const ownAvatarPreview = usePrivatePhoto(liveUser?.profile?.avatarUrl)
  const peerAvatar = usePrivatePhoto(livePeer.data?.profile?.avatarUrl)
  const ownAvatarSrc = isLiveAuthSelf
    ? ownAvatarPreview
    : mockProfile.customAvatarUrl ||
      PROFILE_AVATAR_PRESETS.find((p) => p.id === mockProfile.avatarPresetId)?.src ||
      null

  const liveInitialEditData: EditableProfileData = useMemo(
    () => ({
      ...mockProfile,
      customAvatarUrl: ownAvatarPreview,
      displayName: liveUser?.profile?.displayName?.trim() || liveUser?.username || authUser?.username || '',
      username: liveUser?.username || authUser?.username || '',
      title: liveUser?.profile?.title?.trim() || '',
      bio: liveUser?.profile?.bio?.trim() || '',
    }),
    [authUser?.username, liveUser, mockProfile, ownAvatarPreview]
  )

  const handleMockLogout = () => {
    deactivateMockSession()
    clearSession()
    setToastMessage('Đã đăng xuất phiên kiểm thử Mock.')
  }

  const handleSaveProfile = async (
    next: EditableProfileData,
    nextCloth: ClothColor,
    original: EditableProfileData,
  ) => {
    if (isLiveAuthSelf && authUser) {
      const generation = useAuthStore.getState().sessionGeneration
      const changes = {
        ...(next.displayName !== original.displayName && { displayName: next.displayName }),
        ...(next.title !== original.title && { title: next.title }),
        ...(next.bio !== original.bio && { bio: next.bio }),
      }
      const hasProfileChanges = Object.keys(changes).length > 0
      if (hasProfileChanges) await usersApi.updateMe(changes)
      if (generation !== useAuthStore.getState().sessionGeneration) return
      const avatarChanged = next.customAvatarUrl !== original.customAvatarUrl
      if (avatarChanged) {
        if (next.customAvatarUrl) {
          const image = avatarPreviewBlob(next.customAvatarUrl)
          if (generation !== useAuthStore.getState().sessionGeneration) return
          await mediaApi.setAvatar(image)
        } else {
          await mediaApi.removeAvatar()
        }
      }
      if (generation !== useAuthStore.getState().sessionGeneration) return
      if (hasProfileChanges || avatarChanged) {
        await queryClient.invalidateQueries({ queryKey: ['dashboard', 'userMe', authUser.id] })
        if (avatarChanged) {
          await queryClient.invalidateQueries({ queryKey: ['social', authUser.id] })
          await queryClient.invalidateQueries({ queryKey: ['friends'] })
        }
      }
      setEditDrawerOpen(false)
      if (hasProfileChanges || avatarChanged) setToastMessage('Đã lưu hồ sơ.')

      return
    }

    setClothColor(nextCloth)
    if (!isMockSession) {
      activateMockSession()
    }
    updateProfile(next)
    setSession({
      accessToken: isAuthenticated ? useAuthStore.getState().accessToken : 'mock-local-session-token',
      refreshToken: useAuthStore.getState().refreshToken,
      user: {
        id: authUser?.id || MOCK_LOGIN_CREDENTIALS.userId,
        email: authUser?.email || MOCK_LOGIN_CREDENTIALS.email,
        username: next.username,
        status: authUser?.status || 'ACTIVE',
      },
    })
    setEditDrawerOpen(false)
    setToastMessage('Đã lưu thay đổi hồ sơ thành công!')
  }

  const handleQuickAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const generation = useAuthStore.getState().sessionGeneration
    try {
      const processedUrl = await processCustomAvatarFile(file, 0.5, isLiveAuthSelf)
      if (generation !== useAuthStore.getState().sessionGeneration) return
      if (isLiveAuthSelf && authUser) {
        const image = avatarPreviewBlob(processedUrl)
        if (generation !== useAuthStore.getState().sessionGeneration) return
        await mediaApi.setAvatar(image)
        await queryClient.invalidateQueries({ queryKey: ['dashboard', 'userMe', authUser.id] })
        await queryClient.invalidateQueries({ queryKey: ['social', authUser.id] })
        if (generation === useAuthStore.getState().sessionGeneration) setToastMessage('Đã lưu ảnh đại diện.')
      } else {
        updateProfile({ customAvatarUrl: processedUrl })
        setToastMessage('Đã cập nhật ảnh đại diện cá nhân!')
      }
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Không thể cập nhật ảnh đại diện.')
    }
  }

  const handleShareProfile = async (targetHandle: string) => {
    const url = `${window.location.origin}/profile/${encodeURIComponent(targetHandle)}`
    try {
      await navigator.clipboard?.writeText(url)
      setToastMessage(`Đã sao chép liên kết hồ sơ @${targetHandle}!`)
    } catch {
      setToastMessage(`Liên kết hồ sơ: ${url}`)
    }
  }

  const allAccessibleAlbumsCount = useMemo(() => {
    if (isOwnRoute) return albums.filter((a) => !a.revokedForViewer).length
    if (otherProfileProjection?.relation === 'FRIEND') {
      return albums.filter(
        (a) =>
          !a.revokedForViewer &&
          a.visibility !== 'PRIVATE' &&
          (a.ownerId === otherProfileProjection.userId || a.visibility === 'GROUP'),
      ).length
    }
    return 0
  }, [albums, isOwnRoute, otherProfileProjection])

  const photoCountByAlbum = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of photos) {
      if (p.isDeletedSource) continue
      for (const albumId of p.albumIds) {
        map.set(albumId, (map.get(albumId) ?? 0) + 1)
      }
    }
    return map
  }, [photos])

  const visibleAlbums = useMemo(() => {
    const base = isOwnRoute
      ? albums.filter((a) => !a.revokedForViewer)
      : otherProfileProjection?.relation === 'FRIEND'
        ? albums.filter(
            (a) =>
              !a.revokedForViewer &&
              a.visibility !== 'PRIVATE' &&
              (a.ownerId === otherProfileProjection.userId || a.visibility === 'GROUP'),
          )
        : []

    return base.filter((a) => {
      if (albumFilter === 'mine') return a.ownerId === (isOwnRoute ? 'self' : otherProfileProjection?.userId)
      if (albumFilter === 'group') return a.visibility === 'GROUP'
      if (albumFilter === 'quest') return Boolean(a.questTitle)
      return true
    })
  }, [albums, albumFilter, isOwnRoute, otherProfileProjection])

  const togglePinOwnBadge = (badgeId: string) => {
    const current = mockProfile.pinnedAchievementIds
    const next = current.includes(badgeId)
      ? current.filter((id) => id !== badgeId)
      : current.length < 3
        ? [...current, badgeId]
        : current
    updateProfile({ ...mockProfile, pinnedAchievementIds: next })
    setToastMessage('Đã cập nhật danh sách huy hiệu ghim (tối đa 3).')
  }

  if (
    isLiveAuthSelf &&
    !isOwnRoute &&
    routeUserId &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(routeUserId)
  ) {
    return <LiveFriendProfileView friendId={routeUserId} />
  }

  if (isLiveAuthSelf && !isOwnRoute) {
    const peer = livePeer.data
    return (
      <div className={jStyles.journalSurface + ' ' + styles.pageWrap} data-testid="live-public-profile">
        <section className={styles.neutralCard}>
          {livePeer.isFetching ? <p role="status">Đang tải hồ sơ…</p> : peer ? (
            <>
              <div className={styles.avatarCircle}>
                <AvatarFace src={peerAvatar} initials={getAvatarInitials(peer.profile?.displayName || peer.username)} />
              </div>
              <h1 className={styles.displayName}>{peer.profile?.displayName || peer.username}</h1>
              <p>@{peer.username}</p>
              {peer.profile?.title && <p>{peer.profile.title}</p>}
              <Link to={'/friends?q=' + encodeURIComponent(peer.username)} className={styles.btnPrimary}>
                Xem quan hệ bạn bè
              </Link>
            </>
          ) : (
            <>
              <h1 className={styles.displayName}>Không tìm thấy hồ sơ</h1>
              <Link to="/friends" className={styles.btnPrimary}>Về danh sách bạn bè</Link>
            </>
          )}
        </section>
      </div>
    )
  }

  // Neutral Not Found / Blocked Screen
  if (!isOwnRoute && otherProfileProjection?.isNeutralNotFound) {
    return (
      <div className={`${jStyles.journalSurface} ${styles.pageWrap}`} data-testid="profile-not-found">
        <section className={styles.neutralCard} aria-label="Không tìm thấy hồ sơ">
          <FoxStage mood="camp" compact caption="Hồ sơ này không khả dụng." />
          <h1 className={styles.displayName}>Không tìm thấy hồ sơ</h1>
          <p style={{ margin: 0, color: '#5A6B7A', fontSize: 13.5, maxWidth: 400 }}>
            Liên kết có thể không tồn tại, hồ sơ đang ở chế độ riêng tư hoặc bạn không có quyền xem
            trang này.
          </p>
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            <Link to="/profile" className={styles.btnPrimary}>
              Về hồ sơ của tôi
            </Link>
            <Link to="/" className={styles.btnSecondary}>
              Trang chủ
            </Link>
          </div>
        </section>
      </div>
    )
  }

  // Blocker Unblock Screen
  if (!isOwnRoute && otherProfileProjection?.isBlockerView) {
    return (
      <div className={`${jStyles.journalSurface} ${styles.pageWrap}`} data-testid="profile-blocked-view">
        <section className={styles.neutralCard} aria-label="Người dùng đã bị chặn">
          <span
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: '#fef3f2',
              color: '#b42318',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldOff size={24} aria-hidden="true" />
          </span>
          <h1 className={styles.displayName}>Bạn đã chặn {otherProfileProjection.displayName}</h1>
          <p style={{ margin: 0, color: '#5A6B7A', fontSize: 13.5, maxWidth: 420 }}>
            Họ không thể xem hồ sơ, Album hay gửi tin nhắn cho bạn. Bỏ chặn nếu bạn muốn khôi phục
            trạng thái người dùng thông thường.
          </p>
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            <button
              type="button"
              className={styles.btnPrimary}
              data-testid="profile-unblock-btn"
              onClick={() => {
                unblockFriendUser(otherProfileProjection.userId)
                setToastMessage(`Đã bỏ chặn ${otherProfileProjection.displayName}.`)
              }}
            >
              Bỏ chặn
            </button>
            <Link to="/profile" className={styles.btnSecondary}>
              Quay lại
            </Link>
          </div>
        </section>
      </div>
    )
  }

  if (isOwnRoute && isLiveAuthSelf && !liveUser) {
    if (userQuery.isLoading) {
      return (
        <div className={`${jStyles.journalSurface} ${styles.pageWrap}`} data-testid="profile-loading">
          <LoadingSkeleton height={160} />
        </div>
      )
    }
    if (userQuery.isError) {
      return (
        <div className={`${jStyles.journalSurface} ${styles.pageWrap}`} data-testid="profile-error">
          <ErrorBanner
            error={userQuery.error ?? new Error('Không thể tải thông tin hồ sơ từ máy chủ LifeQuest.')}
            onRetry={() => void userQuery.refetch()}
          />
        </div>
      )
    }
  }

  const relation: ViewerRelation = isOwnRoute ? 'SELF' : otherProfileProjection!.relation
  const displayName = isOwnRoute ? ownDisplayName : otherProfileProjection!.displayName
  const handle = isOwnRoute ? ownHandle : otherProfileProjection!.username
  const decorativeTitle = isOwnRoute ? ownTitle : otherProfileProjection!.decorativeTitle
  const bio = isOwnRoute ? ownBio : otherProfileProjection!.bio
  const level = isOwnRoute ? ownLevel : otherProfileProjection!.level
  const totalXp = isOwnRoute ? ownXp : otherProfileProjection!.totalXp ?? 0
  const nextLevelXp = isOwnRoute ? ownNextXp : otherProfileProjection!.nextLevelXp ?? 100
  const xpPct = Math.min(100, Math.round((totalXp / Math.max(1, nextLevelXp)) * 100))
  const xpRemain = Math.max(0, nextLevelXp - totalXp)
  const streakDays = isOwnRoute ? ownStreak : otherProfileProjection!.streakDays
  const streakHidden = !isOwnRoute && Boolean(otherProfileProjection!.streakHiddenByOwner)
  const completedQuests = isOwnRoute ? ownQuests : otherProfileProjection!.completedQuests ?? 0
  const completedTasks = isOwnRoute ? ownTasks : otherProfileProjection!.completedTasks ?? 0
  const bannerCloth: ClothColor = isOwnRoute ? clothColor : otherProfileProjection!.coverColor
  const foxMood = isOwnRoute ? 'explorer' : otherProfileProjection!.foxMood
  const badgesList = isOwnRoute ? BASE_PROFILE_BADGES : otherProfileProjection!.badges
  const momentsList = isOwnRoute ? OWN_SAMPLE_MOMENTS : otherProfileProjection!.moments
  const canShowTabs = relation === 'SELF' || relation === 'FRIEND'

  return (
    <div
      className={`${jStyles.journalSurface} ${styles.pageWrap}`}
      data-testid="profile-page"
      data-viewer-relation={relation}
    >
      {/* Mock Session Bar (only when explicitly logged in with Mock account) */}
      {isOwnRoute && isMockSession && (
        <div className={styles.sessionStrip} data-testid="profile-mock-session-bar">
          <div className={styles.sessionLeft}>
            <span className={jStyles.previewChip}>TÀI KHOẢN MOCK</span>
            <span style={{ color: '#5A6B7A' }}>
              {MOCK_LOGIN_CREDENTIALS.email}
              {lastSavedAt ? ` · Đã lưu lúc ${lastSavedAt}` : ''}
            </span>
          </div>
          <div className={styles.sessionActions}>
            <button
              type="button"
              className={styles.btnPrimary}
              style={{ minHeight: 34, padding: '6px 12px', fontSize: 12 }}
              onClick={() => setEditDrawerOpen(true)}
              data-testid="profile-edit-btn"
            >
              <Pencil size={13} aria-hidden="true" /> Chỉnh sửa hồ sơ
            </button>
            <button
              type="button"
              className={styles.btnSecondary}
              style={{ minHeight: 34, padding: '6px 12px', fontSize: 12 }}
              onClick={handleMockLogout}
              data-testid="profile-logout-btn"
            >
              <LogOut size={13} aria-hidden="true" /> Đăng xuất
            </button>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className={styles.toastBanner} role="status" data-testid="profile-toast">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} color="#5EEAD4" aria-hidden="true" />
            {toastMessage}
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Đóng thông báo"
            style={{ background: 'transparent', border: 'none', color: '#FBF7EF', cursor: 'pointer' }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Top Navy Cloth Banner with Curved Dotted Route & Flags */}
      <ClothCover color={bannerCloth} bookmark={false} className={styles.journalBanner}>
        <div className={styles.bannerTopRow}>
          <span>NHẬT KÝ PHIÊU LƯU · {displayName.toUpperCase()} · 2026</span>
        </div>
        <svg className={styles.bannerRouteSvg} viewBox="0 0 960 40" preserveAspectRatio="none" aria-hidden="true">
          <path
            d="M 10 34 Q 240 6, 480 24 T 940 28"
            fill="none"
            stroke="rgba(251,247,239,0.5)"
            strokeWidth="2"
            strokeDasharray="4 7"
            strokeLinecap="round"
          />
          <line x1="220" y1="16" x2="220" y2="2" stroke="#FBF7EF" strokeWidth="1.8" />
          <polygon points="220,2 232,6 220,10" fill="#FBF7EF" opacity="0.85" />
          <line x1="530" y1="24" x2="530" y2="8" stroke="#FBF7EF" strokeWidth="1.8" />
          <polygon points="530,8 542,12 530,16" fill="#FBF7EF" opacity="0.85" />
          <line x1="820" y1="26" x2="820" y2="10" stroke="#F26B3A" strokeWidth="2" />
          <polygon points="820,10 834,15 820,20" fill="#F26B3A" />
        </svg>
      </ClothCover>

      {/* Main 2-Column Hero Overlapping Banner */}
      <div className={styles.heroGrid}>
        {/* LEFT COLUMN: Fox Companion Card */}
        <aside className={styles.foxSidebarCard} aria-label="Fox đồng hành">
          <div className={styles.foxCardHeader}>
            <span>Fox đồng hành</span>
          </div>

          <FoxStage
            mood={foxMood}
            compact
            live3D={relation === 'SELF'}
            badge={`★ Cấp ${level}`}
            caption={
              relation === 'SELF'
                ? ownFoxOutfitCaption
                : relation === 'FRIEND'
                  ? otherProfileProjection?.foxOutfitLabel
                  : 'Fox mặc định'
            }
          />

          {relation === 'SELF' && (
            <>
              <div className={styles.cosmeticGrid} aria-label="Ô trang phục Fox">
                {liveCosmeticSlots.map((item) => {
                  const Icon = item.icon
                  return (
                    <div
                      key={item.slot}
                      title={`${item.slot}: ${item.name}`}
                      className={`${styles.cosmeticItem} ${!item.equipped ? styles.cosmeticItemEmpty : ''}`.trim()}
                    >
                      <span
                        className={`${styles.cosmeticIcon} ${!item.equipped ? styles.cosmeticIconEmpty : ''}`.trim()}
                        aria-hidden="true"
                      >
                        <Icon size={12} />
                      </span>
                      <span className={styles.cosmeticText}>
                        <span className={styles.cosmeticSlot}>{item.slot}</span>
                        <span className={styles.cosmeticName}>{item.name}</span>
                      </span>
                    </div>
                  )
                })}
              </div>

              <Link to="/wardrobe" className={styles.btnSecondary} style={{ width: '100%' }}>
                <ShoppingBag size={14} aria-hidden="true" /> Mở Tủ đồ Fox
              </Link>
            </>
          )}
        </aside>

        {/* RIGHT COLUMN: Identity Card + Tabs + Tab Content */}
        <div className={styles.mainColumn}>
          {/* 1. Identity Card */}
          <section className={styles.identityCard} aria-label="Thông tin nhà thám hiểm">
            <div className={styles.identityTop}>
              <div className={styles.identityLeft}>
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <div
                    className={styles.avatarCircle}
                    aria-hidden={!isOwnRoute}
                    data-testid="profile-avatar"
                    style={
                      isOwnRoute && equippedProfileFrameGradient
                        ? {
                            padding: 3,
                            background: equippedProfileFrameGradient,
                          }
                        : undefined
                    }
                  >
                    <AvatarFace src={isOwnRoute ? ownAvatarSrc : null} initials={getAvatarInitials(displayName)} alt={ownDisplayName} />
                  </div>
                  {relation === 'SELF' && (
                    <>
                      <input
                        ref={quickAvatarInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={(e) => void handleQuickAvatarChange(e)}
                        style={{ display: 'none' }}
                        data-testid="profile-quick-avatar-input"
                      />
                      <button
                        type="button"
                        onClick={() => quickAvatarInputRef.current?.click()}
                        aria-label="Đổi ảnh đại diện bằng ảnh cá nhân"
                        title="Đổi ảnh đại diện từ máy"
                        data-testid="profile-quick-avatar-btn"
                        style={{
                          position: 'absolute',
                          right: -3,
                          bottom: -3,
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          border: '2px solid #FFFFFF',
                          background: '#16324A',
                          color: '#FFFFFF',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0,
                          boxShadow: '0 2px 6px rgba(22, 50, 74, 0.25)',
                        }}
                      >
                        <Camera size={11} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>

                <div className={styles.nameBlock}>
                  <h1 className={styles.displayName} data-testid="profile-display-name">
                    {displayName}
                  </h1>

                  <div className={styles.handleRow}>
                    <span data-testid="profile-handle">@{handle}</span>
                    {decorativeTitle && (
                      <span className={styles.titleChip} data-testid="profile-title-badge">
                        <Award size={12} aria-hidden="true" />
                        <span>{decorativeTitle}</span>
                        {relation === 'SELF' && <DecorativeLabel />}
                      </span>
                    )}
                  </div>

                  {bio && (
                    <p
                      style={{ margin: '2px 0 0', fontSize: 13, lineHeight: 1.48, color: '#274258' }}
                      data-testid="profile-bio"
                    >
                      {bio}
                    </p>
                  )}

                  <div className={styles.metaRow}>
                    <span className={styles.metaItem}>
                      <Calendar size={12} aria-hidden="true" />
                      {isOwnRoute ? mockStats.joinedLabel : otherProfileProjection?.joinedLabel ?? 'Thành viên LifeQuest'}
                    </span>
                    {isOwnRoute && (
                      <>
                        <Link
                          to="/friends"
                          className={styles.friendCountPill}
                          data-testid="profile-friends-link"
                        >
                          <Users size={13} aria-hidden="true" />
                          <span>{ownFriendCount} bạn bè</span>
                        </Link>
                        {incomingRequestsCount > 0 && (
                          <Link
                            to="/friends/requests"
                            className={styles.requestCountPill}
                            data-testid="profile-requests-link"
                          >
                            <UserPlus size={13} aria-hidden="true" />
                            <span>{incomingRequestsCount} lời mời mới</span>
                          </Link>
                        )}
                        <span className={styles.metaItem}>
                          <Shield size={12} aria-hidden="true" /> Hồ sơ: Chỉ bạn bè
                        </span>
                      </>
                    )}
                    {!isOwnRoute && otherProfileProjection?.mutualFriendsLabel && (
                      <span className={styles.metaItem}>
                        <Users size={12} aria-hidden="true" /> {otherProfileProjection.mutualFriendsLabel}
                      </span>
                    )}
                    {!isOwnRoute &&
                      otherProfileProjection &&
                      otherProfileProjection.sharedGroupNames.length > 0 && (
                        <span
                          className={styles.metaItem}
                          data-testid="profile-group-member-badge"
                          style={{
                            padding: '1px 8px',
                            borderRadius: 999,
                            background: '#E6F6F2',
                            color: '#0F6B5B',
                            fontWeight: 700,
                          }}
                        >
                          Cùng nhóm {otherProfileProjection.sharedGroupNames[0]}
                        </span>
                      )}
                  </div>
                </div>
              </div>

              {/* Action Buttons by Viewer Relation */}
              <div className={styles.primaryActions}>
                {relation === 'SELF' && (
                  <>
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      onClick={() => setEditDrawerOpen(true)}
                      data-testid="profile-hero-edit-btn"
                    >
                      <Pencil size={14} aria-hidden="true" /> Chỉnh sửa hồ sơ
                    </button>
                    <button
                      type="button"
                      className={styles.iconCircleBtn}
                      onClick={() => void handleShareProfile(handle)}
                      aria-label="Chia sẻ hồ sơ"
                    >
                      <Share2 size={15} aria-hidden="true" />
                    </button>
                  </>
                )}

                {relation === 'FRIEND' && otherProfileProjection && (
                  <>
                    <Link
                      to={`/messages?peer=${encodeURIComponent(otherProfileProjection.slug)}`}
                      className={styles.btnTeal}
                    >
                      <MessageCircle size={14} aria-hidden="true" /> Nhắn tin
                    </Link>
                    <Link
                      to="/work/habits"
                      className={styles.btnSecondary}
                      data-testid="profile-challenge-entry-btn"
                    >
                      <Swords size={14} aria-hidden="true" /> Thử thách
                    </Link>
                    <Link to="/album/shared/alb-books-2026" className={styles.btnSecondary}>
                      <BookOpen size={14} aria-hidden="true" /> Album
                    </Link>
                    <div ref={menuRef} style={{ position: 'relative' }}>
                      <button
                        type="button"
                        className={styles.iconCircleBtn}
                        aria-label="Tùy chọn khác"
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        onClick={() => setMenuOpen((v) => !v)}
                        data-testid="friend-more-btn"
                      >
                        <MoreHorizontal size={16} aria-hidden="true" />
                      </button>
                      {menuOpen && (
                        <div className={styles.overflowMenu} role="menu">
                          <button
                            type="button"
                            role="menuitem"
                            className={styles.overflowItem}
                            onClick={() => {
                              setMenuOpen(false)
                              void handleShareProfile(handle)
                            }}
                          >
                            <Share2 size={14} /> Chia sẻ liên kết
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className={styles.overflowItem}
                            onClick={() => {
                              setMenuOpen(false)
                              unfriendUser(otherProfileProjection.userId)
                              setToastMessage(`Đã hủy kết bạn với ${displayName}.`)
                            }}
                          >
                            <UserMinus size={14} /> Hủy kết bạn
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className={styles.overflowItem}
                            style={{ color: '#b42318' }}
                            onClick={() => {
                              setMenuOpen(false)
                              blockFriendUser(otherProfileProjection.userId)
                            }}
                          >
                            <ShieldOff size={14} /> Chặn người dùng
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {relation === 'NON_FRIEND' && otherProfileProjection && (
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    data-testid="profile-send-request-btn"
                    onClick={() => {
                      sendFriendRequest(otherProfileProjection.userId)
                      setToastMessage(`Đã gửi lời mời kết bạn tới ${displayName}.`)
                    }}
                  >
                    <UserPlus size={14} aria-hidden="true" /> Gửi lời mời kết bạn
                  </button>
                )}

                {relation === 'PENDING_IN' && otherProfileProjection && (
                  <>
                    <button
                      type="button"
                      className={styles.btnTeal}
                      data-testid="profile-accept-request-btn"
                      onClick={() => {
                        acceptFriendRequest(otherProfileProjection.userId)
                        setToastMessage(`Bạn và ${displayName} đã trở thành bạn bè!`)
                      }}
                    >
                      <Check size={14} aria-hidden="true" /> Chấp nhận
                    </button>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      data-testid="profile-decline-request-btn"
                      onClick={() => {
                        declineFriendRequest(otherProfileProjection.userId)
                        setToastMessage('Đã từ chối lời mời kết bạn.')
                      }}
                    >
                      Từ chối
                    </button>
                  </>
                )}

                {relation === 'PENDING_OUT' && otherProfileProjection && (
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    data-testid="profile-cancel-request-btn"
                    onClick={() => {
                      cancelFriendRequest(otherProfileProjection.userId)
                      setToastMessage('Đã hủy lời mời kết bạn.')
                    }}
                  >
                    <UserCheck size={14} aria-hidden="true" /> Hủy lời mời đã gửi
                  </button>
                )}
              </div>
            </div>

            {(relation === 'PENDING_IN' || relation === 'PENDING_OUT') &&
              otherProfileProjection?.pendingTimeLabel && (
                <div className={styles.pendingBanner} data-testid="profile-pending-banner">
                  <strong>{otherProfileProjection.pendingTimeLabel}</strong>
                  {otherProfileProjection.pendingMessage && (
                    <span>&ldquo;{otherProfileProjection.pendingMessage}&rdquo;</span>
                  )}
                </div>
              )}
          </section>

          {/* 2. Standalone Capsule Tabs (SELF & FRIEND only) */}
          {canShowTabs && (
            <div className={styles.tabsCapsule} role="tablist" aria-label="Các mục hồ sơ">
              {(
                [
                  { id: 'overview' as const, label: 'Tổng quan', count: null },
                  { id: 'badges' as const, label: 'Huy hiệu', count: null },
                  { id: 'album' as const, label: 'Album', count: null },
                  { id: 'moments' as const, label: 'Moments', count: null },
                  {
                    id: 'friends' as const,
                    label: 'Bạn bè',
                    count: isOwnRoute ? ownFriendCount : otherProfileProjection?.friendCount ?? null,
                  },
                  ...(isOwnRoute && isLiveAuthSelf
                    ? [{ id: 'saved' as const, label: 'Đã lưu', count: null }]
                    : []),
                ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  data-testid={`profile-tab-${tab.id}`}
                  className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabBtnActive : ''}`.trim()}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <span>{tab.label}</span>
                  {tab.count !== null && (
                    <span className={styles.tabBadgeCount}>{tab.count}</span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Non-Friend / Pending Restricted Body */}
          {!canShowTabs && (
            <>
              <section className={styles.sectionCard} aria-label="Huy hiệu ghim">
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>Huy hiệu ghim</h2>
                  <span style={{ fontSize: 12, color: '#5A6B7A' }}>Công khai · Tối đa 3</span>
                </div>
                <div className={styles.badgeGrid3x3}>
                  {badgesList.map((b) => (
                    <div key={b.id} className={`${styles.badgeTile} ${styles.badgeTilePinned}`}>
                      <span className={styles.badgeIconCircle} style={{ background: '#FFF1EB', color: '#F26B3A' }}>
                        <Flame size={16} aria-hidden="true" />
                      </span>
                      <strong style={{ fontSize: 12.5 }}>{b.title}</strong>
                      <span style={{ fontSize: 11, color: '#5A6B7A' }}>{b.tier}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className={styles.sectionCard} aria-label="Album và Moments giới hạn">
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>Album &amp; Moments</h2>
                </div>
                <div className={styles.lockPanel} data-testid="profile-restricted-lock">
                  <Lock size={20} aria-hidden="true" />
                  <strong>Chỉ bạn bè của {displayName} mới xem được</strong>
                  <span style={{ fontSize: 12.5 }}>
                    Kết bạn để cùng xem Album kỷ niệm và Moments chia sẻ cho bạn bè.
                  </span>
                </div>
              </section>
            </>
          )}

          {/* TAB 1: OVERVIEW (1:1 with Claude P-Own reference) */}
          {canShowTabs && activeTab === 'overview' && (
            <>
              {/* XP Level Strip */}
              <section className={styles.xpCard} aria-label="Tiến độ cấp độ và XP">
                <div className={styles.levelShield}>
                  <span className={styles.levelShieldLabel}>CẤP</span>
                  <span className={styles.levelShieldNum} data-testid="profile-stat-level">{level}</span>
                </div>
                <div className={styles.xpMiddle}>
                  <div className={styles.xpMetaRow}>
                    <strong style={{ color: '#16324A' }}>
                      <span data-testid="profile-stat-xp">{totalXp.toLocaleString('vi-VN')}</span> / {nextLevelXp.toLocaleString('vi-VN')} XP
                    </strong>
                    <span style={{ color: '#6B7885' }}>
                      còn {xpRemain.toLocaleString('vi-VN')} XP lên Cấp {level + 1}
                    </span>
                  </div>
                  <div className={styles.xpBarTrack} role="progressbar" aria-valuenow={xpPct} aria-valuemin={0} aria-valuemax={100}>
                    <div className={styles.xpBarFill} style={{ width: `${xpPct}%` }} />
                  </div>
                </div>
                {relation === 'SELF' && (
                  <span className={styles.coinPill}>
                    <Coins size={13} aria-hidden="true" /> <span data-testid="profile-stat-coins">{ownCoins}</span> Xu
                  </span>
                )}
              </section>

              {/* 4-Column Ticket Stats Row */}
              <div className={styles.ticketGrid}>
                {streakHidden ? (
                  <div
                    className={styles.ticketCard}
                    style={{ borderStyle: 'dashed', background: '#FBF7EF' }}
                    data-testid="ticket-stat-hidden"
                  >
                    <span className={styles.ticketTopLabel}>
                      <Lock size={11} aria-hidden="true" /> STREAK HIỆN TẠI
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#6B7885' }}>
                      Đã ẩn bởi chủ hồ sơ
                    </span>
                  </div>
                ) : (
                  <div className={styles.ticketCard}>
                    <span className={styles.ticketTopLabel}>
                      <Flame size={12} color="#F26B3A" aria-hidden="true" /> STREAK HIỆN TẠI
                    </span>
                    <span className={styles.ticketBigVal}>{streakDays ?? 0} ngày</span>
                  </div>
                )}

                <div className={styles.ticketCard}>
                  <span className={styles.ticketTopLabel}>
                    <Flag size={12} color="#F26B3A" aria-hidden="true" /> QUEST VỀ ĐÍCH
                  </span>
                  <span className={styles.ticketBigVal}>{completedQuests}</span>
                </div>

                <div className={styles.ticketCard}>
                  <span className={styles.ticketTopLabel}>
                    <CheckCircle2 size={12} color="#168C78" aria-hidden="true" /> TASK HOÀN THÀNH
                  </span>
                  <span className={styles.ticketBigVal}>{completedTasks}</span>
                </div>

                <div className={styles.ticketCard}>
                  <span className={styles.ticketTopLabel}>
                    <Trophy size={12} color="#D99B1E" aria-hidden="true" /> HUY HIỆU
                  </span>
                  <span className={styles.ticketBigVal}>
                    {badgesList.filter((b) => b.earned).length}/{badgesList.length}
                  </span>
                </div>
              </div>

              {/* Streak & Quest Milestones (Badges, Album, and Moments live in their dedicated tabs) */}
              <section className={styles.sectionCard} aria-label="Thành tích Streak và Quest">
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>Thành tích Streak &amp; Quest</h2>
                </div>
                <div className={styles.milestoneList}>
                  <div className={styles.milestoneRow}>
                    <div className={styles.milestoneCardHead}>
                      <span className={styles.badgeIconCircle} style={{ background: '#FFF1EB', color: '#F26B3A' }}>
                        <Flame size={15} aria-hidden="true" />
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#6B7885' }}>08/11</span>
                    </div>
                    <div>
                      <strong style={{ fontSize: 12.5, display: 'block', lineHeight: 1.3 }}>
                        Chuỗi dài nhất:{' '}
                        {isOwnRoute
                          ? liveToday?.streak.longestCount ?? mockStats.streakDays
                          : streakDays ?? 0}{' '}
                        ngày
                      </strong>
                      <span style={{ fontSize: 11, color: '#6B7885' }}>
                        {streakHidden ? 'Chuỗi hiện tại đang ẩn' : `Hiện tại ${streakDays ?? 0} ngày liên tiếp`}
                      </span>
                    </div>
                  </div>

                  <div className={styles.milestoneRow}>
                    <div className={styles.milestoneCardHead}>
                      <span className={styles.badgeIconCircle} style={{ background: '#FEF6E4', color: '#D99B1E' }}>
                        <Flag size={15} aria-hidden="true" />
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#6B7885' }}>02/11</span>
                    </div>
                    <div>
                      <strong style={{ fontSize: 12.5, display: 'block', lineHeight: 1.3 }}>
                        Về đích &ldquo;Chạy 10km đầu tiên&rdquo;
                      </strong>
                      <span style={{ fontSize: 11, color: '#6B7885' }}>5/5 chặng · +500 XP</span>
                    </div>
                  </div>

                  <div className={styles.milestoneRow}>
                    <div className={styles.milestoneCardHead}>
                      <span className={styles.badgeIconCircle} style={{ background: '#E6F6F2', color: '#168C78' }}>
                        <Compass size={15} aria-hidden="true" />
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#168C78' }}>Đang đi</span>
                    </div>
                    <div>
                      <strong style={{ fontSize: 12.5, display: 'block', lineHeight: 1.3 }}>
                        Quest &ldquo;Đạt IELTS 6.5&rdquo;
                      </strong>
                      <span style={{ fontSize: 11, color: '#6B7885' }}>Chặng 3/5 · Luyện nghe</span>
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* TAB 2: BADGES */}
          {canShowTabs && activeTab === 'badges' && isAuthenticated && relation === 'SELF' && (
            <div data-testid="profile-badges-panel">
              <LiveAchievementsPanel />
            </div>
          )}
          {canShowTabs && activeTab === 'badges' && !(isAuthenticated && relation === 'SELF') && (
            <div className={styles.badgesSplit} data-testid="profile-badges-panel">
              <section className={styles.sectionCard} aria-label="Huy hiệu đã đạt">
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    Huy hiệu đã đạt · {badgesList.filter((b) => b.earned).length}/{badgesList.length}
                  </h2>
                  {relation === 'SELF' && (
                    <span style={{ fontSize: 11.5, color: '#5A6B7A' }}>
                      Ghim tối đa 3 ({mockProfile.pinnedAchievementIds.length}/3)
                    </span>
                  )}
                </div>
                <div className={styles.badgeGrid4x3}>
                  {badgesList.map((b) => {
                    const isPinned = mockProfile.pinnedAchievementIds.includes(b.id)
                    const pct = Math.min(100, Math.round((b.current / b.target) * 100))
                    const visual = BADGE_VISUALS[b.id]
                    const Icon = visual?.icon ?? Trophy
                    const tone = visual ?? BADGE_TONE_STYLE[b.tone]
                    return (
                      <div
                        key={b.id}
                        title={b.description}
                        className={`${styles.badgeTile} ${isPinned ? styles.badgeTilePinned : ''} ${!b.earned ? styles.badgeTileLocked : ''}`.trim()}
                      >
                        {relation === 'SELF' && b.earned && (
                          <button
                            type="button"
                            onClick={() => togglePinOwnBadge(b.id)}
                            className={`${styles.badgePinBtn} ${isPinned ? styles.badgePinBtnActive : ''}`.trim()}
                            aria-label={isPinned ? `Bỏ ghim ${b.title}` : `Ghim ${b.title}`}
                            title={isPinned ? 'Đang ghim (nhấn để bỏ)' : 'Ghim huy hiệu'}
                          >
                            <Pin size={10} aria-hidden="true" />
                          </button>
                        )}
                        <span
                          className={styles.badgeIconCircle}
                          style={{
                            width: 28,
                            height: 28,
                            background: b.earned ? tone.bg : '#EFEFEF',
                            color: b.earned ? tone.color : '#8C99A6',
                          }}
                        >
                          <Icon size={14} aria-hidden="true" />
                        </span>
                        <strong
                          style={{
                            fontSize: 11,
                            lineHeight: 1.2,
                            color: '#16324A',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '100%',
                          }}
                        >
                          {b.title}
                        </strong>
                        <span style={{ fontSize: 10, color: '#5A6B7A' }}>
                          {b.earned ? b.tier : `${b.current}/${b.target}`}
                        </span>
                        {!b.earned && (
                          <div className={styles.progressTrack} aria-label={`${b.title} ${pct}%`}>
                            <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </section>

              <section className={styles.sectionCard} aria-label="Danh hiệu trang trí">
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>Danh hiệu trang trí</h2>
                  <DecorativeLabel />
                </div>
                <p style={{ margin: 0, fontSize: 11.5, color: '#5A6B7A', lineHeight: 1.35 }}>
                  Danh hiệu chỉ mang tính trang trí trên hồ sơ, không ảnh hưởng điểm thưởng.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {DECORATIVE_TITLES_MOCK.map((dt) => {
                    const isEquipped = dt.name === decorativeTitle
                    return (
                      <div
                        key={dt.id}
                        style={{
                          padding: '7px 10px',
                          borderRadius: 12,
                          background: isEquipped ? '#FFF9F2' : '#FAF8F4',
                          border: isEquipped
                            ? '1px solid rgba(242,107,58,0.28)'
                            : '1px solid rgba(22,50,74,0.09)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <strong style={{ fontSize: 12, color: '#16324A' }}>{dt.name}</strong>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: isEquipped ? '#B84317' : '#5A6B7A',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {isEquipped ? 'Đang dùng' : dt.owned ? 'Đã sở hữu' : `${dt.costCoins} Xu`}
                        </span>
                      </div>
                    )
                  })}
                </div>
                <Link
                  to="/wardrobe"
                  className={styles.btnSecondary}
                  style={{ width: '100%', minHeight: 32, fontSize: 12 }}
                >
                  <ShoppingBag size={13} aria-hidden="true" /> Mở Tủ đồ Fox
                </Link>
              </section>
            </div>
          )}

          {/* TAB 3: ALBUM (Restored ClothCover bookshelf backed by real PostgreSQL albumsApi when authenticated) */}
          {canShowTabs && activeTab === 'album' && isAuthenticated && relation === 'SELF' && (
            <section className={styles.sectionCard} data-testid="profile-album-panel">
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Các cuốn sổ</h2>
                <Link
                  to="/album"
                  style={{ fontSize: 12, fontWeight: 700, color: '#B84317', textDecoration: 'none' }}
                >
                  Mở Album đầy đủ →
                </Link>
              </div>

              <div className={styles.albumControlsRow}>
                <div className={styles.albumFilterCapsule} role="group" aria-label="Lọc album">
                  {(
                    [
                      { id: 'all', label: `Tất cả · ${(liveOwnerAlbumsQuery.data?.items ?? []).length}` },
                      { id: 'mine', label: 'Chỉ mình tôi' },
                      { id: 'group', label: 'Bạn bè' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAlbumFilter(f.id)}
                      className={`${styles.albumFilterBtn} ${albumFilter === f.id ? styles.albumFilterBtnActive : ''}`.trim()}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <Link
                  to="/album?action=create"
                  className={styles.btnPrimary}
                  style={{ minHeight: 30, padding: '5px 12px', fontSize: 12, borderRadius: 11 }}
                >
                  <Plus size={13} aria-hidden="true" /> Tạo album
                </Link>
              </div>

              {liveOwnerAlbumsQuery.isLoading ? (
                <div className={styles.lockPanel}>
                  <strong>Đang tải kệ Sổ kỷ niệm...</strong>
                </div>
              ) : (
                (() => {
                  const rawLiveAlbums = liveOwnerAlbumsQuery.data?.items ?? []
                  const filteredLive = rawLiveAlbums.filter((a) => {
                    if (albumFilter === 'mine') return a.visibility === 'PRIVATE'
                    if (albumFilter === 'group') return a.visibility === 'FRIENDS'
                    return true
                  })
                  const coverPalette: ClothColor[] = ['navy', 'teal', 'plum', 'sand', 'rust']
                  if (filteredLive.length === 0) {
                    return (
                      <div className={styles.lockPanel}>
                        <BookOpen size={20} aria-hidden="true" />
                        <strong>Chưa có cuốn sổ nào</strong>
                        <Link to="/album?action=create" className={styles.btnPrimary}>
                          <Plus size={13} aria-hidden="true" /> Tạo album đầu tiên
                        </Link>
                      </div>
                    )
                  }
                  return (
                    <div className={styles.albumShelfGrid}>
                      {filteredLive.map((alb, idx) => (
                        <Link
                          key={alb.id}
                          to={`/album/${alb.id}`}
                          className={styles.albumBookItem}
                        >
                          <ClothCover
                            color={coverPalette[idx % coverPalette.length]}
                            bookmark={false}
                            elasticBand={false}
                            className={styles.albumBookCover}
                          >
                            <div className={styles.albumCoverFrame}>
                              {alb.coverUrl ? (
                                <PrivateMediaImage
                                  url={alb.coverUrl}
                                  alt={alb.title}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                              ) : (
                                <JournalIllustration kind="sunrise-run" alt={alb.title} />
                              )}
                            </div>
                            <h3 className={styles.albumBookTitle}>{alb.title}</h3>
                          </ClothCover>

                          <div className={styles.albumBookMeta}>
                            <span className={styles.albumCountText}>{alb.itemCount} ảnh</span>
                            <PrivacyPill visibility={alb.visibility} />
                          </div>
                        </Link>
                      ))}
                    </div>
                  )
                })()
              )}

              <p className={styles.albumFooterNote}>
                Mở Album đầy đủ để quản lý Thư viện ảnh cá nhân, Ảnh minh chứng Task và Dòng thời gian kỷ niệm.
              </p>
            </section>
          )}
          {canShowTabs && activeTab === 'album' && !(isAuthenticated && relation === 'SELF') && (
            <section className={styles.sectionCard} data-testid="profile-album-panel">
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Các cuốn sổ</h2>
                <Link
                  to="/album"
                  style={{ fontSize: 12, fontWeight: 700, color: '#B84317', textDecoration: 'none' }}
                >
                  Mở Album đầy đủ →
                </Link>
              </div>

              <div className={styles.albumControlsRow}>
                <div className={styles.albumFilterCapsule} role="group" aria-label="Lọc album">
                  {(
                    [
                      { id: 'all', label: `Tất cả · ${allAccessibleAlbumsCount}` },
                      { id: 'mine', label: 'Của tôi' },
                      { id: 'group', label: 'Nhóm' },
                      { id: 'quest', label: 'Quest' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAlbumFilter(f.id)}
                      className={`${styles.albumFilterBtn} ${albumFilter === f.id ? styles.albumFilterBtnActive : ''}`.trim()}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {relation === 'SELF' && (
                  <Link
                    to="/album?action=create"
                    className={styles.btnPrimary}
                    style={{ minHeight: 30, padding: '5px 12px', fontSize: 12, borderRadius: 11 }}
                  >
                    <Plus size={13} aria-hidden="true" /> Tạo album
                  </Link>
                )}
              </div>

              {visibleAlbums.length === 0 ? (
                <div className={styles.lockPanel}>
                  <BookOpen size={20} aria-hidden="true" />
                  <strong>Chưa có album phù hợp bộ lọc này</strong>
                </div>
              ) : (
                <div className={styles.albumShelfGrid}>
                  {visibleAlbums.map((alb) => {
                    const count = photoCountByAlbum.get(alb.id) ?? 0
                    const countLabel = alb.isAutoEvidence
                      ? `${count} ảnh · tự gom`
                      : alb.members?.length
                        ? `${count} ảnh · ${alb.members.length} người`
                        : `${count} ảnh`
                    return (
                      <Link
                        key={alb.id}
                        to={alb.ownerId === 'self' ? `/album/${alb.id}` : `/album/shared/${alb.id}`}
                        className={styles.albumBookItem}
                      >
                        <ClothCover
                          color={alb.coverColor}
                          bookmark={false}
                          elasticBand={false}
                          className={styles.albumBookCover}
                        >
                          <div className={styles.albumCoverFrame}>
                            <JournalIllustration kind={alb.coverIllustration} alt={alb.title} />
                          </div>
                          <h3 className={styles.albumBookTitle}>{alb.title}</h3>
                        </ClothCover>

                        <div className={styles.albumBookMeta}>
                          <span className={styles.albumCountText}>{countLabel}</span>
                          <PrivacyPill visibility={alb.visibility} />
                        </div>

                        {(alb.questTitle || alb.isAutoEvidence) && (
                          <div className={styles.albumSubTagRow}>
                            {alb.questTitle && (
                              <span className={styles.albumQuestTag}>
                                <Flag size={9} aria-hidden="true" /> Liên kết Quest
                              </span>
                            )}
                            {alb.isAutoEvidence && (
                              <span className={styles.albumPrivateTag}>
                                <Lock size={9} aria-hidden="true" /> Luôn riêng tư
                              </span>
                            )}
                          </div>
                        )}
                      </Link>
                    )
                  })}
                </div>
              )}

              <p className={styles.albumFooterNote}>
                Khách xem hồ sơ chỉ thấy album hợp với quyền của họ: bạn bè thấy album &ldquo;Bạn bè&rdquo;, thành viên nhóm thấy album &ldquo;Nhóm&rdquo;.
              </p>
            </section>
          )}

          {/* TAB 4: MOMENTS (Live PostgreSQL Moments when authenticated; mock preview when unauthenticated) */}
          {canShowTabs && activeTab === 'moments' && isAuthenticated && relation === 'SELF' && (
            <div data-testid="profile-moments-panel">
              <LiveOwnerMomentsPanel />
            </div>
          )}
          {canShowTabs && activeTab === 'moments' && !(isAuthenticated && relation === 'SELF') && (
            <section className={styles.sectionCard} data-testid="profile-moments-panel">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Moments đã chia sẻ</h2>
                  <span style={{ fontSize: 12, color: '#5A6B7A' }}>
                    Chỉ hiển thị các khoảnh khắc chủ hồ sơ chủ động chia sẻ.
                  </span>
                </div>
                {relation === 'SELF' && (
                  <Link
                    to="/album?action=upload"
                    className={styles.btnPrimary}
                    style={{ minHeight: 34, padding: '6px 12px', fontSize: 12 }}
                  >
                    <Plus size={14} aria-hidden="true" /> Tạo Moment
                  </Link>
                )}
              </div>

              {momentsList.length === 0 ? (
                <div className={styles.lockPanel}>
                  <Sparkles size={20} aria-hidden="true" />
                  <strong>Chưa có Moment công khai nào</strong>
                </div>
              ) : (
                <div className={styles.momentsGrid}>
                  {momentsList.map((m) => {
                    const cheered = Boolean(cheeredMoments[m.id] ?? m.cheeredByMe)
                    const count =
                      m.cheerCount +
                      (cheered && !m.cheeredByMe ? 1 : !cheered && m.cheeredByMe ? -1 : 0)
                    return (
                      <article key={m.id} className={styles.momentCard}>
                        <MountedPhoto
                          illustrationKey={m.illustrationKey}
                          alt={`Khoảnh khắc: ${m.caption}`}
                          visibility={m.visibility}
                          corners={false}
                        />
                        <div className={styles.momentBody}>
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: '#168C78' }}>
                            {m.questTitle} · {m.dateLabel}
                          </span>
                          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45 }}>{m.caption}</p>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                            <span style={{ fontSize: 11, color: '#5A6B7A' }}>Dữ liệu minh họa</span>
                            <button
                              type="button"
                              className={styles.viewerPill}
                              aria-pressed={cheered}
                              onClick={() =>
                                setCheeredMoments((p) => ({ ...p, [m.id]: !cheered }))
                              }
                            >
                              <Heart
                                size={12}
                                fill={cheered ? '#F26B3A' : 'none'}
                                color={cheered ? '#F26B3A' : '#16324A'}
                                style={{ verticalAlign: '-2px', marginRight: 4 }}
                              />
                              Cổ vũ ({count})
                            </button>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 5: FRIENDS */}
          {canShowTabs && activeTab === 'friends' && (
            <section className={styles.sectionCard} data-testid="profile-friends-panel">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>
                    {isOwnRoute
                      ? `Bạn bè của bạn (${ownFriendCount})`
                      : `Bạn bè của ${displayName}${otherProfileProjection?.friendCount ? ` (${otherProfileProjection.friendCount})` : ''}`}
                  </h2>
                  <span style={{ fontSize: 12, color: '#5A6B7A' }}>
                    {isOwnRoute ? (
                      isLiveAuthSelf
                        ? 'Đồng bộ với Trung tâm Bạn bè.'
                        : 'Bản xem trước của Trung tâm Bạn bè.'
                    ) : (
                      otherProfileProjection?.mutualFriendsLabel ?? 'Hiển thị bạn chung & bạn đồng hành công khai.'
                    )}
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <Link
                    to="/friends"
                    className={styles.btnPrimary}
                    style={{ minHeight: 34, padding: '6px 12px', fontSize: 12 }}
                    data-testid="profile-friends-panel-hub-link"
                  >
                    <Users size={13} aria-hidden="true" />
                    <span>Quản lý &amp; Tìm bạn</span>
                  </Link>
                </div>
              </div>

              {isOwnRoute && isLiveAuthSelf ? (
                <LiveFriendsPanel />
              ) : ownFriendsList.length === 0 ? (
                <div className={styles.lockPanel}>
                  <Users size={20} aria-hidden="true" />
                  <strong>Chưa có bạn bè nào</strong>
                  <Link to="/friends/suggestions" className={styles.btnPrimary}>
                    Khám phá gợi ý kết bạn
                  </Link>
                </div>
              ) : (
                <div className={styles.profileFriendsGrid}>
                  {ownFriendsList
                    .filter((p) => isOwnRoute || p.slug !== otherProfileProjection?.slug)
                    .map((friend) => (
                      <div
                        key={friend.id}
                        className={styles.profileFriendCard}
                        data-testid={`profile-friend-card-${friend.slug}`}
                      >
                        <Link to={`/profile/${friend.slug}`} className={styles.profileFriendLeft}>
                          <span className={styles.profileFriendAvatar} aria-hidden="true">
                            {friend.initials}
                          </span>
                          <div className={styles.profileFriendInfo}>
                            <span className={styles.profileFriendName}>{friend.displayName}</span>
                            <span className={styles.profileFriendMeta}>
                              @{friend.username} · Cấp {friend.level}
                              {friend.sharedGroupNames[0] ? ` · ${friend.sharedGroupNames[0]}` : ''}
                            </span>
                          </div>
                        </Link>
                        <div className={styles.profileFriendActions}>
                          <Link
                            to={
                              friend.conversationId
                                ? `/messages?conv=${encodeURIComponent(friend.conversationId)}`
                                : `/messages?peer=${encodeURIComponent(friend.slug)}`
                            }
                            className={styles.btnTeal}
                            style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }}
                          >
                            <MessageCircle size={12} aria-hidden="true" />
                            <span>Nhắn tin</span>
                          </Link>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 6: SAVED POSTS (Owner-only private tab) */}
          {canShowTabs && activeTab === 'saved' && isOwnRoute && isLiveAuthSelf && (
            <section className={styles.sectionCard} data-testid="profile-saved-panel">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Bài viết đã lưu</h2>
                  <span style={{ fontSize: 12, color: '#5A6B7A' }}>
                    Chỉ mình bạn nhìn thấy danh sách này.
                  </span>
                </div>
              </div>
              <OwnerSavedPostsPanel />
            </section>
          )}
        </div>
      </div>

      {/* Right-Side Edit Profile Drawer */}
      <ProfileEditDrawer
        open={editDrawerOpen}
        initialData={isLiveAuthSelf ? liveInitialEditData : mockProfile}
        liveAvatarPointer={isLiveAuthSelf ? (liveUser?.profile?.avatarUrl ?? null) : null}
        achievementOptions={BASE_PROFILE_BADGES.map((a) => ({ id: a.id, title: a.title }))}
        isLiveBackend={isLiveAuthSelf}
        onSave={handleSaveProfile}
        onReset={() => {
          resetProfile()
          setToastMessage('Đã khôi phục hồ sơ Mock về mặc định.')
        }}
        onClose={() => setEditDrawerOpen(false)}
      />
    </div>
  )
}
