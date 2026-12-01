import React from 'react'
import { useStore } from '../../store/questStore'
import { Flame, Coins, Star, Wifi, Battery } from 'lucide-react'
import { TabId } from '../../types'

interface TopBarProps {
  currentTab: TabId
  onNavigateTab: (tab: TabId) => void
  onOpenFigma?: () => void
}

export const TopBar: React.FC<TopBarProps> = ({
  onNavigateTab
}) => {
  const { player } = useStore()
  const level = player.level || 7
  const xp = player.currentLevelXp || 340
  const xpMax = player.nextLevelXp || 500
  const streak = player.streak || 12
  const coins = player.coins || 1280
  const xpPercent = Math.min(100, Math.round((xp / xpMax) * 100))

  const isNativeOrMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth <= 640 || !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.())

  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 40,
        paddingTop: isNativeOrMobile ? 'env(safe-area-inset-top, 6px)' : 0,
        background: 'linear-gradient(180deg, #FCF8F2 0%, rgba(252, 248, 242, 0.96) 100%)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderBottom: '1px solid rgba(22, 50, 74, 0.06)'
      }}
    >
      {/* 1. iOS Mobile Status Bar (Only shown in Desktop Simulator preview, hidden on real Android phones) */}
      {!isNativeOrMobile && (
        <div
          style={{
            padding: '7px 16px 4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
            fontWeight: 800,
            color: '#16324A'
          }}
        >
          <span style={{ fontSize: 13 }}>9:41</span>

          {/* Dynamic Island pill */}
          <div
            style={{
              width: 82,
              height: 20,
              background: '#0D161F',
              borderRadius: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6
            }}
          >
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#F26B3A' }} />
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#10B981' }} />
          </div>

          {/* Signal, WiFi, Battery */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: '#16324A' }}>
            <span>5G</span>
            <Wifi size={13} strokeWidth={2.6} />
            <span>100%</span>
            <Battery size={15} strokeWidth={2.5} />
          </div>
        </div>
      )}

      {/* 2. Unified Fox Profile + Streak + Coins Header (Synced 100% with Dashboard) */}
      <header
        style={{
          padding: '8px 14px 8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6
        }}
      >
        {/* Left: Cute Fox Avatar + Name + Star Level & XP Progress Pill */}
        <button
          onClick={() => onNavigateTab('profile')}
          title={`Minh Anh · Cấp ${level} (${xp}/${xpMax} XP) · Bấm xem Hồ sơ`}
          style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            flexShrink: 0
          }}
        >
          {/* Tiny playful golden accent dashes top-left */}
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            style={{
              position: 'absolute',
              top: -4,
              left: -2,
              pointerEvents: 'none',
              zIndex: 4
            }}
          >
            <rect x="7" y="0.5" width="3.2" height="6.5" rx="1.6" transform="rotate(-14 7 0.5)" fill="#FFCC33" />
            <rect x="1" y="5.5" width="3.2" height="6" rx="1.6" transform="rotate(-52 1 5.5)" fill="#FFB82E" />
          </svg>

          {/* Circular Fox Avatar Medallion */}
          <div
            style={{
              position: 'relative',
              zIndex: 3,
              width: 46,
              height: 46,
              borderRadius: '50%',
              background: '#FFFFFF',
              padding: 3,
              boxShadow: '0 4px 12px rgba(22, 50, 74, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                background: 'linear-gradient(180deg, #FFF5EA 0%, #FFE6D1 100%)',
                border: '2px solid #F29C6B',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <img
                src="/assets/fox/fox-cp3-center.png"
                alt="Minh Anh"
                style={{
                  width: 40,
                  height: 40,
                  objectFit: 'contain',
                  transform: 'translateY(3px)'
                }}
              />
            </div>
          </div>

          {/* Connected Cream-White Name + Star Lv + XP Bar Pill */}
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              marginLeft: -16,
              padding: '5px 11px 6px 22px',
              borderRadius: '0 999px 999px 0',
              background: '#FFFFFF',
              border: '1.5px solid #EFE5D8',
              boxShadow: '0 4px 14px rgba(22, 50, 74, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 3,
              minWidth: 142
            }}
          >
            {/* Tiny playful accent dashes top-right */}
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              style={{
                position: 'absolute',
                top: -5,
                right: -2,
                pointerEvents: 'none'
              }}
            >
              <rect x="2" y="1" width="2.4" height="5.5" rx="1.2" transform="rotate(14 2 1)" fill="#D6B89C" />
              <rect x="6.5" y="4.5" width="2.4" height="5" rx="1.2" transform="rotate(48 6.5 4.5)" fill="#D6B89C" />
            </svg>

            {/* Username */}
            <b
              style={{
                fontSize: 12.5,
                fontWeight: 800,
                color: '#16324A',
                lineHeight: 1.05,
                letterSpacing: '-0.1px'
              }}
            >
              Minh Anh
            </b>

            {/* Star Lv Pill + Golden XP Bar */}
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                width: 112,
                height: 17
              }}
            >
              {/* Golden XP Progress Track */}
              <div
                style={{
                  position: 'absolute',
                  left: 34,
                  right: 0,
                  height: 10,
                  borderRadius: 99,
                  background: '#F4EAE0',
                  overflow: 'hidden'
                }}
              >
                <div
                  style={{
                    width: `${xpPercent}%`,
                    height: '100%',
                    borderRadius: 99,
                    background: 'linear-gradient(90deg, #FFC83D 0%, #FFA61A 100%)'
                  }}
                />
              </div>

              {/* Cute Yellow Star Lv Badge */}
              <span
                style={{
                  position: 'relative',
                  zIndex: 2,
                  height: 17,
                  padding: '0 6px 0 4px',
                  borderRadius: 99,
                  background: 'linear-gradient(180deg, #FFF4C2 0%, #FFE285 100%)',
                  border: '1px solid #F6CA53',
                  boxShadow: '0 1.5px 4px rgba(214, 150, 12, 0.25)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: 9.5,
                  fontWeight: 900,
                  color: '#3B2800'
                }}
              >
                <Star size={9.5} fill="#FFA61A" color="#D97E00" strokeWidth={2.2} />
                <span>Lv.{level}</span>
              </span>
            </div>
          </div>
        </button>

        {/* Right: Synced Streak & Coins Capsules */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <button
            onClick={() => onNavigateTab('work')}
            title="Chuỗi ngày liên tiếp"
            style={{
              height: 40,
              padding: '0 11px 0 6px',
              borderRadius: 16,
              background: '#FFFFFF',
              border: '1px solid rgba(22, 50, 74, 0.08)',
              boxShadow: '0 4px 14px rgba(22, 50, 74, 0.06)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer'
            }}
          >
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: 10,
                background: '#FFF0E6',
                color: '#F26B3A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Flame size={16} strokeWidth={2.3} />
            </span>
            <b style={{ fontSize: 14, fontWeight: 800, color: '#16324A' }}>
              {streak}
            </b>
          </button>

          <button
            onClick={() => onNavigateTab('wardrobe')}
            title="Xu Fox (Bấm mở Tủ đồ Fox)"
            style={{
              height: 40,
              padding: '0 11px 0 6px',
              borderRadius: 16,
              background: '#FFFFFF',
              border: '1px solid rgba(22, 50, 74, 0.08)',
              boxShadow: '0 4px 14px rgba(22, 50, 74, 0.06)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer'
            }}
          >
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: 10,
                background: '#FFF7DC',
                color: '#C98A00',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Coins size={16} strokeWidth={2.3} />
            </span>
            <b style={{ fontSize: 13.5, fontWeight: 800, color: '#16324A' }}>
              {coins.toLocaleString('vi-VN')}
            </b>
          </button>
        </div>
      </header>
    </div>
  )
}
