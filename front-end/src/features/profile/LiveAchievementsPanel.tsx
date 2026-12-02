import { useEffect, useState } from 'react'
import { CheckCircle2, Lock, Trophy } from 'lucide-react'
import { shopApi, type LiveAchievementItem } from '@/services/api/shopApi'

const TONE_MAP = {
  orange: { bg: '#fff1eb', color: '#f26b3a' },
  teal: { bg: '#e6f6f2', color: '#168c78' },
  navy: { bg: '#eef2ff', color: '#16324a' },
  gold: { bg: '#fef6e4', color: '#c58716' },
} as const

export function LiveAchievementsPanel() {
  const [items, setItems] = useState<LiveAchievementItem[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    shopApi
      .getMyAchievements()
      .then((data) => {
        if (!cancelled) {
          setItems(data)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Không thể tải danh sách thành tựu.')
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const unlockedCount = items.filter((a) => a.isUnlocked).length

  return (
    <section
      data-testid="live-achievements-panel"
      style={{
        background: '#fffdf9',
        border: '1px solid #eadfce',
        borderRadius: 20,
        padding: 18,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, color: '#16324a' }}>
            Huy hiệu &amp; Thành tựu thực tế · {unlockedCount}/{items.length}
          </h2>
          <span style={{ fontSize: 12, color: '#5a6b7a' }}>
            Tự động đánh giá từ lịch sử hoạt động thực tế trong PostgreSQL.
          </span>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" style={{ padding: '9px 12px', borderRadius: 10, background: '#fef2f2', color: '#991b1b', fontSize: 12.5 }}>
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div style={{ padding: 20, textAlign: 'center', color: '#667085', fontSize: 13 }}>Đang tải thành tựu...</div>
      ) : (
        <div
          data-testid="live-achievements-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: 12,
          }}
        >
          {items.map((ach) => {
            const tone = TONE_MAP[ach.tone] ?? TONE_MAP.teal
            const pct = Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100))
            return (
              <article
                key={ach.id}
                data-testid={`live-achievement-${ach.code}`}
                data-unlocked={String(ach.isUnlocked)}
                style={{
                  borderRadius: 14,
                  border: ach.isUnlocked ? '1.5px solid #b5e4d8' : '1px solid #eadfce',
                  background: ach.isUnlocked ? '#ffffff' : '#faf6ee',
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  opacity: ach.isUnlocked ? 1 : 0.88,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      background: ach.isUnlocked ? tone.bg : '#ece6db',
                      color: ach.isUnlocked ? tone.color : '#7c8b99',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {ach.isUnlocked ? <Trophy size={16} /> : <Lock size={15} />}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: 13, color: '#16324a' }}>{ach.name}</strong>
                    <span style={{ fontSize: 11, color: '#667085' }}>
                      Hạng {ach.tier} · {ach.isUnlocked ? 'Đã đạt' : `${ach.progress}/${ach.target}`}
                    </span>
                  </div>
                </div>
                {ach.description && (
                  <p style={{ margin: 0, fontSize: 12, color: '#5a6b7a', lineHeight: 1.4 }}>{ach.description}</p>
                )}
                {ach.isUnlocked && ach.unlockedAt ? (
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#168c78', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={12} /> Mở khóa ngày {new Date(ach.unlockedAt).toLocaleDateString('vi-VN')}
                  </span>
                ) : (
                  <div style={{ height: 6, borderRadius: 999, background: '#e7dfd1', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: '#f26b3a' }} />
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
