import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, matchPath, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Calendar,
  CheckSquare,
  Coins,
  Home,
  LogIn,
  LogOut,
  MessageCircle,
  Plus,
  Search,
  Store
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DashboardSheets } from '@/features/dashboard/DashboardSheets'
import { ChibiFoxWidget } from '@/features/mascot/ChibiFoxWidget'
import { FoxEventOverlay } from '@/features/mascot/FoxEventOverlay'
import { MascotEventAdapter } from '@/features/mascot/MascotEventAdapter'
import { FloatingChatHost } from '@/features/messages/floating/FloatingChatHost'
import { IncomingMessageToast } from '@/features/messages/IncomingMessageToast'
import { messengerLive } from '@/features/messages/liveMessenger'
import { NotificationBellDropdown } from '@/features/notifications/NotificationBellDropdown'
import { useGamificationMeQuery, useQuestsQuery, useTodayQuery } from '@/hooks/useDashboardData'
import { useIsDesktop } from '@/hooks/useIsDesktop'
import { authApi } from '@/services/api/authApi'
import { useAuthStore } from '@/stores/authStore'
import { useFoxEventOverlayStore } from '@/stores/foxEventOverlayStore'
import { useMessengerStore } from '@/stores/messengerStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useUiStore } from '@/stores/uiStore'
import { DesktopHeader } from './DesktopHeader'
import { FoxCompanionRail } from './FoxCompanionRail'
import { PinnedTaskRail } from './PinnedTaskRail'
import { PlayerStatsRail } from './PlayerStatsRail'
import styles from './AppShell.module.css'

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Trang chủ',
  '/work': 'Công việc & Mục tiêu',
  '/calendar': 'Lịch hành trình',
  '/messages': 'Tin nhắn & Nhóm',
  '/wardrobe': 'Tủ đồ Fox V2',
  '/wardrobe/shop': 'Cửa hàng Trang phục',
  '/shop': 'Tiệm LifeQuest',
  '/shop/profile': 'Trang trí Hồ sơ',
  '/shop/wallet': 'Ví Xu LifeQuest',
  '/shop/topup': 'Nạp Xu vào Ví',
  '/profile': 'Trang cá nhân',
  '/friends': 'Bạn bè',
  '/friends/requests': 'Lời mời kết bạn',
  '/friends/suggestions': 'Gợi ý kết bạn',
  '/notifications': 'Thông báo',
  '/album': 'Sổ kỷ niệm & Album',
  '/settings': 'Cài đặt'
}

export function AppShell({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const pinnedRailCollapsed = useUiStore((s) => s.pinnedRailCollapsed)
  const openSheet = useUiStore((s) => s.openSheet)
  const searchQuery = useUiStore((s) => s.searchQuery)
  const messengerUnreadCount = useMessengerStore((s) =>
    s.conversations.reduce((acc, c) => acc + Math.max(0, c.unreadCount ?? 0), 0)
  )
  const showMobileMessengerBadge = Boolean(
    messengerLive && Boolean(useAuthStore.getState().accessToken.trim()) && !useMockProfileStore.getState().isMockSession && messengerUnreadCount > 0
  )
  const messengerBadgeLabel = messengerUnreadCount > 99 ? '99+' : String(messengerUnreadCount)
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const hasFoxOverlay = useFoxEventOverlayStore((s) => Boolean(s.activeEvent))
  const refreshToken = useAuthStore((s) => s.refreshToken)
  const clearSession = useAuthStore((s) => s.clearSession)

  const todayQuery = useTodayQuery()
  const gamificationQuery = useGamificationMeQuery()
  const questsQuery = useQuestsQuery(searchQuery)
  const quests = questsQuery.data?.data ?? []
  const authoritativeLevel =
    gamificationQuery.data?.level ??
    (todayQuery.data?.source === 'LIVE' ? todayQuery.data.data.gamification.level : undefined)

  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'LifeQuest'
  const isWardrobeRoute =
    location.pathname === '/wardrobe' || location.pathname.startsWith('/wardrobe/')
  const isMessagesRoute =
    location.pathname === '/messages' || location.pathname.startsWith('/messages/')
  /** FE-04C.2 & FE-05A.2 Fox-free workspace routes: Quest Detail (/work/quests/:questId) and Journey Calendar (/calendar). */
  const isQuestDetailRoute = Boolean(matchPath('/work/quests/:questId', location.pathname))
  /** FE-05A, FE-W01 & FE-06A Viewport-Fit Policy: Calendar, Wardrobe and Messenger fit inside one Desktop viewport without document scrolling. */
  const isCalendarRoute = location.pathname === '/calendar'
  const isProfileOrAlbumRoute =
    location.pathname === '/profile' ||
    location.pathname.startsWith('/profile/') ||
    location.pathname === '/friends' ||
    location.pathname.startsWith('/friends/') ||
    location.pathname === '/notifications' ||
    location.pathname === '/album' ||
    location.pathname.startsWith('/album/') ||
    location.pathname === '/shop' ||
    location.pathname.startsWith('/shop/')
  const isViewportFitRoute = isCalendarRoute || isWardrobeRoute || isMessagesRoute
  const isFoxHiddenRoute = isQuestDetailRoute || isCalendarRoute || isProfileOrAlbumRoute

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await authApi.logout(refreshToken)
      }
    } catch {
      // Always clear local in-memory session
    } finally {
      clearSession()
      useMockProfileStore.getState().deactivateMockSession()
      queryClient.clear()
      useMessengerStore.getState().clearPrivateSession()
      navigate('/login')
    }
  }

  return (
    <div className={styles.shell}>
      <div className={styles.mainWrap}>
        {/* Restored Claude Canvas Desktop Header (>= 1024px) */}
        <DesktopHeader onLogout={handleLogout} />

        {/* Existing Tablet/Mobile Header (< 1024px, unchanged) */}
        <header className={styles.header}>
          <div className={styles.headerInner}>
            <div className={styles.mobileBrand}>
              <div className={styles.brandMark} aria-hidden="true">
                LQ
              </div>
              <span className={styles.brandName}>LifeQuest</span>
            </div>

            <div className={styles.headerContext}>
              <span className={styles.headerTitle}>{currentTitle}</span>
              <span className={styles.headerSub}>FE-03 • Fox V2 Mascot &amp; Workflows</span>
            </div>

            <div className={styles.headerActions}>
              <Link
                to="/shop"
                aria-label="Mở Tiệm LifeQuest và Ví Xu"
                data-testid="mobile-header-coin-entry"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  minHeight: 44,
                  padding: '0 10px',
                  borderRadius: 999,
                  background: '#FFF6E0',
                  border: '1px solid #EDD294',
                  color: '#8A5A00',
                  fontSize: 12,
                  fontWeight: 800,
                  textDecoration: 'none',
                  flexShrink: 0,
                }}
              >
                <Coins size={14} aria-hidden="true" />
                <span>
                  {todayQuery.data?.source === 'LIVE'
                    ? todayQuery.data.data.gamification.coinBalance
                    : 'Tiệm'}
                </span>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => openSheet('search')}
                aria-label="Tìm kiếm nhiệm vụ"
              >
                <Search size={18} />
              </Button>
              <NotificationBellDropdown
                mobileDirectRoute
                testId="mobile-header-notifications-bell-btn"
              />
              {isAuthenticated ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                  title="Đăng xuất"
                  data-testid="mobile-header-logout-btn"
                >
                  <LogOut size={18} />
                </Button>
              ) : (
                <Link to="/login" aria-label="Đăng nhập" title="Đăng nhập">
                  <Button variant="primary" size="icon" aria-label="Đăng nhập">
                    <LogIn size={18} />
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </header>

        <MascotEventAdapter triggerGreetingOnMount authoritativeLevel={authoritativeLevel} />

        <main className={`${styles.content} ${isViewportFitRoute ? styles.contentCalendarFit : ''}`.trim()}>
          {isDesktop ? (
            <div
              className={styles.desktopThreeRegion}
              data-testid="shared-desktop-three-region"
              data-fox-hidden={isFoxHiddenRoute ? '1' : '0'}
            >
              <aside className={styles.leftRailStack} data-testid="shared-left-rail-stack" aria-label="Thanh tiện ích trái">
                <PinnedTaskRail />
                <div
                  className={`${styles.leftRailFooter} ${!pinnedRailCollapsed ? styles.leftRailFooterHorizontal : ''}`.trim()}
                  data-testid="left-rail-footer"
                >
                  <PlayerStatsRail horizontal={!pinnedRailCollapsed} />
                  <NavLink
                    to="/shop"
                    className={({ isActive }) =>
                      `${styles.shopRailBtn} ${isActive ? styles.shopRailBtnActive : ''}`.trim()
                    }
                    aria-label="Tiệm LifeQuest"
                    title="Tiệm LifeQuest"
                    data-testid="left-rail-shop-btn"
                  >
                    <span className={styles.shopRailIcon} aria-hidden="true">
                      <Store size={15} strokeWidth={2.2} />
                    </span>
                  </NavLink>
                </div>
              </aside>
              <div className={styles.centerRegion} data-testid="shared-center-region">
                {children}
              </div>
              {!isFoxHiddenRoute && !isWardrobeRoute && !isMessagesRoute && !hasFoxOverlay && (
                <FoxCompanionRail />
              )}
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      <DashboardSheets quests={quests} />
      {/* F-03 / MERGE-03: Hide decorative ChibiFoxWidget on Messenger at all viewports so it never obstructs composer/send CTA */}
      <ChibiFoxWidget visible={isCalendarRoute || isQuestDetailRoute} />
      <FloatingChatHost
        isFoxVisible={isDesktop && !isFoxHiddenRoute && !isWardrobeRoute && !isMessagesRoute}
      />

      {/* Tablet Floating Pill Navigation (700px - 1023px) — synced order with Mobile bottom nav */}
      <nav className={styles.tabletPillNav} aria-label="Điều hướng máy tính bảng">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `${styles.pillLink} ${isActive ? styles.pillLinkActive : ''}`.trim()
          }
        >
          <Home size={16} />
          <span>Trang chủ</span>
        </NavLink>
        <NavLink
          to="/messages"
          className={({ isActive }) =>
            `${styles.pillLink} ${isActive ? styles.pillLinkActive : ''}`.trim()
          }
          style={{ position: 'relative' }}
        >
          <MessageCircle size={16} />
          <span>Tin nhắn</span>
          {showMobileMessengerBadge && (
            <span
              data-testid="tablet-messenger-unread-badge"
              style={{
                marginLeft: 4,
                minWidth: 18,
                height: 18,
                padding: '0 5px',
                borderRadius: 999,
                background: '#d9534f',
                color: '#fff',
                fontSize: 10,
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {messengerBadgeLabel}
            </span>
          )}
        </NavLink>
        <button
          type="button"
          className={styles.pillFab}
          onClick={() => openSheet('quick-create')}
        >
          <Plus size={16} />
          <span>Tạo mới</span>
        </button>
        <NavLink
          to="/calendar"
          className={({ isActive }) =>
            `${styles.pillLink} ${isActive ? styles.pillLinkActive : ''}`.trim()
          }
        >
          <Calendar size={16} />
          <span>Lịch</span>
        </NavLink>
        <NavLink
          to="/work"
          className={({ isActive }) =>
            `${styles.pillLink} ${isActive ? styles.pillLinkActive : ''}`.trim()
          }
        >
          <CheckSquare size={16} />
          <span>Công việc</span>
        </NavLink>
      </nav>

      {/* Mobile 5-slot Bottom Navigation (< 700px) */}
      <nav className={styles.mobileBottomNav} aria-label="Điều hướng di động">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `${styles.bnavItem} ${isActive ? styles.bnavItemActive : ''}`.trim()
          }
        >
          <Home size={20} />
          <span>Trang chủ</span>
        </NavLink>
        <NavLink
          to="/messages"
          className={({ isActive }) =>
            `${styles.bnavItem} ${isActive ? styles.bnavItemActive : ''}`.trim()
          }
          style={{ position: 'relative' }}
        >
          <MessageCircle size={20} />
          <span>Tin nhắn</span>
          {showMobileMessengerBadge && (
            <span
              data-testid="mobile-messenger-unread-badge"
              style={{
                position: 'absolute',
                top: 4,
                right: '18%',
                minWidth: 16,
                height: 16,
                padding: '0 4px',
                borderRadius: 999,
                background: '#d9534f',
                color: '#fff',
                fontSize: 9,
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {messengerBadgeLabel}
            </span>
          )}
        </NavLink>
        <button
          type="button"
          className={styles.bnavFab}
          onClick={() => openSheet('quick-create')}
          aria-label="Tạo nhiệm vụ mới"
        >
          <Plus size={22} />
        </button>
        <NavLink
          to="/calendar"
          className={({ isActive }) =>
            `${styles.bnavItem} ${isActive ? styles.bnavItemActive : ''}`.trim()
          }
        >
          <Calendar size={20} />
          <span>Lịch</span>
        </NavLink>
        <NavLink
          to="/work"
          className={({ isActive }) =>
            `${styles.bnavItem} ${isActive ? styles.bnavItemActive : ''}`.trim()
          }
        >
          <CheckSquare size={20} />
          <span>Công việc</span>
        </NavLink>
      </nav>
      {/* Single App-Level Fast Fox Event Overlay (1.5-2s, zero extra WebGL context) */}
      <FoxEventOverlay />
      {/* Global Realtime Incoming Message Toast (B-UAT-06) */}
      <IncomingMessageToast />
    </div>
  )
}
