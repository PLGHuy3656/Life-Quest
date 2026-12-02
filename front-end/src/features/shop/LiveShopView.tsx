import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Coins, History, Lock, Shirt, ShoppingBag, Sparkles, Store, X } from 'lucide-react'
import { useGamificationMeQuery } from '@/hooks/useDashboardData'
import {
  shopApi,
  type LiveCoinHistoryItem,
  type LiveShopItem,
} from '@/services/api/shopApi'
import { CosmeticPreviewThumb } from '@/features/wardrobe/CosmeticPreviewThumb'
import { getCatalogItemById } from '@/features/wardrobe/wardrobeCatalog'
import type { CosmeticItemId } from '@/mascot/cosmetics/cosmeticContract'

const CATEGORY_TABS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'HAT', label: 'Mũ' },
  { id: 'OUTFIT', label: 'Trang phục' },
  { id: 'BACKPACK', label: 'Balo' },
  { id: 'ACCESSORY', label: 'Phụ kiện' },
] as const

export function LiveShopView({
  heartRecoverySlot,
}: {
  heartRecoverySlot?: React.ReactNode
}) {
  const queryClient = useQueryClient()
  const gamificationQuery = useGamificationMeQuery()
  const [activeTab, setActiveTab] = useState<'catalog' | 'history'>('catalog')
  const [category, setCategory] = useState<string>('ALL')
  const [items, setItems] = useState<LiveShopItem[]>([])
  const [history, setHistory] = useState<LiveCoinHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmItem, setConfirmItem] = useState<LiveShopItem | null>(null)
  const [purchasing, setPurchasing] = useState(false)
  const [liveBalanceOverride, setLiveBalanceOverride] = useState<number | null>(null)

  const coinBalance =
    liveBalanceOverride !== null
      ? liveBalanceOverride
      : (gamificationQuery.data?.coinBalance ?? 0)

  const loadData = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const [catRes, histRes] = await Promise.all([
        shopApi.getCatalog(),
        shopApi.getCoinHistory(30),
      ])
      setItems(catRes)
      setHistory(histRes.items)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải danh mục Cửa hàng.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredItems = useMemo(() => {
    if (category === 'ALL') return items
    return items.filter((i) => i.category === category)
  }, [items, category])

  const handleConfirmPurchase = async () => {
    if (!confirmItem || purchasing) return
    setPurchasing(true)
    setErrorMsg(null)
    setNotice(null)
    try {
      const idemKey = `ui-${confirmItem.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const result = await shopApi.purchaseItem(confirmItem.id, idemKey)
      setLiveBalanceOverride(result.newBalance)
      setConfirmItem(null)
      setNotice(`Đã mua thành công "${confirmItem.name}" với giá ${confirmItem.priceCoin} Xu! Bạn có thể mặc ngay trong Tủ đồ Fox.`)
      await Promise.all([
        loadData(),
        queryClient.invalidateQueries({ queryKey: ['gamification'] }),
        queryClient.invalidateQueries({ queryKey: ['today'] }),
      ])
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Giao dịch mua vật phẩm thất bại.')
      setConfirmItem(null)
    } finally {
      setPurchasing(false)
    }
  }

  return (
    <div
      data-testid="live-shop-hub"
      style={{
        maxWidth: 1120,
        margin: '0 auto',
        padding: '18px 20px 44px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      {/* Header Banner */}
      <section
        style={{
          background: '#fffdf9',
          border: '1px solid #eadfce',
          borderRadius: 20,
          padding: '16px 20px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 22, color: '#16324a', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Store size={21} color="#f26b3a" /> Cửa hàng Fox LifeQuest
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#5a6b7a' }}>
            Dùng Xu kiếm được từ nhiệm vụ &amp; thói quen để sở hữu trang phục Gate I cho Fox đồng hành.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <div
            data-testid="live-shop-coin-balance"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 14,
              background: '#fef6e4',
              border: '1px solid #f5dfa8',
              color: '#9c680c',
              fontSize: 14,
              fontWeight: 800,
            }}
          >
            <Coins size={16} />
            <span>{coinBalance.toLocaleString('vi-VN')} Xu</span>
          </div>

          <Link
            to="/wardrobe"
            data-testid="live-shop-open-wardrobe"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 12,
              border: '1px solid #d9cbb6',
              background: '#16324a',
              color: '#ffffff',
              fontSize: 12.5,
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            <Shirt size={14} /> Tủ đồ Fox
          </Link>
        </div>
      </section>

      {/* Optional Heart Recovery Entry Slot (INT-01H.1) */}
      {heartRecoverySlot}

      {notice && (
        <div
          role="status"
          data-testid="live-shop-notice"
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: '#e6f6f2',
            border: '1px solid #b5e4d8',
            color: '#115e52',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {notice}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          data-testid="live-shop-error"
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Main Switcher: Catalog vs History */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'inline-flex', gap: 6, background: '#f6f1e7', padding: 4, borderRadius: 14, border: '1px solid #eadfce' }}>
          <button
            type="button"
            data-testid="live-shop-tab-catalog"
            onClick={() => setActiveTab('catalog')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 14px',
              borderRadius: 10,
              border: 'none',
              background: activeTab === 'catalog' ? '#16324a' : 'transparent',
              color: activeTab === 'catalog' ? '#ffffff' : '#4a5c6d',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ShoppingBag size={13} /> Trang phục Fox ({items.length})
          </button>
          <button
            type="button"
            data-testid="live-shop-tab-history"
            onClick={() => setActiveTab('history')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 14px',
              borderRadius: 10,
              border: 'none',
              background: activeTab === 'history' ? '#16324a' : 'transparent',
              color: activeTab === 'history' ? '#ffffff' : '#4a5c6d',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <History size={13} /> Lịch sử giao dịch Xu ({history.length})
          </button>
        </div>

        {activeTab === 'catalog' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CATEGORY_TABS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`live-shop-cat-${cat.id}`}
                onClick={() => setCategory(cat.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: category === cat.id ? '1.5px solid #f26b3a' : '1px solid #e4d8c5',
                  background: category === cat.id ? '#fff1eb' : '#ffffff',
                  color: category === cat.id ? '#b84317' : '#475467',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Catalog Grid */}
      {activeTab === 'catalog' && (
        loading ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#667085', fontSize: 13 }}>Đang tải danh mục cửa hàng...</div>
        ) : (
          <div
            data-testid="live-shop-catalog-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
              gap: 14,
            }}
          >
            {filteredItems.map((item) => {
              const catalogMeta = getCatalogItemById(item.code as CosmeticItemId)
              const canAfford = coinBalance >= item.priceCoin
              return (
                <article
                  key={item.id}
                  data-testid={`live-shop-item-${item.code}`}
                  style={{
                    background: '#fffdf9',
                    border: item.equipped
                      ? '2px solid #168c78'
                      : item.owned
                        ? '1.5px solid #d5e8e2'
                        : '1px solid #eadfce',
                    borderRadius: 18,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      height: 112,
                      borderRadius: 14,
                      background: '#faf6ee',
                      display: 'grid',
                      placeItems: 'center',
                      position: 'relative',
                    }}
                  >
                    {catalogMeta ? (
                      <CosmeticPreviewThumb kind={catalogMeta.iconKind} palette={catalogMeta.palette} size={76} />
                    ) : (
                      <Sparkles size={28} color="#f26b3a" />
                    )}
                    {item.equipped && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: '#168c78',
                          color: '#ffffff',
                          fontSize: 10.5,
                          fontWeight: 700,
                        }}
                      >
                        Đang mặc
                      </span>
                    )}
                    {item.owned && !item.equipped && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: '#e6f6f2',
                          color: '#115e52',
                          fontSize: 10.5,
                          fontWeight: 700,
                        }}
                      >
                        Đã sở hữu
                      </span>
                    )}
                  </div>

                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <strong style={{ fontSize: 14, color: '#16324a' }}>{item.name}</strong>
                    <span style={{ fontSize: 11.5, color: '#667085' }}>
                      Vị trí: <strong>{item.equipSlot}</strong>
                    </span>
                    {item.description && (
                      <p style={{ margin: 0, fontSize: 12, color: '#5a6b7a', lineHeight: 1.4 }}>{item.description}</p>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 6, borderTop: '1px solid #f2ebe0' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13.5, fontWeight: 800, color: '#b8740e' }}>
                      <Coins size={14} /> {item.priceCoin} Xu
                    </span>

                    {item.owned ? (
                      <Link
                        to="/wardrobe"
                        style={{
                          padding: '6px 11px',
                          borderRadius: 10,
                          border: '1px solid #d5e8e2',
                          background: '#e6f6f2',
                          color: '#115e52',
                          fontSize: 12,
                          fontWeight: 700,
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Check size={12} /> Vào Tủ đồ
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        data-testid={`live-shop-buy-${item.code}`}
                        onClick={() => setConfirmItem(item)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 10,
                          border: 'none',
                          background: canAfford ? '#f26b3a' : '#e5ddd0',
                          color: canAfford ? '#ffffff' : '#7a8694',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: canAfford ? 'pointer' : 'not-allowed',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        {canAfford ? 'Mua ngay' : <><Lock size={11} /> Chưa đủ Xu</>}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )
      )}

      {/* Coin Transaction History */}
      {activeTab === 'history' && (
        <section
          data-testid="live-shop-history-list"
          style={{
            background: '#fffdf9',
            border: '1px solid #eadfce',
            borderRadius: 18,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {history.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: '#5a6b7a', fontSize: 13 }}>
              Chưa có giao dịch Xu nào được ghi nhận.
            </div>
          ) : (
            history.map((tx) => (
              <div
                key={tx.id}
                data-testid="live-shop-history-row"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: '#faf6ee',
                  border: '1px solid #efe5d5',
                }}
              >
                <div>
                  <strong style={{ display: 'block', fontSize: 13, color: '#16324a' }}>
                    {tx.description || tx.sourceType}
                  </strong>
                  <span style={{ fontSize: 11.5, color: '#667085' }}>
                    {tx.sourceType} · {new Date(tx.createdAt).toLocaleString('vi-VN')}
                  </span>
                </div>
                <strong
                  style={{
                    fontSize: 14,
                    color: tx.amount >= 0 ? '#168c78' : '#b91c1c',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} Xu
                </strong>
              </div>
            ))
          )}
        </section>
      )}

      {/* Purchase Confirmation Modal */}
      {confirmItem && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="live-shop-confirm-modal"
          onClick={() => !purchasing && setConfirmItem(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            background: 'rgba(22, 50, 74, 0.65)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(420px, 92vw)',
              background: '#fffdf9',
              borderRadius: 20,
              border: '1px solid #eadfce',
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 16, color: '#16324a' }}>Xác nhận mua trang phục</strong>
              <button
                type="button"
                disabled={purchasing}
                onClick={() => setConfirmItem(null)}
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#5a6b7a' }}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: '#475467', lineHeight: 1.5 }}>
              Bạn muốn mua <strong>{confirmItem.name}</strong> với giá <strong>{confirmItem.priceCoin} Xu</strong>?
              Số dư sau khi mua dự kiến: <strong>{coinBalance - confirmItem.priceCoin} Xu</strong>.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                disabled={purchasing}
                onClick={() => setConfirmItem(null)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  border: '1px solid #d9cbb6',
                  background: '#ffffff',
                  color: '#475467',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={purchasing}
                data-testid="live-shop-confirm-buy-btn"
                onClick={() => void handleConfirmPurchase()}
                style={{
                  padding: '8px 16px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#f26b3a',
                  color: '#ffffff',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: purchasing ? 'wait' : 'pointer',
                }}
              >
                {purchasing ? 'Đang xử lý...' : `Xác nhận mua (${confirmItem.priceCoin} Xu)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
