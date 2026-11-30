import React, { useState } from 'react'
import { TabId } from '../types'
import { Fox3DStage, FoxTouchZone } from '../components/common/Fox3DStage'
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

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigateTab,
  onOpenFocus,
  onOpenWardrobe
}) => {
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

  const xpPercent = Math.min(100, Math.round((xp / xpMax) * 100))

  const handleFoxInteract = (zone: FoxTouchZone) => {
    const lines = ZONE_DIALOGUES[zone]
    const nextLine = lines[Math.floor(Math.random() * lines.length)]
    setSpeechText(nextLine)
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

      {/* Interactive Room Hotspots (Above transparent canvas layer, cleanly separated from Fox hitbox) */}
      {/* Window -> Toggle Day / Night */}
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
          top: '18%',
          left: 0,
          width: '24%',
          height: '30%',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          zIndex: 8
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
          height: '16%',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          zIndex: 8
        }}
      />

      {/* Green Retro TV -> Focus Timer */}
      <button
        onClick={onOpenFocus}
        title="Bấm vào TV để mở đồng hồ Tập trung Focus"
        aria-label="Mở đồng hồ Tập trung"
        style={{
          position: 'absolute',
          top: '45%',
          right: '2%',
          width: '27%',
          height: '18%',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          zIndex: 8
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
      {/* 2. CENTER STAGE: REAL 3D RIGGED FOX (GLB) STANDING ON THE RUG    */}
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
          paddingBottom: 100,
          pointerEvents: 'none'
        }}
      >
        {/* Clean Speech Bubble */}
        {showBubble && (
          <div
            onClick={() => setShowBubble(false)}
            className="animate-fade-in"
            style={{
              position: 'relative',
              maxWidth: 260,
              background: 'rgba(255, 255, 255, 0.95)',
              border: '2px solid #162B3E',
              borderRadius: 18,
              padding: '8px 14px',
              marginBottom: -4,
              boxShadow: '0 4px 0 rgba(22, 43, 62, 0.2), 0 8px 20px rgba(0, 0, 0, 0.14)',
              fontSize: 12,
              fontWeight: 800,
              color: '#16324A',
              textAlign: 'center',
              lineHeight: 1.38,
              cursor: 'pointer',
              pointerEvents: 'auto',
              zIndex: 4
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

        {/* Real 3D WebGL Rigged Fox with Multi-Zone Skeletal Animations */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center'
          }}
        >
          <Fox3DStage
            width={290}
            height={305}
            isNightMode={isNightMode}
            onInteract={handleFoxInteract}
          />

          {/* Soft Ground Contact Shadow on the Orange Rug */}
          <div
            style={{
              width: 140,
              height: 18,
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse, rgba(64, 24, 8, 0.36) 0%, rgba(64, 24, 8, 0) 72%)',
              marginTop: -28,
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
