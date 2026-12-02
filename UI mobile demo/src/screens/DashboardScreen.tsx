import React, { useState } from 'react'
import { TabId } from '../types'
import { useStore } from '../store/questStore'
import { Fox3DStage, FoxTouchZone } from '../components/common/Fox3DStage'
import { MascotSceneBackdrop } from '../components/common/MascotSceneBackdrop'
import {
  Wifi,
  Battery,
  Flame,
  Coins,
  Check,
  X,
  Clock,
  Sparkles,
  ChevronDown,
  AlignLeft,
  Star,
  Mic,
  Send,
  MoreHorizontal
} from 'lucide-react'

interface DashboardScreenProps {
  onNavigateTab: (tab: TabId) => void
  onOpenTaskDetail: () => void
  onOpenFocus: () => void
  onOpenWardrobe: () => void
}

interface RoomTask {
  id: string
  title: string
  time: string
  category: string
  tag: string
  xp: number
  coins: number
  done: boolean
}

const INITIAL_ROOM_TASKS: RoomTask[] = [
  {
    id: 'rt-1',
    title: 'Ôn Chương 3 – Giải tích',
    time: '19:00',
    category: 'Học tập',
    tag: 'Cao',
    xp: 50,
    coins: 25,
    done: false
  },
  {
    id: 'rt-2',
    title: 'Chạy bộ 20 phút',
    time: '20:30',
    category: 'Sức khỏe',
    tag: 'Habit',
    xp: 35,
    coins: 15,
    done: false
  },
  {
    id: 'rt-3',
    title: 'Đọc 10 trang sách',
    time: 'Hoàn thành',
    category: 'Thói quen',
    tag: '+20 XP',
    xp: 20,
    coins: 10,
    done: true
  }
]

const ZONE_DIALOGUES: Record<FoxTouchZone, string[]> = {
  head: [
    'Hihi, xoa đầu êm quá đi~',
    'Ưm~ Vuốt tai mình nữa đi nha!',
    'Có bạn ở đây vui lắm luôn.'
  ],
  body: [
    'Chào bạn! Hôm nay của bạn thế nào?',
    'Còn 2 nhiệm vụ nữa là giữ được chuỗi 12 ngày rồi!',
    'Mình luôn sẵn sàng đồng hành cùng bạn nhé.'
  ],
  tail: [
    'Ấy, đừng chạm đuôi xù của mình nha!',
    'Nhột quá đi mất thôi!',
    'Đuôi mình nhạy cảm lắm đó nha.'
  ]
}

const QUICK_TYPES: { id: 'task' | 'habit' | 'quest'; label: string; dot: string; bg: string; color: string }[] = [
  { id: 'task', label: 'Task', dot: '#2563EB', bg: '#EEF4FF', color: '#1D4ED8' },
  { id: 'habit', label: 'Habit', dot: '#168C78', bg: '#E6F7F3', color: '#0F6B5B' },
  { id: 'quest', label: 'Quest', dot: '#F26B3A', bg: '#FFF0E6', color: '#C84B20' }
]

const QUICK_DATES = ['Hôm nay', 'Ngày mai', 'Tuần này'] as const

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigateTab,
  onOpenFocus,
  onOpenWardrobe
}) => {
  const { addPreviewActivity } = useStore()

  const [xp, setXp] = useState(340)
  const xpMax = 500
  const [coins, setCoins] = useState(1280)
  const [streak] = useState(12)
  const [level] = useState(7)

  const [speechText, setSpeechText] = useState('Chào bạn! Hôm nay mình cùng làm gì nào?')
  const [showBubble, setShowBubble] = useState(true)
  const [isNightMode, setIsNightMode] = useState(false)
  const [showTasksModal, setShowTasksModal] = useState(false)
  const [roomTasks, setRoomTasks] = useState<RoomTask[]>(INITIAL_ROOM_TASKS)

  // Quick Task Composer state (Hình 3: "Hôm nay bạn muốn làm gì?")
  const [quickTypeIdx, setQuickTypeIdx] = useState(0)
  const [isTypeMenuOpen, setIsTypeMenuOpen] = useState(false)
  const [quickInput, setQuickInput] = useState('')
  const [quickStarred, setQuickStarred] = useState(false)
  const [quickDate, setQuickDate] = useState<(typeof QUICK_DATES)[number]>('Hôm nay')

  const currentType = QUICK_TYPES[quickTypeIdx]
  const isNativeOrMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth <= 640 ||
      !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.())

  const handleFoxInteract = (zone: FoxTouchZone) => {
    const lines = ZONE_DIALOGUES[zone]
    const nextLine = lines[Math.floor(Math.random() * lines.length)]
    setSpeechText(nextLine)
    setShowBubble(true)
  }

  const handleSubmitQuickTask = () => {
    const clean = quickInput.trim()
    if (!clean) return

    addPreviewActivity(currentType.id, {
      title: clean,
      priority: quickStarred ? 'high' : 'medium',
      category: 'work',
      dueDate: quickDate,
      xpReward: quickStarred ? 50 : 30,
      coinReward: 15
    })

    if (currentType.id === 'task') {
      setRoomTasks((prev) => [
        {
          id: `rt-${Date.now()}`,
          title: clean,
          time: quickDate,
          category: currentType.label,
          tag: quickStarred ? 'Cao' : currentType.label,
          xp: quickStarred ? 50 : 30,
          coins: 15,
          done: false
        },
        ...prev
      ])
    }

    setQuickInput('')
    setQuickStarred(false)
    setSpeechText(`Đã thêm ${currentType.label} "${clean}" vào bản xem trước!`)
    setShowBubble(true)
  }

  const handleToggleRoomTask = (taskId: string) => {
    setRoomTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t
        const nextDone = !t.done
        if (nextDone) {
          setXp((v) => Math.min(xpMax, v + t.xp))
          setCoins((c) => c + t.coins)
        } else {
          setXp((v) => Math.max(0, v - t.xp))
          setCoins((c) => Math.max(0, c - t.coins))
        }
        return { ...t, done: nextDone }
      })
    )
  }

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: 'linear-gradient(180deg, var(--lq-surface-warm) 0%, var(--lq-bg) 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        userSelect: 'none'
      }}
    >
      {/* ================================================================ */}
      {/* 1. TOP STATUS BAR + WEB-STYLE SOFT STAT PILLS (LVL, STREAK, COIN) */}
      {/* ================================================================ */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          paddingTop: isNativeOrMobile ? 6 : 0
        }}
      >
        {/* Transparent iOS Status Bar (Desktop Simulator only; hidden on real Android phones) */}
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

            {/* Dynamic Island */}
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

            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5 }}>
              <span>5G</span>
              <Wifi size={13} strokeWidth={2.6} />
              <span>100%</span>
              <Battery size={15} strokeWidth={2.5} />
            </div>
          </div>
        )}

        {/* Clean Web-Style Floating White Stat Capsules (Fox Profile Pill · Streak · Coins) */}
        <div
          style={{
            padding: '8px 14px 4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6
          }}
        >
          {/* Cute Fox Avatar + Name + Star Level & XP Progress Pill (Matches Hình 2) */}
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
                  src="/assets/fox/fox-cp3-center-static.webp"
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
                      width: `${Math.min(100, Math.round((xp / xpMax) * 100))}%`,
                      height: '100%',
                      borderRadius: 99,
                      background: 'linear-gradient(90deg, #FFC83D 0%, #FFA61A 100%)'
                    }}
                  />
                </div>

                {/* Cute Yellow Star Lv Badge overlapping left of XP Bar */}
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

          {/* Right Group: Streak & Coins Capsules */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <button
              onClick={() => setShowTasksModal(true)}
              title="Chuỗi ngày liên tiếp (Bấm xem nhiệm vụ hôm nay)"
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
              onClick={onOpenWardrobe}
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
        </div>
      </div>

      {/* ================================================================ */}
      {/* TWO SEPARATE CARDS CONTAINER (KHUNG 1: FOX ROOM · KHUNG 2: INPUT)*/}
      {/* ================================================================ */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          padding: '6px 14px calc(96px + env(safe-area-inset-bottom, 0px))',
          display: 'flex',
          flexDirection: 'column',
          gap: 10
        }}
      >
        {/* KHUNG 1: SEPARATE ROUNDED OFFICIAL WEB STUDY-ROOM CARD */}
        <div
          style={{
            position: 'relative',
            flex: 1,
            minHeight: 0,
            borderRadius: 24,
            overflow: 'hidden',
            backgroundColor: '#FDF6EA',
            border: '1.5px solid #EAE0D2',
            boxShadow: '0 8px 22px rgba(22, 50, 74, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-end'
          }}
        >
          {/* Official LifeQuest Web Study-Room SVG Backdrop (Hình 2) */}
          <MascotSceneBackdrop isNightMode={isNightMode} />

          {/* Cozy Night Dim Overlay inside Frame 1 */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: isNightMode
                ? 'radial-gradient(circle at 50% 60%, rgba(255, 224, 168, 0.1) 0%, rgba(14, 28, 48, 0.54) 80%)'
                : 'transparent',
              transition: 'background 0.4s ease',
              pointerEvents: 'none',
              zIndex: 1
            }}
          />

          {/* Interactive Room Hotspots inside Frame 1 */}
          {/* Upper-Left Cork Pinboard -> Today's Tasks */}
          <button
            onClick={() => setShowTasksModal(true)}
            title="Bấm vào bảng ghim để xem Nhiệm vụ hôm nay"
            aria-label="Mở bảng Nhiệm vụ hôm nay"
            style={{
              position: 'absolute',
              top: '14%',
              left: '4%',
              width: '36%',
              height: '28%',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              zIndex: 8
            }}
          />

          {/* Upper-Right 4-Pane Window -> Toggle Day / Night */}
          <button
            onClick={() => {
              const next = !isNightMode
              setIsNightMode(next)
              setSpeechText(
                next
                  ? 'Chuyển sang đèn ngủ ấm áp rồi, nghỉ ngơi chút nhé.'
                  : 'Chào buổi sáng! Bắt đầu ngày mới thôi nào.'
              )
              setShowBubble(true)
            }}
            title="Bấm vào cửa sổ để đổi Ngày / Đêm"
            aria-label="Đổi chế độ Ngày / Đêm"
            style={{
              position: 'absolute',
              top: '10%',
              right: '0%',
              width: '38%',
              height: '40%',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              zIndex: 8
            }}
          />

          {/* Bottom-Left Books Stack -> Focus Timer */}
          <button
            onClick={onOpenFocus}
            title="Bấm vào chồng sách để mở đồng hồ Tập trung Focus"
            aria-label="Mở đồng hồ Tập trung"
            style={{
              position: 'absolute',
              bottom: '8%',
              left: '0%',
              width: '24%',
              height: '28%',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              zIndex: 8
            }}
          />

          {/* Web-Style Speech Bubble Floating at Top of Frame 1 */}
          {showBubble && (
            <div
              className="animate-fade-in"
              style={{
                position: 'absolute',
                top: 12,
                left: 14,
                right: 14,
                background: 'rgba(255, 255, 255, 0.96)',
                border: '1px solid rgba(22, 50, 74, 0.1)',
                borderRadius: 16,
                padding: '9px 12px',
                boxShadow: '0 6px 18px rgba(22, 50, 74, 0.08)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                zIndex: 9
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: '#168C78',
                  flexShrink: 0
                }}
              />
              <span
                style={{
                  flex: 1,
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#16324A',
                  lineHeight: 1.35
                }}
              >
                {speechText}
              </span>
              <button
                type="button"
                onClick={() => setShowBubble(false)}
                style={{
                  background: 'transparent',
                  color: '#8C9BA8',
                  display: 'flex',
                  alignItems: 'center',
                  padding: 2,
                  cursor: 'pointer',
                  flexShrink: 0
                }}
                aria-label="Ẩn lời thoại"
              >
                <X size={13} />
              </button>
              <span
                style={{
                  position: 'absolute',
                  bottom: -5,
                  left: '50%',
                  transform: 'translateX(-50%) rotate(45deg)',
                  width: 10,
                  height: 10,
                  background: '#FFFFFF',
                  borderRight: '1px solid rgba(22, 50, 74, 0.1)',
                  borderBottom: '1px solid rgba(22, 50, 74, 0.1)'
                }}
              />
            </div>
          )}

          {/* Real 3D WebGL Fox Standing on the Desk inside Frame 1 */}
          <div
            style={{
              position: 'relative',
              zIndex: 6,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              pointerEvents: 'none',
              marginBottom: 4
            }}
          >
            <Fox3DStage
              width={215}
              height={210}
              isNightMode={isNightMode}
              onInteract={handleFoxInteract}
            />
          </div>
        </div>

        {/* KHUNG 2: SEPARATE QUICK TASK COMPOSER CARD ("Hôm nay bạn muốn làm gì?") */}
        <div
          style={{
            position: 'relative',
            zIndex: 10,
            background: '#FFFFFF',
            borderRadius: 20,
            padding: '10px 12px 10px',
            border: '1px solid rgba(22, 50, 74, 0.08)',
            boxShadow: '0 6px 18px rgba(22, 50, 74, 0.07)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            flexShrink: 0
          }}
        >
          {/* Card Heading */}
          <div
            style={{
              textAlign: 'center',
              fontSize: 14,
              fontWeight: 800,
              color: '#16324A'
            }}
          >
            Hôm nay bạn muốn làm gì?
          </div>

          {/* Input Pill + Orange Send Circle */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Upward Popover Menu: Task / Habit / Quest (Matches Hình 1) */}
            {isTypeMenuOpen && (
              <>
                <div
                  onClick={() => setIsTypeMenuOpen(false)}
                  style={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: 25
                  }}
                />
                <div
                  className="animate-fade-in"
                  style={{
                    position: 'absolute',
                    bottom: 'calc(100% + 8px)',
                    left: 0,
                    width: 170,
                    background: '#FFFFFF',
                    borderRadius: 18,
                    padding: 6,
                    border: '1px solid rgba(22, 50, 74, 0.08)',
                    boxShadow: '0 12px 30px rgba(22, 50, 74, 0.14)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    zIndex: 30
                  }}
                >
                  {QUICK_TYPES.map((t, idx) => {
                    const selected = idx === quickTypeIdx
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setQuickTypeIdx(idx)
                          setIsTypeMenuOpen(false)
                        }}
                        style={{
                          width: '100%',
                          height: 40,
                          padding: '0 12px',
                          borderRadius: 12,
                          background: selected ? '#F6F3EC' : 'transparent',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span
                            style={{
                              width: 8.5,
                              height: 8.5,
                              borderRadius: '50%',
                              background: t.dot,
                              flexShrink: 0
                            }}
                          />
                          <b style={{ fontSize: 13.5, fontWeight: 800, color: '#16324A' }}>
                            {t.label}
                          </b>
                        </div>
                        {selected && <Check size={15} strokeWidth={2.6} color="#168C78" />}
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            <div
              style={{
                flex: 1,
                height: 40,
                borderRadius: 999,
                background: '#FFFFFF',
                border: '1.5px solid #EAE2D6',
                padding: '0 6px 0 6px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                minWidth: 0
              }}
            >
              {/* Type Selector Pill (• Task v) -> Opens Popover Menu */}
              <button
                type="button"
                onClick={() => setIsTypeMenuOpen((v) => !v)}
                style={{
                  height: 30,
                  padding: '0 8px',
                  borderRadius: 999,
                  background: currentType.bg,
                  color: currentType.color,
                  fontSize: 11.5,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                  flexShrink: 0
                }}
                title="Chọn loại (Task / Habit / Quest)"
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: currentType.dot
                  }}
                />
                <span>{currentType.label}</span>
                <ChevronDown
                  size={12}
                  style={{
                    transform: isTypeMenuOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.15s ease'
                  }}
                />
              </button>

              {/* Input */}
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSubmitQuickTask()
                }}
                placeholder="Tôi muốn..."
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: 'none',
                  background: 'transparent',
                  outline: 'none',
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: '#16324A'
                }}
              />

              {/* Action Micro-Icons: Note · Star · Mic */}
              <button
                type="button"
                onClick={() => setShowTasksModal(true)}
                style={{
                  background: 'transparent',
                  color: '#7A8C9C',
                  display: 'flex',
                  alignItems: 'center',
                  padding: 3,
                  cursor: 'pointer'
                }}
                title="Xem danh sách nhiệm vụ"
              >
                <AlignLeft size={14} />
              </button>

              <button
                type="button"
                onClick={() => setQuickStarred((v) => !v)}
                style={{
                  background: 'transparent',
                  color: quickStarred ? '#F0AC20' : '#7A8C9C',
                  display: 'flex',
                  alignItems: 'center',
                  padding: 3,
                  cursor: 'pointer'
                }}
                title="Đánh dấu ưu tiên cao"
              >
                <Star size={14} fill={quickStarred ? '#F6C85F' : 'none'} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setQuickInput('Hoàn thành 25 phút tập trung')
                  setSpeechText('Fox đã ghi nhận giọng nói cho bạn rồi nè!')
                  setShowBubble(true)
                }}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: '#FFF0E6',
                  color: '#F26B3A',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
                title="Nhập nhanh bằng giọng nói"
              >
                <Mic size={14} />
              </button>
            </div>

            {/* Orange Circular Send Button */}
            <button
              type="button"
              onClick={handleSubmitQuickTask}
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: 'linear-gradient(145deg, #FF8E53 0%, #F26B3A 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(242, 107, 58, 0.35)',
                cursor: 'pointer',
                flexShrink: 0
              }}
              title="Thêm nhiệm vụ"
              aria-label="Thêm nhiệm vụ"
            >
              <Send size={16} />
            </button>
          </div>

          {/* Quick Date Chips Row: Hôm nay · Ngày mai · Tuần này · ... */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6
            }}
          >
            {QUICK_DATES.map((dateLabel) => {
              const active = quickDate === dateLabel
              return (
                <button
                  key={dateLabel}
                  type="button"
                  onClick={() => setQuickDate(dateLabel)}
                  style={{
                    height: 28,
                    padding: '0 10px',
                    borderRadius: 999,
                    background: active ? '#16324A' : '#FFFFFF',
                    color: active ? '#FFFFFF' : '#4D6274',
                    border: active ? '1px solid #16324A' : '1px solid #E8DFD2',
                    fontSize: 11.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <Clock size={12} />
                  <span>{dateLabel}</span>
                </button>
              )
            })}

            <button
              type="button"
              onClick={() => setShowTasksModal(true)}
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                background: '#FFFFFF',
                border: '1px solid #E8DFD2',
                color: '#4D6274',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0
              }}
              title="Xem thêm nhiệm vụ"
            >
              <MoreHorizontal size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 4. POPUP SHEET: NHIỆM VỤ HÔM NAY                                 */}
      {/* ================================================================ */}
      {showTasksModal && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 90,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={() => setShowTasksModal(false)}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(16, 36, 54, 0.52)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)'
            }}
          />

          <div
            className="animate-fade-in"
            style={{
              position: 'relative',
              zIndex: 2,
              width: '100%',
              maxWidth: 348,
              background: '#FAF8F4',
              borderRadius: 24,
              border: '1.5px solid #EAE2D6',
              boxShadow: '0 20px 46px rgba(16, 36, 54, 0.28)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div
              style={{
                padding: '14px 16px',
                background: '#FFFFFF',
                borderBottom: '1px solid #EFE8DD',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={16} color="#F26B3A" />
                  <b style={{ fontSize: 16, color: '#16324A' }}>Nhiệm vụ hôm nay</b>
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: '#6E8294', marginTop: 2 }}>
                  Tiến độ XP hiện tại: {xp}/{xpMax}
                </div>
              </div>
              <button
                onClick={() => setShowTasksModal(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: '#F4EFE8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#16324A',
                  cursor: 'pointer'
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '12px 14px 16px', display: 'flex', flexDirection: 'column', gap: 9 }}>
              {roomTasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => handleToggleRoomTask(task.id)}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: 16,
                    padding: '11px 12px',
                    border: task.done
                      ? '1.5px solid rgba(22, 140, 120, 0.4)'
                      : '1px solid var(--lq-border)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    cursor: 'pointer',
                    opacity: task.done ? 0.72 : 1
                  }}
                >
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: task.done ? '#168C78' : 'transparent',
                      border: task.done ? 'none' : '2px solid #D3C9BC',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#FFFFFF',
                      flexShrink: 0
                    }}
                  >
                    {task.done && <Check size={14} strokeWidth={3} />}
                  </div>
                  <div style={{ flex: 1 }}>
                    <b
                      style={{
                        fontSize: 13.5,
                        color: '#16324A',
                        textDecoration: task.done ? 'line-through' : 'none',
                        display: 'block'
                      }}
                    >
                      {task.title}
                    </b>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 600,
                        color: '#768796',
                        marginTop: 2
                      }}
                    >
                      <Clock size={11} />
                      <span>
                        {task.time} · {task.category}
                      </span>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: 99,
                      background: task.done ? 'var(--lq-success-soft)' : 'var(--lq-reward-soft)',
                      color: task.done ? 'var(--lq-success)' : 'var(--lq-reward-ink)'
                    }}
                  >
                    +{task.xp} XP
                  </span>
                </div>
              ))}

              <button
                onClick={() => {
                  setShowTasksModal(false)
                  onNavigateTab('work')
                }}
                style={{
                  marginTop: 4,
                  height: 40,
                  borderRadius: 12,
                  background: '#16324A',
                  color: '#FFFFFF',
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                Xem toàn bộ công việc →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default DashboardScreen
