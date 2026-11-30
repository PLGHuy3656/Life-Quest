import React, { useState, useRef } from 'react'
import { TabId } from '../types'
import { useStore } from '../store/questStore'
import {
  Wifi,
  Battery,
  Flame,
  Plus,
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

type FoxReaction = 'idle' | 'happy' | 'cheer' | 'celebrate' | 'xp' | 'rest'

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

const REACTION_ASSETS: Record<FoxReaction, { src: string; fallback: string }> = {
  idle: {
    src: '/assets/fox/fox-cp3-center-anim.webp',
    fallback: '/assets/fox/fox-cp3-center.png'
  },
  happy: {
    src: '/assets/fox/fox-mood-happy-anim.webp',
    fallback: '/assets/fox/fox-mood-happy.png'
  },
  cheer: {
    src: '/assets/fox/fox-mood-cheer-anim.webp',
    fallback: '/assets/fox/fox-mood-cheer.png'
  },
  celebrate: {
    src: '/assets/fox/fox-mood-celebrate-anim.webp',
    fallback: '/assets/fox/fox-mood-celebrate.png'
  },
  xp: {
    src: '/assets/fox/fox-mood-xp-anim.webp',
    fallback: '/assets/fox/fox-mood-xp.png'
  },
  rest: {
    src: '/assets/fox/fox-cp1-anim.webp',
    fallback: '/assets/fox/fox-cp1.png'
  }
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigateTab,
  onOpenFocus,
  onOpenWardrobe
}) => {
  const { petFox } = useStore()

  // Live room game stats
  const [xp, setXp] = useState(340)
  const xpMax = 500
  const [coins, setCoins] = useState(1280)
  const [streak] = useState(12)
  const [level] = useState(7)

  // Fox interactive states
  const [reaction, setReaction] = useState<FoxReaction>('idle')
  const [motionClass, setMotionClass] = useState<'none' | 'squish' | 'wiggle' | 'jump'>('none')
  const [particles, setParticles] = useState<string | null>(null)
  const [rewardPop, setRewardPop] = useState<string | null>(null)
  const [speechText, setSpeechText] = useState('Chào bạn! Chạm vào đầu, bụng hoặc chân mình để chơi cùng nhé 🦊')
  const [showBubble, setShowBubble] = useState(true)
  const [isNightMode, setIsNightMode] = useState(false)
  const [showTasksModal, setShowTasksModal] = useState(false)
  const [roomTasks, setRoomTasks] = useState<RoomTask[]>(INITIAL_ROOM_TASKS)

  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const comboCountRef = useRef(0)
  const comboResetRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const xpPercent = Math.min(100, Math.round((xp / xpMax) * 100))

  const triggerReaction = (
    nextReaction: FoxReaction,
    motion: 'squish' | 'wiggle' | 'jump',
    emojiBurst: string,
    quote: string,
    rewardLabel?: string,
    duration = 1600
  ) => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current)

    setReaction(nextReaction)
    setMotionClass(motion)
    setParticles(emojiBurst)
    setSpeechText(quote)
    setShowBubble(true)
    if (rewardLabel) {
      setRewardPop(rewardLabel)
    }

    resetTimerRef.current = setTimeout(() => {
      setReaction(isNightMode ? 'rest' : 'idle')
      setMotionClass('none')
      setParticles(null)
      setRewardPop(null)
    }, duration)
  }

  // Multi-zone Touch Interaction on Fox (Head / Belly / Feet + Rapid Combo!)
  const handleTouchFox = (e: React.MouseEvent<HTMLDivElement>) => {
    petFox()

    // Track rapid-tap combo
    comboCountRef.current += 1
    if (comboResetRef.current) clearTimeout(comboResetRef.current)
    comboResetRef.current = setTimeout(() => {
      comboCountRef.current = 0
    }, 1800)

    // Combo 5+ taps -> Super XP Burst!
    if (comboCountRef.current >= 5) {
      comboCountRef.current = 0
      setXp((v) => Math.min(xpMax, v + 15))
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.62 } })
      triggerReaction(
        'xp',
        'jump',
        '✨🌟🦊⚡',
        'Woa! Combo x5 siêu thân mật — thưởng bạn +15 XP nè!! 🎉',
        '+15 XP',
        2000
      )
      return
    }

    const rect = e.currentTarget.getBoundingClientRect()
    const relY = (e.clientY - rect.top) / rect.height

    if (relY < 0.44) {
      // 1. Head / Ears -> Petting (Xoa đầu)
      setXp((v) => Math.min(xpMax, v + 5))
      const headQuotes = [
        'Hihi, xoa đầu êm quá đi~ Thích lắm luôn! 💖',
        'Ưm~ Vuốt tai mình nữa đi, mình ngoan lắm á! 🥰',
        'Cảm ơn bạn nha! Có bạn đồng hành vui ghê ✨'
      ]
      triggerReaction(
        'happy',
        'squish',
        '💖✨🥰',
        headQuotes[Math.floor(Math.random() * headQuotes.length)],
        '+5 XP'
      )
    } else if (relY < 0.76) {
      // 2. Belly / Scarf -> Tickle / Cheer (Cù lét bụng)
      setCoins((c) => c + 5)
      const bellyQuotes = [
        'Á á nhột quá!! Đừng cù bụng mình nữa mà 😆',
        'Hì hì! Khăn quàng lửa này là biểu tượng chuỗi 12 ngày đó 🔥',
        'Cố lên nào! Làm xong 2 việc nữa là nhận thưởng lớn nha 💪'
      ]
      triggerReaction(
        'cheer',
        'wiggle',
        '😆🔥⭐',
        bellyQuotes[Math.floor(Math.random() * bellyQuotes.length)],
        '+5 Xu'
      )
    } else {
      // 3. Feet / Tail -> Jump & Celebrate (Chạm chân / đuôi)
      confetti({ particleCount: 22, spread: 45, origin: { y: 0.68 } })
      const feetQuotes = [
        'Wohoo! Nhảy một cái lấy năng lượng chinh phục mục tiêu nào! 🚀',
        'Đừng giẫm đuôi xù của mình nha, mình nhảy cao lắm đó! 🦊',
        'Sẵn sàng bứt phá hôm nay chưa? Chạm vào TV để tập trung nhé! ⏱️'
      ]
      triggerReaction(
        'celebrate',
        'jump',
        '🎉🏆🦊',
        feetQuotes[Math.floor(Math.random() * feetQuotes.length)],
        'Hào hứng!'
      )
    }
  }

  const handleToggleRoomTask = (taskId: string) => {
    setRoomTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t
        const nextDone = !t.done
        if (nextDone) {
          setXp((v) => Math.min(xpMax, v + t.xp))
          setCoins((c) => c + t.coins)
          confetti({ particleCount: 35, spread: 55, origin: { y: 0.6 } })
          triggerReaction(
            'celebrate',
            'jump',
            '🎉✨💖',
            `Tuyệt vời! Bạn vừa hoàn thành "${t.title}" (+${t.xp} XP)!`,
            `+${t.xp} XP`,
            2000
          )
        } else {
          setXp((v) => Math.max(0, v - t.xp))
          setCoins((c) => Math.max(0, c - t.coins))
        }
        return { ...t, done: nextDone }
      })
    )
  }

  const activeAsset = REACTION_ASSETS[reaction]

  const getMotionTransform = () => {
    if (motionClass === 'squish') return 'scale(1.06, 0.94) translateY(4px)'
    if (motionClass === 'wiggle') return 'rotate(-5deg) scale(1.04)'
    if (motionClass === 'jump') return 'translateY(-16px) scale(1.07)'
    return 'scale(1)'
  }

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
      {/* Cozy Lighting / Night Mode Overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: isNightMode
            ? 'radial-gradient(circle at 50% 62%, rgba(255, 206, 128, 0.14) 0%, rgba(14, 28, 48, 0.56) 75%)'
            : 'linear-gradient(180deg, rgba(16, 36, 54, 0.1) 0%, rgba(0, 0, 0, 0) 20%, rgba(0, 0, 0, 0) 80%, rgba(22, 50, 74, 0.15) 100%)',
          transition: 'background 0.4s ease',
          pointerEvents: 'none',
          zIndex: 1
        }}
      />

      {/* Interactive Room Hotspots */}
      {/* Window -> Toggle Day / Cozy Night */}
      <button
        onClick={() => {
          const next = !isNightMode
          setIsNightMode(next)
          triggerReaction(
            next ? 'rest' : 'happy',
            'squish',
            next ? '🌙💤' : '☀️✨',
            next
              ? 'Chuyển sang đèn ngủ ấm áp rồi, nghỉ ngơi chút nhé 🌙'
              : 'Chào buổi sáng năng lượng! Bắt đầu ngày mới thôi ☀️'
          )
        }}
        title="Bấm vào cửa sổ để đổi Ngày / Đêm"
        aria-label="Đổi chế độ Ngày / Đêm"
        style={{
          position: 'absolute',
          top: '18%',
          left: 0,
          width: '24%',
          height: '32%',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          zIndex: 3
        }}
      />

      {/* Wall Fox Frame -> Wardrobe */}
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

      {/* Green Retro TV -> Focus Timer */}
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
      {/* 1. TOP TRANSPARENT iOS STATUS BAR + CLEAN GAME HUD               */}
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

        {/* Top Game HUD Row: Level Ring · Streak · Coins */}
        <div
          style={{
            padding: '4px 12px 0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8
          }}
        >
          {/* Top-Left: Circular Level Progress Ring */}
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

          {/* Top-Right: Streak & Coins Capsules */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            {/* Streak Capsule -> Opens Today's Tasks */}
            <button
              onClick={() => setShowTasksModal(true)}
              title="Chuỗi ngày liên tiếp (Bấm xem nhiệm vụ hôm nay)"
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

            {/* Coins Capsule -> Opens Wardrobe */}
            <button
              onClick={onOpenWardrobe}
              title="Xu Fox (Bấm mở Tủ đồ Fox)"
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
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 2. CENTER STAGE: FACE-TO-FACE ANIMATED FOX STANDING ON THE RUG   */}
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
          paddingBottom: 112
        }}
      >
        {/* Cute Comic Speech Bubble */}
        {showBubble && (
          <div
            onClick={() => setShowBubble(false)}
            className="animate-fade-in"
            style={{
              position: 'relative',
              maxWidth: 266,
              background: 'rgba(255, 255, 255, 0.95)',
              border: '2px solid #162B3E',
              borderRadius: 18,
              padding: '8px 14px',
              marginBottom: 10,
              boxShadow: '0 4px 0 rgba(22, 43, 62, 0.2), 0 8px 20px rgba(0, 0, 0, 0.14)',
              fontSize: 12,
              fontWeight: 800,
              color: '#16324A',
              textAlign: 'center',
              lineHeight: 1.38,
              cursor: 'pointer'
            }}
          >
            {speechText}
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

        {/* Interactive Face-to-Face 3D Fox Standing Directly on the Orange Rug */}
        <div
          onClick={handleTouchFox}
          title="Chạm đầu (xoa đầu), bụng (cù lét) hoặc chân (nhảy ăn mừng)!"
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            cursor: 'pointer'
          }}
        >
          {/* Floating Emoji Burst & Reward Pill */}
          {particles && (
            <div
              className="animate-fade-in"
              style={{
                position: 'absolute',
                top: -22,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
                pointerEvents: 'none',
                zIndex: 10
              }}
            >
              <span style={{ fontSize: 24, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.2))' }}>
                {particles}
              </span>
              {rewardPop && (
                <span
                  style={{
                    background: 'linear-gradient(135deg, #FF9457, #F26B3A)',
                    color: '#FFFFFF',
                    fontSize: 11,
                    fontWeight: 900,
                    padding: '2px 9px',
                    borderRadius: 99,
                    border: '1.5px solid #FFFFFF',
                    boxShadow: '0 3px 8px rgba(242, 107, 58, 0.45)'
                  }}
                >
                  {rewardPop}
                </span>
              )}
            </div>
          )}

          <img
            src={activeAsset.src}
            alt="Bé Cáo LifeQuest"
            style={{
              width: 248,
              height: 248,
              objectFit: 'contain',
              filter: 'drop-shadow(0 16px 20px rgba(22, 43, 62, 0.32))',
              transform: getMotionTransform(),
              transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
              zIndex: 2
            }}
            onError={(e) => {
              ;(e.target as HTMLImageElement).src = activeAsset.fallback
            }}
          />

          {/* Soft Ground Contact Shadow on the Orange Rug */}
          <div
            style={{
              width: 146,
              height: 20,
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse, rgba(64, 24, 8, 0.38) 0%, rgba(64, 24, 8, 0) 72%)',
              marginTop: -14,
              pointerEvents: 'none',
              zIndex: 1
            }}
          />
        </div>
      </div>

      {/* ================================================================ */}
      {/* 3. POPUP SHEET: NHIỆM VỤ HÔM NAY (OPENED FROM STREAK PILL)       */}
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
