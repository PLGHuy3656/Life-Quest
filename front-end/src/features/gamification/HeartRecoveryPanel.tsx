import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Clock, Coins, Flame, Heart, History, ShieldCheck } from 'lucide-react'
import { shopApi, type LiveHeartRecoveryStatus } from '@/services/api/shopApi'

function formatCountdown(ms: number | null): string {
  if (ms === null || ms <= 0) return 'Sẵn sàng hồi phục'
  const totalSec = Math.floor(ms / 1000)
  const hrs = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  return `${hrs} giờ ${String(mins).padStart(2, '0')} phút ${String(secs).padStart(2, '0')} giây`
}

function reasonLabel(reason: string): string {
  switch (reason) {
    case 'DISCIPLINE_RECOVERY':
      return 'Hồi phục Kỷ luật (3 ngày)'
    case 'NATURAL_RECOVERY':
      return 'Hồi phục tự nhiên (72 giờ)'
    case 'COIN_RECOVERY':
      return 'Mua bằng 100 Xu'
    case 'CONSECUTIVE_FAILED_DAYS':
      return 'Mất tim (2 ngày chưa hoàn thành)'
    default:
      return reason
  }
}

export function HeartRecoveryPanel({ onRecovered }: { onRecovered?: () => void }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<LiveHeartRecoveryStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [buying, setBuying] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [tickNow, setTickNow] = useState(() => Date.now())

  const loadStatus = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const data = await shopApi.getHeartRecoveryStatus()
      setStatus(data)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải trạng thái hồi phục Trái tim.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  useEffect(() => {
    if (!status?.naturalRecovery.active) return
    const timer = window.setInterval(() => setTickNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [status?.naturalRecovery.active])

  const handleBuyHeart = async () => {
    if (!status || buying || !status.coinRecovery.eligible) return
    setBuying(true)
    setNotice(null)
    setErrorMsg(null)
    try {
      const idemKey = `heart-ui-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const res = await shopApi.recoverHeartWithCoin(idemKey)
      setNotice(`Đã hồi phục +1 Trái tim (${res.balanceAfter}/${res.maxBalance}) bằng 100 Xu! Số dư còn ${res.newCoinBalance} Xu.`)
      await Promise.all([
        loadStatus(),
        queryClient.invalidateQueries({ queryKey: ['gamification'] }),
        queryClient.invalidateQueries({ queryKey: ['today'] }),
      ])
      onRecovered?.()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể mua Trái tim.')
    } finally {
      setBuying(false)
    }
  }

  if (loading && !status) {
    return (
      <section
        data-testid="heart-recovery-panel"
        style={{
          background: '#fffdf9',
          border: '1px solid #eadfce',
          borderRadius: 20,
          padding: 16,
          fontSize: 13,
          color: '#667085',
        }}
      >
        Đang tải trạng thái Trái tim...
      </section>
    )
  }

  if (!status) return null

  const liveRemainingMs = status.naturalRecovery.nextRecoveryAt
    ? Math.max(0, new Date(status.naturalRecovery.nextRecoveryAt).getTime() - tickNow)
    : null

  const ineligibleMessage =
    status.coinRecovery.reasonIfIneligible === 'HEART_ALREADY_FULL'
      ? 'Trái tim đã đầy (tối đa 3/3).'
      : status.coinRecovery.reasonIfIneligible === 'HEART_COIN_DAILY_LIMIT'
        ? 'Bạn đã mua 1 Trái tim trong hôm nay (tối đa 1 lượt/ngày).'
        : status.coinRecovery.reasonIfIneligible === 'INSUFFICIENT_COINS'
          ? `Cần tối thiểu ${status.coinRecovery.priceCoin} Xu (hiện có ${status.coinRecovery.currentCoinBalance} Xu).`
          : null

  return (
    <section
      data-testid="heart-recovery-panel"
      style={{
        background: '#fffdf9',
        border: '1px solid #eadfce',
        borderRadius: 20,
        padding: '16px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16.5, color: '#16324a', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Heart size={17} color="#e11d48" fill="#e11d48" /> Hồi phục Trái tim
          </h2>
          <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#5a6b7a' }}>
            Hỗ trợ 3 cơ chế chuẩn máy chủ: Kỷ luật 3 ngày · Tự nhiên 72 giờ · Mua 100 Xu (tối đa 1 lượt/ngày).
          </p>
        </div>

        <div
          data-testid="heart-recovery-balance"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 13px',
            borderRadius: 12,
            background: '#fff1f2',
            border: '1px solid #fecdd3',
            color: '#be123c',
            fontSize: 14,
            fontWeight: 800,
          }}
        >
          <Heart size={15} fill="#e11d48" color="#e11d48" />
          <span>{status.balance} / {status.maxBalance} Trái tim</span>
        </div>
      </div>

      {notice && (
        <div role="status" data-testid="heart-recovery-notice" style={{ padding: '9px 12px', borderRadius: 11, background: '#e6f6f2', border: '1px solid #b5e4d8', color: '#115e52', fontSize: 12.5, fontWeight: 600 }}>
          {notice}
        </div>
      )}
      {errorMsg && (
        <div role="alert" data-testid="heart-recovery-error" style={{ padding: '9px 12px', borderRadius: 11, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 12.5, fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
        {/* A. Discipline Recovery */}
        <div
          data-testid="heart-discipline-card"
          style={{
            padding: 13,
            borderRadius: 14,
            background: '#faf6ee',
            border: '1px solid #eadfce',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#16324a' }}>
            <Flame size={14} color="#f26b3a" /> Hồi phục Kỷ luật
          </div>
          <strong style={{ fontSize: 16, color: '#f26b3a' }}>
            {status.isFull
              ? 'Đã đầy tim'
              : `${status.disciplineRecovery.currentDays} / ${status.disciplineRecovery.targetDays} ngày đạt chuẩn`}
          </strong>
          <span style={{ fontSize: 11.5, color: '#5a6b7a', lineHeight: 1.4 }}>
            Hoàn thành đủ nhiệm vụ 3 ngày liên tiếp để nhận +1 Trái tim. Ngày không có lịch sẽ tạm giữ tiến độ.
          </span>
        </div>

        {/* B. Natural Recovery (72h) */}
        <div
          data-testid="heart-natural-card"
          style={{
            padding: 13,
            borderRadius: 14,
            background: '#faf6ee',
            border: '1px solid #eadfce',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#16324a' }}>
            <Clock size={14} color="#168c78" /> Hồi phục Tự nhiên (72 giờ)
          </div>
          <strong data-testid="heart-natural-countdown" style={{ fontSize: 15, color: '#168c78' }}>
            {status.isFull
              ? 'Trái tim đã đầy'
              : status.naturalRecovery.active
                ? formatCountdown(liveRemainingMs)
                : 'Đang đồng bộ mốc thời gian'}
          </strong>
          <span style={{ fontSize: 11.5, color: '#5a6b7a', lineHeight: 1.4 }}>
            Mốc thời gian do máy chủ lưu trữ. Bộ đếm chỉ mang tính tham khảo trực quan.
          </span>
        </div>

        {/* C. Coin Recovery (100 Coin) */}
        <div
          data-testid="heart-coin-card"
          style={{
            padding: 13,
            borderRadius: 14,
            background: '#faf6ee',
            border: '1px solid #eadfce',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#16324a' }}>
              <Coins size={14} color="#c58716" /> Hồi phục bằng Xu
            </div>
            <strong style={{ fontSize: 15, color: '#16324a' }}>
              {status.coinRecovery.priceCoin} Xu / +1 Trái tim
            </strong>
            {ineligibleMessage ? (
              <span data-testid="heart-coin-ineligible-msg" style={{ fontSize: 11.5, color: '#667085' }}>
                {ineligibleMessage}
              </span>
            ) : (
              <span style={{ fontSize: 11.5, color: '#115e52', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <ShieldCheck size={12} /> Đủ điều kiện mua hôm nay ({status.coinRecovery.businessDate})
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={!status.coinRecovery.eligible || buying}
            data-testid="heart-coin-buy-btn"
            onClick={() => void handleBuyHeart()}
            style={{
              padding: '8px 12px',
              borderRadius: 10,
              border: 'none',
              background: status.coinRecovery.eligible ? '#e11d48' : '#e5ddd0',
              color: status.coinRecovery.eligible ? '#ffffff' : '#7a8694',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: status.coinRecovery.eligible ? 'pointer' : 'not-allowed',
            }}
          >
            {buying ? 'Đang hồi phục...' : `Mua +1 Trái tim (${status.coinRecovery.priceCoin} Xu)`}
          </button>
        </div>
      </div>

      {/* Recovery History */}
      {status.recentLedgers.length > 0 && (
        <div data-testid="heart-recovery-history" style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#475467', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <History size={13} /> Lịch sử biến động Trái tim gần đây
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {status.recentLedgers.slice(0, 5).map((entry) => (
              <div
                key={entry.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 11px',
                  borderRadius: 10,
                  background: '#faf6ee',
                  fontSize: 12,
                }}
              >
                <span style={{ color: '#16324a', fontWeight: 600 }}>
                  {reasonLabel(entry.reason)} · {new Date(entry.createdAt).toLocaleString('vi-VN')}
                </span>
                <strong style={{ color: entry.delta > 0 ? '#168c78' : '#be123c' }}>
                  {entry.delta > 0 ? `+${entry.delta}` : entry.delta} tim (còn {entry.balanceAfter})
                </strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
