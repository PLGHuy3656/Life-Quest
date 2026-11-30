import React, { useState } from 'react'
import { TabId } from '../types'
import { useStore } from '../store/questStore'
import {
  Wifi,
  Battery,
  Flame,
  Plus,
  ShoppingBag,
  Smile,
  ClipboardCheck,
  Moon,
  Gamepad2,
  Check,
  X,
  Clock,
  Sparkles
} from 'lucide-react'
import confetti from 'canvas-confetti'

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

const FOX_QUOTES = [
  'Còn 2 nhiệm vụ nữa là giữ chuỗi 12 ngày rồi! 🔥',
  'Hihi, xoa đầu thích quá đi! Cùng chinh phục mục tiêu nhé 💖',
  'Chạm vào TV xanh để bật chế độ Tập trung 25 phút nha! ⏱️',
  'Nhấn vào khung tranh trên tường để đổi đồ mới cho mình nhé! 👕'
]

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigateTab,
  onOpenFocus,
  onOpenWardrobe
}) => {
  const { toggleFoxDrawer, petFox } = useStore()

  // Live room game stats
  const [xp, setXp] = useState(340)
  const xpMax = 500
  const [coins, setCoins] = useState(1280)
  const [streak] = useState(12)
  const [level] = useState(7)

  // Fox pet room states
  const [moodLevel, setMoodLevel] = useState(84)
  const [isNightMode, setIsNightMode] = useState(false)
  const [isCelebrating, setIsCelebrating] = useState(false)
  const [quoteIdx, setQuoteIdx] = useState(0)
  const [showBubble, setShowBubble] = useState(true)
  const [showTasksModal, setShowTasksModal] = useState(false)
  const [roomTasks, setRoomTasks] = useState<RoomTask[]>(INITIAL_ROOM_TASKS)

  const pendingCount = roomTasks.filter((t) => !t.done).length
  const completedCount = roomTasks.filter((t) => t.done).length
  const taskFillPercent = Math.round((completedCount / roomTasks.length) * 100)
  const xpPercent = Math.min(100, Math.round((xp / xpMax) * 100))

  const handlePetInRoom = () => {
    petFox()
    setIsCelebrating(true)
    setMoodLevel((m) => Math.min(100, m + 8))
    setQuoteIdx((i) => (i + 1) % FOX_QUOTES.length)
    setShowBubble(true)
    setTimeout(() => setIsCelebrating(false), 1200)
  }

  const handleToggleRoomTask = (taskId: string) => {
    setRoomTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t
        const nextDone = !t.done
        if (nextDone) {
          setXp((v) => Math.min(xpMax, v + t.xp))
          setCoins((c) => c + t.coins)
          setIsCelebrating(true)
          confetti({ particleCount: 35, spread: 55, origin: { y: 0.6 } })
          setTimeout(() => setIsCelebrating(false), 1100)
        } else {
          setXp((v) => Math.max(0, v - t.xp))
          setCoins((c) => Math.max(0, c - t.coins))
        }
        return { ...t, done: nextDone }
      })
    )
  }

  const foxSrc = isCelebrating
    ? '/assets/fox/fox-mood-celebrate-anim.webp'
    : isNightMode
    ? '/assets/fox/fox-cp1-anim.webp'
    : '/assets/fox/fox-hero-anim.webp'

  const foxFallback = isCelebrating
    ? '/assets/fox/fox-mood-celebrate.png'
    : isNightMode
    ? '/assets/fox/fox-cp1.png'
    : '/assets/fox/fox-hero.png'

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: '#98D4D8',
        backgroundImage: 'url(/assets/fox/fox-room-bg.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center center',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        userSelect: 'none'
      }}
    >
      {/* Cozy Night Lamp Dim Overlay when Night Mode is toggled */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: isNightMode
            ? 'radial-gradient(circle at 50% 62%, rgba(255, 206, 128, 0.14) 0%, rgba(14, 28, 48, 0.56) 75%)'
            : 'linear-gradient(180deg, rgba(16, 36, 54, 0.12) 0%, rgba(0, 0, 0, 0) 22%, rgba(0, 0, 0, 0) 78%, rgba(22, 50, 74, 0.18) 100%)',
          transition: 'background 0.4s ease',
          pointerEvents: 'none',
          zIndex: 1
        }}
      />

      {/* Interactive Room Hotspots (Wall Fox Portrait -> Wardrobe, Green TV -> Focus) */}
      <button
        onClick={onOpenWardrobe}
        title="Bấm vào khung tranh để mở Tủ đồ Fox"
        aria-label="Mở Tủ đồ Fox"
        style={{
          position: 'absolute',
          top: '27%',
          left: '36%',
          width: '28%',
          height: '17%',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          zIndex: 3
        }}
      />
      <button
        onClick={onOpenFocus}
        title="Bấm vào TV để mở đồng hồ Tập trung Focus"
        aria-label="Mở đồng hồ Tập trung"
        style={{
          position: 'absolute',
          top: '46%',
          right: '3%',
          width: '31%',
          height: '19%',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          zIndex: 3
        }}
      />

      {/* ================================================================ */}
      {/* 1. TOP TRANSPARENT iOS STATUS BAR + MY TALKING TOM GAME HUD      */}
      {/* ================================================================ */}
      <div style={{ position: 'relative', zIndex: 10 }}>
        {/* Transparent iOS Status Bar */}
        <div
          style={{
            padding: '7px 16px 4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
            fontWeight: 800,
            color: '#16324A',
            textShadow: '0 1px 2px rgba(255, 255, 255, 0.7)'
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

        {/* Talking-Tom Style Top Game HUD Row */}
        <div
          style={{
            padding: '4px 12px 0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8
          }}
        >
          {/* Top-Left: Circular Level Ring (Like Tom's Level Circle) */}
          <button
            onClick={() => onNavigateTab('profile')}
            title={`Cấp ${level} · ${xp}/${xpMax} XP (Bấm xem Hồ sơ)`}
            style={{
              position: 'relative',
              width: 58,
              height: 58,
              borderRadius: '50%',
              background: `conic-gradient(#A6E22E ${xpPercent * 3.6}deg, rgba(22, 50, 74, 0.72) 0deg)`,
              padding: 6,
              border: '2.5px solid #162B3E',
              boxShadow: '0 4px 10px rgba(16, 36, 54, 0.32)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                background: 'linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 100%)',
                border: '2px solid #162B3E',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                lineHeight: 1
              }}
            >
              <span
                style={{
                  fontSize: 21,
                  fontWeight: 900,
                  color: '#6B4EFF',
                  textShadow: '0 1px 0 rgba(0,0,0,0.12)'
                }}
              >
                {level}
              </span>
            </div>
          </button>

          {/* Top-Center/Right: Cartoon Outlined Streak & Coins Capsules */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            {/* Streak Capsule (with green + like Tom's Diamond Pill) */}
            <button
              onClick={() => setShowTasksModal(true)}
              title="Chuỗi ngày liên tiếp (Bấm xem nhiệm vụ)"
              style={{
                height: 34,
                padding: '0 10px 0 4px',
                borderRadius: 999,
                background: 'linear-gradient(180deg, #FFFFFF 0%, #F4F6F8 100%)',
                border: '2.5px solid #162B3E',
                boxShadow: '0 3px 0 rgba(22, 43, 62, 0.35)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                cursor: 'pointer'
              }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: 'linear-gradient(180deg, #B8F14B 0%, #7AC71E 100%)',
                  border: '2px solid #162B3E',
                  color: '#162B3E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Plus size={14} strokeWidth={3.5} />
              </span>
              <span style={{ fontSize: 15, fontWeight: 900, color: '#162B3E' }}>
                {streak}
              </span>
              <Flame size={16} fill="#F26B3A" color="#D9481E" />
            </button>

            {/* Coins Capsule (Like Tom's 250 Coin Pill) */}
            <button
              onClick={onOpenWardrobe}
              title="Xu Fox (Bấm mở Tủ đồ)"
              style={{
                height: 34,
                padding: '0 5px 0 11px',
                borderRadius: 999,
                background: 'linear-gradient(180deg, #FFFFFF 0%, #F4F6F8 100%)',
                border: '2.5px solid #162B3E',
                boxShadow: '0 3px 0 rgba(22, 43, 62, 0.35)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer'
              }}
            >
              <span style={{ fontSize: 14.5, fontWeight: 900, color: '#162B3E' }}>
                {coins.toLocaleString('vi-VN')}
              </span>
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: 'linear-gradient(145deg, #FFE278 0%, #F0AC20 100%)',
                  border: '2px solid #162B3E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="14.5" r="4.2" fill="#8A5A00" />
                  <circle cx="7" cy="9.2" r="2" fill="#8A5A00" />
                  <circle cx="12" cy="7.2" r="2.1" fill="#8A5A00" />
                  <circle cx="17" cy="9.2" r="2" fill="#8A5A00" />
                </svg>
              </span>
            </button>

            {/* Mini Fox Paw Companion Trigger */}
            <button
              onClick={toggleFoxDrawer}
              title="Bé Cáo Đồng Hành"
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                background: 'linear-gradient(145deg, #FF9457 0%, #F26B3A 100%)',
                border: '2.5px solid #162B3E',
                boxShadow: '0 3px 0 rgba(22, 43, 62, 0.38)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="14.6" r="4.5" fill="#FFF8EE" />
                <circle cx="6.7" cy="9.2" r="2.15" fill="#FFF8EE" />
                <circle cx="12" cy="6.9" r="2.25" fill="#FFF8EE" />
                <circle cx="17.3" cy="9.2" r="2.15" fill="#FFF8EE" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 2. CENTER STAGE: BIG ANIMATED FOX ON THE COZY ORANGE RUG         */}
      {/* ================================================================ */}
      <div
        style={{
          position: 'relative',
          zIndex: 6,
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingBottom: 14
        }}
      >
        {/* Cute Comic Speech Bubble above Fox */}
        {showBubble && (
          <div
            onClick={() => setShowBubble(false)}
            className="animate-fade-in"
            style={{
              position: 'relative',
              maxWidth: 256,
              background: 'rgba(255, 255, 255, 0.94)',
              border: '2px solid #162B3E',
              borderRadius: 18,
              padding: '8px 13px',
              marginBottom: 8,
              boxShadow: '0 4px 0 rgba(22, 43, 62, 0.2), 0 8px 20px rgba(0, 0, 0, 0.14)',
              fontSize: 12,
              fontWeight: 800,
              color: '#16324A',
              textAlign: 'center',
              lineHeight: 1.35,
              cursor: 'pointer'
            }}
          >
            {FOX_QUOTES[quoteIdx]}
            {/* Little speech bubble tail */}
            <span
              style={{
                position: 'absolute',
                bottom: -7,
                left: '50%',
                transform: 'translateX(-50%) rotate(45deg)',
                width: 11,
                height: 11,
                background: '#FFFFFF',
                borderRight: '2px solid #162B3E',
                borderBottom: '2px solid #162B3E'
              }}
            />
          </div>
        )}

        {/* Interactive Standing 3D Fox */}
        <div
          onClick={handlePetInRoom}
          title="Chạm vào Fox để xoa đầu & tương tác!"
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            cursor: 'pointer'
          }}
        >
          {/* Floating Hearts Burst when petted */}
          {isCelebrating && (
            <div
              className="animate-fade-in"
              style={{
                position: 'absolute',
                top: -18,
                fontSize: 26,
                pointerEvents: 'none',
                zIndex: 8
              }}
            >
              💖✨
            </div>
          )}

          <img
            src={foxSrc}
            alt="Bé Cáo LifeQuest"
            style={{
              width: 224,
              height: 224,
              objectFit: 'contain',
              filter: 'drop-shadow(0 14px 18px rgba(22, 43, 62, 0.3))',
              transform: isCelebrating ? 'scale(1.06) translateY(-6px)' : 'scale(1)',
              transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
              zIndex: 2
            }}
            onError={(e) => {
              ;(e.target as HTMLImageElement).src = foxFallback
            }}
          />

          {/* Soft Ground Contact Shadow on the Orange Rug */}
          <div
            style={{
              width: 130,
              height: 18,
              borderRadius: '50%',
              background: 'radial-gradient(ellipse, rgba(64, 24, 8, 0.34) 0%, rgba(64, 24, 8, 0) 72%)',
              marginTop: -14,
              pointerEvents: 'none',
              zIndex: 1
            }}
          />
        </div>
      </div>

      {/* ================================================================ */}
      {/* 3. TALKING-TOM STYLE CIRCULAR ACTION & CARE METERS (ABOVE DOCK)  */}
      {/* ================================================================ */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          padding: '0 16px 96px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8
        }}
      >
        {/* Floating Mini-Game / Focus Bubble with Stem (Exact Tom Style!) */}
        <div style={{ paddingLeft: 28, position: 'relative', height: 48 }}>
          <button
            onClick={onOpenFocus}
            title="Chế độ Tập trung Pomodoro"
            style={{
              position: 'relative',
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: '#FFFFFF',
              border: '2.5px solid #162B3E',
              boxShadow: '0 4px 0 rgba(22, 43, 62, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#7AC71E',
              cursor: 'pointer',
              zIndex: 2
            }}
          >
            <Gamepad2 size={24} strokeWidth={2.5} fill="#C6F662" color="#162B3E" />
          </button>
          {/* Pointer stem connecting down to the Mood circle */}
          <div
            style={{
              position: 'absolute',
              left: 60,
              top: 42,
              width: 3,
              height: 20,
              background: '#162B3E',
              transform: 'rotate(-24deg)',
              borderRadius: 2,
              pointerEvents: 'none',
              zIndex: 1
            }}
          />
        </div>

        {/* 4 Circular Liquid-Fill Room Gauges */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10
          }}
        >
          {/* 1. Shop / Wardrobe Circle (Red Badge 3) */}
          <button
            onClick={onOpenWardrobe}
            title="Tủ đồ & Cửa hàng Fox"
            style={{
              position: 'relative',
              width: 58,
              height: 58,
              borderRadius: '50%',
              background: '#FFFFFF',
              border: '3px solid #162B3E',
              boxShadow: '0 4px 0 rgba(22, 43, 62, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <ShoppingBag size={24} strokeWidth={2.4} color="#162B3E" />
            <span
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                minWidth: 22,
                height: 22,
                borderRadius: '50%',
                background: '#E53935',
                color: '#FFFFFF',
                fontSize: 11,
                fontWeight: 900,
                border: '2px solid #FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 5px rgba(0,0,0,0.3)'
              }}
            >
              3
            </span>
          </button>

          {/* 2. Mood / Happiness Meter (Lime Fill) */}
          <button
            onClick={handlePetInRoom}
            title={`Độ vui vẻ của Fox: ${moodLevel}% (Bấm xoa đầu)`}
            style={{
              position: 'relative',
              width: 58,
              height: 58,
              borderRadius: '50%',
              background: '#FFFFFF',
              border: '3px solid #162B3E',
              boxShadow: '0 4px 0 rgba(22, 43, 62, 0.4)',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            {/* Liquid Fill */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: `${moodLevel}%`,
                background: 'linear-gradient(180deg, #D4FA5E 0%, #9EE328 100%)',
                transition: 'height 0.35s ease'
              }}
            />
            <Smile size={26} strokeWidth={2.5} color="#162B3E" style={{ position: 'relative', zIndex: 2 }} />
          </button>

          {/* 3. Daily Quests Meter (Opens Today's Tasks Popup!) */}
          <button
            onClick={() => setShowTasksModal(true)}
            title="Nhiệm vụ hôm nay"
            style={{
              position: 'relative',
              width: 58,
              height: 58,
              borderRadius: '50%',
              background: '#FFFFFF',
              border: '3px solid #162B3E',
              boxShadow: '0 4px 0 rgba(22, 43, 62, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: `${Math.max(25, taskFillPercent)}%`,
                  background: 'linear-gradient(180deg, #FFD36E 0%, #FF9642 100%)',
                  transition: 'height 0.35s ease'
                }}
              />
            </div>
            <ClipboardCheck
              size={25}
              strokeWidth={2.4}
              color="#162B3E"
              style={{ position: 'relative', zIndex: 2 }}
            />
            {pendingCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -4,
                  right: -4,
                  minWidth: 22,
                  height: 22,
                  borderRadius: '50%',
                  background: '#F26B3A',
                  color: '#FFFFFF',
                  fontSize: 11,
                  fontWeight: 900,
                  border: '2px solid #FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                  zIndex: 3
                }}
              >
                {pendingCount}
              </span>
            )}
          </button>

          {/* 4. Night / Rest Lamp Mode Circle */}
          <button
            onClick={() => setIsNightMode((v) => !v)}
            title={isNightMode ? 'Bật đèn phòng ban ngày' : 'Chế độ nghỉ ngơi ban đêm'}
            style={{
              position: 'relative',
              width: 58,
              height: 58,
              borderRadius: '50%',
              background: '#FFFFFF',
              border: '3px solid #162B3E',
              boxShadow: '0 4px 0 rgba(22, 43, 62, 0.4)',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: isNightMode ? '95%' : '76%',
                background: isNightMode
                  ? 'linear-gradient(180deg, #7C8CF8 0%, #4F5BD5 100%)'
                  : 'linear-gradient(180deg, #C7F569 0%, #8FD62B 100%)',
                transition: 'all 0.35s ease'
              }}
            />
            <Moon
              size={24}
              strokeWidth={2.5}
              color={isNightMode ? '#FFF4C2' : '#162B3E'}
              fill={isNightMode ? '#FFF4C2' : '#162B3E'}
              style={{ position: 'relative', zIndex: 2 }}
            />
          </button>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 4. POPUP SHEET: NHIỆM VỤ HÔM NAY (WHEN TAPPING QUEST METER)      */}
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
              border: '2px solid #162B3E',
              boxShadow: '0 20px 46px rgba(16, 36, 54, 0.35)',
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
                  Hoàn thành để tăng XP ({xp}/{xpMax}) & thưởng Xu Fox!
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
