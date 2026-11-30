import { useEffect, useState } from 'react'
import { Award, RefreshCcw, Sparkles, Trophy, X } from 'lucide-react'
import { soundEffectService } from '@/services/audio/soundEffectService'
import { socketClient } from '@/services/socketClient'
import { useFocusOverlay } from '@/stores/uiStore'

export interface DuoSettledPayload {
  duoId: string
  title: string
  stakeCoins: number
  potCoins: number
  outcome: 'WIN' | 'LOSE' | 'DRAW'
  deltaCoins: number
  myDays: number
  opponentDays: number
  opponentName: string
}

export function DuoResultOverlayModal() {
  const [data, setData] = useState<DuoSettledPayload | null>(null)
  const [open, setOpen] = useState(false)

  useFocusOverlay('duo-result-overlay', open)

  useEffect(() => {
    const unsub = socketClient.on<DuoSettledPayload>('duo:settled', (payload) => {
      if (payload && payload.outcome) {
        setData(payload)
        setOpen(true)
        if (payload.outcome === 'WIN') {
          soundEffectService.playWinFanfare()
        } else if (payload.outcome === 'LOSE') {
          soundEffectService.playLoseTone()
        }
      }
    })
    return () => unsub()
  }, [])

  if (!open || !data) return null

  const isWin = data.outcome === 'WIN'
  const isLose = data.outcome === 'LOSE'
  const isDraw = data.outcome === 'DRAW'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kết quả kèo Duo"
      data-testid="duo-result-overlay-modal"
      onClick={() => setOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        background: isWin
          ? 'radial-gradient(circle at center, rgba(30, 58, 138, 0.85) 0%, rgba(15, 23, 42, 0.95) 100%)'
          : isLose
            ? 'radial-gradient(circle at center, rgba(69, 10, 10, 0.85) 0%, rgba(15, 23, 42, 0.95) 100%)'
            : 'radial-gradient(circle at center, rgba(30, 41, 59, 0.85) 0%, rgba(15, 23, 42, 0.95) 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        backdropFilter: 'blur(8px)',
        overflow: 'hidden'
      }}
    >
      {/* CSS Keyframe animations for confetti / gold coins or sombre rain */}
      <style>{`
        @keyframes duoCoinRain {
          0% { transform: translateY(-30px) rotate(0deg); opacity: 0; }
          20% { opacity: 1; }
          100% { transform: translateY(110vh) rotate(360deg); opacity: 0.8; }
        }
        @keyframes duoShakeSlow {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
        @keyframes duoPopScale {
          0% { transform: scale(0.85); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        .duo-card-pop {
          animation: duoPopScale 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .duo-lose-rumble {
          animation: duoShakeSlow 0.6s ease-in-out 2;
        }
      `}</style>

      {/* Falling Coins for WIN */}
      {isWin && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
          {Array.from({ length: 24 }).map((_, i) => (
            <span
              key={i}
              style={{
                position: 'absolute',
                top: '-20px',
                left: `${(i * 4.2) % 100}%`,
                fontSize: 20 + (i % 4) * 6,
                animation: `duoCoinRain ${2.2 + (i % 3) * 0.7}s ease-in infinite`,
                animationDelay: `${(i * 0.18) % 2.5}s`
              }}
            >
              {i % 2 === 0 ? '🪙' : '✨'}
            </span>
          ))}
        </div>
      )}

      <div
        className={`duo-card-pop ${isLose ? 'duo-lose-rumble' : ''}`}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(460px, 100%)',
          background: isWin
            ? 'linear-gradient(180deg, #fffbeb 0%, #ffffff 40%)'
            : isLose
              ? 'linear-gradient(180deg, #fef2f2 0%, #ffffff 40%)'
              : '#ffffff',
          borderRadius: 24,
          padding: '28px 24px',
          boxShadow: isWin
            ? '0 25px 60px rgba(245, 158, 11, 0.4), 0 0 40px rgba(251, 191, 36, 0.3)'
            : '0 25px 60px rgba(15, 23, 42, 0.45)',
          border: isWin
            ? '2px solid #f59e0b'
            : isLose
              ? '2px solid #f87171'
              : '2px solid #94a3b8',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          position: 'relative'
        }}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Đóng"
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            border: 'none',
            background: 'rgba(0,0,0,0.06)',
            borderRadius: 999,
            width: 32,
            height: 32,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: '#64748b'
          }}
        >
          <X size={16} />
        </button>

        {/* Icon & Title */}
        <div style={{ marginBottom: 12 }}>
          {isWin && (
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto',
                boxShadow: '0 10px 25px rgba(217, 119, 6, 0.4)'
              }}
            >
              <Trophy size={40} />
            </div>
          )}
          {isLose && (
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #f87171 0%, #dc2626 100%)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto',
                boxShadow: '0 10px 25px rgba(220, 38, 38, 0.35)'
              }}
            >
              <Award size={38} />
            </div>
          )}
          {isDraw && (
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #64748b 0%, #334155 100%)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto'
              }}
            >
              <Award size={38} />
            </div>
          )}
        </div>

        <h2
          style={{
            margin: '0 0 6px 0',
            fontSize: 24,
            fontWeight: 900,
            color: isWin ? '#b45309' : isLose ? '#b91c1c' : '#1e293b'
          }}
        >
          {isWin ? 'CHIẾN THẮNG KÈO DUO!' : isLose ? 'KẾT QUẢ KÈO DUO' : 'HÒA KÈO DUO!'}
        </h2>
        <div style={{ fontSize: 14, color: '#475569', fontWeight: 600 }}>{data.title}</div>

        {/* Score comparison pill */}
        <div
          style={{
            margin: '18px 0',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: 16,
            padding: '12px 18px',
            width: '100%',
            display: 'flex',
            justifyContent: 'space-around',
            alignItems: 'center'
          }}
        >
          <div>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>BẠN</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: isWin ? '#16a34a' : '#1e293b' }}>
              {data.myDays} <span style={{ fontSize: 13, fontWeight: 600 }}>ngày</span>
            </div>
          </div>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#94a3b8' }}>VS</div>
          <div>
            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>
              {data.opponentName.toUpperCase()}
            </div>
            <div style={{ fontSize: 22, fontWeight: 900, color: isLose ? '#16a34a' : '#1e293b' }}>
              {data.opponentDays} <span style={{ fontSize: 13, fontWeight: 600 }}>ngày</span>
            </div>
          </div>
        </div>

        {/* Coin result banner */}
        {data.stakeCoins > 0 && (
          <div
            style={{
              width: '100%',
              padding: '14px 16px',
              borderRadius: 14,
              marginBottom: 18,
              background: isWin ? '#fef3c7' : isLose ? '#fee2e2' : '#f1f5f9',
              border: isWin ? '1px solid #fde68a' : isLose ? '1px solid #fecaca' : '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8
            }}
          >
            {isWin && (
              <span style={{ fontSize: 18, fontWeight: 900, color: '#b45309' }}>
                🎉 Thắng trọn hũ cược: +{data.potCoins} Coin (Lãi +{data.deltaCoins} Coin)
              </span>
            )}
            {isLose && (
              <span style={{ fontSize: 16, fontWeight: 800, color: '#b91c1c' }}>
                💸 Đã chung {Math.abs(data.deltaCoins)} Coin cho đối thủ
              </span>
            )}
            {isDraw && (
              <span style={{ fontSize: 15, fontWeight: 800, color: '#334155' }}>
                🤝 Hòa kèo: Đã hoàn trả lại {data.stakeCoins} Coin cho cả hai!
              </span>
            )}
          </div>
        )}

        {/* Fox mascot cheering/consoling speech */}
        <p style={{ margin: '0 0 20px 0', fontSize: 13.5, color: '#475569', lineHeight: 1.5 }}>
          {isWin && '🦊 Fox: "Tuyệt đỉnh! Chuỗi ngày kiên trì của bạn đã mang lại chiến thắng giòn giã!"'}
          {isLose && '🦊 Fox: "Đừng nản lòng nhé! Đối thủ nhỉnh hơn một chút thôi, mở kèo mới phục thù nào!"'}
          {isDraw && '🦊 Fox: "Cả hai bạn đều bền bỉ ngang tài ngang sức! Hãy tiếp tục cùng nhau nhé!"'}
        </p>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 10, width: '100%', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={() => setOpen(false)}
            data-testid="duo-result-close-btn"
            style={{
              flex: 1,
              border: 'none',
              background: isWin ? '#d97706' : isLose ? '#dc2626' : '#334155',
              color: '#fff',
              borderRadius: 14,
              padding: '12px 18px',
              fontSize: 14.5,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6
            }}
          >
            {isWin ? (
              <>
                <Sparkles size={16} /> Ăn mừng &amp; Đóng
              </>
            ) : isLose ? (
              <>
                <RefreshCcw size={16} /> Phục thù kèo mới &amp; Đóng
              </>
            ) : (
              'Đóng'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
