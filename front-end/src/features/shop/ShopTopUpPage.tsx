import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  CreditCard,
  Lock,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react'
import { useGamificationMeQuery, useTodayQuery } from '@/hooks/useDashboardData'
import { shopApi } from '@/services/api/shopApi'
import { useAuthStore } from '@/stores/authStore'
import { useMockProfileStore } from '@/stores/mockProfileStore'
import { useShopCart } from './shopCartStore'
import styles from './ShopPage.module.css'

type PaymentMethodId = 'vietqr' | 'momo' | 'vnpay' | 'zalopay'

interface TopUpPackage {
  id: string
  name: string
  coins: number
  bonusCoins: number
  priceVnd: string
  badge?: string
  accent: string
}

const TOPUP_PACKAGES: readonly TopUpPackage[] = [
  {
    id: 'pkg-100',
    name: 'Gói Khởi đầu',
    coins: 100,
    bonusCoins: 0,
    priceVnd: '19.000đ',
    accent: '#168C78',
  },
  {
    id: 'pkg-200',
    name: 'Gói Tập sự',
    coins: 200,
    bonusCoins: 15,
    priceVnd: '35.000đ',
    accent: '#0E7490',
  },
  {
    id: 'pkg-300',
    name: 'Gói Đồng hành',
    coins: 300,
    bonusCoins: 30,
    priceVnd: '49.000đ',
    accent: '#2B6CB0',
  },
  {
    id: 'pkg-600',
    name: 'Gói Thám hiểm',
    coins: 600,
    bonusCoins: 90,
    priceVnd: '99.000đ',
    badge: 'Phổ biến',
    accent: '#F26B3A',
  },
  {
    id: 'pkg-1200',
    name: 'Gói Rừng Phong',
    coins: 1200,
    bonusCoins: 250,
    priceVnd: '189.000đ',
    accent: '#6B46C1',
  },
  {
    id: 'pkg-2500',
    name: 'Gói Huyền thoại',
    coins: 2500,
    bonusCoins: 650,
    priceVnd: '379.000đ',
    badge: 'Tiết kiệm nhất',
    accent: '#B84317',
  },
]

const PAYMENT_METHODS: ReadonlyArray<{ id: PaymentMethodId; label: string; desc: string }> = [
  { id: 'vietqr', label: 'Chuyển khoản VietQR', desc: 'Quét mã QR ngân hàng 24/7, xác nhận tức thì' },
  { id: 'momo', label: 'Ví MoMo', desc: 'Thanh toán một chạm qua ứng dụng MoMo' },
  { id: 'vnpay', label: 'VNPay / Thẻ ATM', desc: 'Hỗ trợ thẻ nội địa và thẻ quốc tế' },
  { id: 'zalopay', label: 'Ví ZaloPay', desc: 'Liên kết nhanh, không phí giao dịch' },
]

export function ShopTopUpPage() {
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken.trim()))
  const isMockSession = useMockProfileStore((s) => s.isMockSession)
  const mockStats = useMockProfileStore((s) => s.stats)
  const todayQuery = useTodayQuery()
  const gamificationQuery = useGamificationMeQuery()
  const qc = useQueryClient()
  const { itemIds: cartIds, removeItem: removeCartItem, clearCart } = useShopCart()

  const [selectedPkgId, setSelectedPkgId] = useState<string>('pkg-600')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('vietqr')
  const [checkoutSuccess, setCheckoutSuccess] = useState<string | null>(null)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  const catalogQuery = useQuery({
    queryKey: ['shop', 'catalog'],
    queryFn: () => shopApi.getCatalog(),
    enabled: isAuthenticated,
    staleTime: 15_000,
  })

  const liveToday =
    isAuthenticated && todayQuery.data?.source === 'LIVE' ? todayQuery.data.data : null
  const coinBalance = isAuthenticated
    ? (gamificationQuery.data?.coinBalance ?? liveToday?.gamification.coinBalance ?? null)
    : isMockSession
      ? mockStats.coinBalance
      : null

  const cartItems = useMemo(() => {
    if (!isAuthenticated || !catalogQuery.data) return []
    return catalogQuery.data.filter((item) => cartIds.includes(item.id) && !item.owned)
  }, [isAuthenticated, catalogQuery.data, cartIds])

  const cartTotalCoin = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.priceCoin, 0),
    [cartItems],
  )
  const canAffordCart = coinBalance !== null && cartItems.length > 0 && coinBalance >= cartTotalCoin

  const checkoutMut = useMutation({
    mutationFn: (ids: string[]) => {
      const key =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `checkout-${crypto.randomUUID()}`
          : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`
      return shopApi.checkoutItems(ids, key)
    },
    onSuccess: (res) => {
      clearCart()
      setCheckoutError(null)
      const count = Array.isArray(res.inventoryItems) ? res.inventoryItems.length : 0
      setCheckoutSuccess(
        `Đã thanh toán thành công ${count} vật phẩm (${res.totalCharged} Xu). Số dư còn lại: ${res.newBalance.toLocaleString('vi-VN')} Xu.`,
      )
      void qc.invalidateQueries({ queryKey: ['shop', 'catalog'] })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
      void qc.invalidateQueries({ queryKey: ['gamification'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err: Error) => {
      setCheckoutSuccess(null)
      setCheckoutError(err.message || 'Không thể hoàn tất thanh toán bằng Xu.')
    },
  })

  const selectedPkg =
    TOPUP_PACKAGES.find((p) => p.id === selectedPkgId) ?? TOPUP_PACKAGES[3]
  const activeMethod =
    PAYMENT_METHODS.find((m) => m.id === paymentMethod) ?? PAYMENT_METHODS[0]
  const totalReceive = selectedPkg.coins + selectedPkg.bonusCoins

  return (
    <div className={styles.shopWrap} data-testid="shop-topup-page">
      {/* Header */}
      <header className={styles.topUpPageHeader}>
        <div className={styles.topUpHeaderLeft}>
          <Link to="/shop/wallet" className={styles.backWalletLink}>
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Quay lại Ví Xu</span>
          </Link>
          <h1 className={styles.shopTitle}>Nạp Xu vào Ví</h1>
          <p className={styles.shopSubtitle}>
            Chọn gói Xu phù hợp và phương thức thanh toán thuận tiện nhất cho bạn.
          </p>
        </div>

        <div className={styles.coinWalletPill} aria-label="Số dư hiện tại">
          <Coins size={15} aria-hidden="true" />
          <strong>
            {coinBalance !== null ? `${coinBalance.toLocaleString('vi-VN')} Xu` : '— Xu'}
          </strong>
          <span className={styles.coinPillSub}>Hiện có</span>
        </div>
      </header>

      {/* Live Coin Checkout Panel (Real PostgreSQL POST /api/v1/rewards/checkout) */}
      {isAuthenticated && (
        <section
          className={styles.catalogSection}
          style={{ marginBottom: 18 }}
          aria-label="Thanh toán vật phẩm bằng Xu"
          data-testid="shop-coin-checkout-section"
        >
          <div className={styles.sectionHeadRow}>
            <div>
              <h2 className={styles.sectionTitle}>Thanh toán giỏ hàng bằng Xu</h2>
              <p className={styles.sectionSub}>
                Xác nhận đổi các vật phẩm đã chọn bằng số dư Xu thực tế (giao dịch nguyên tử, không trừ tiền thật).
              </p>
            </div>
            <Link to="/shop" className={styles.btnSecondary} style={{ textDecoration: 'none' }}>
              <ShoppingBag size={14} aria-hidden="true" /> Chọn thêm vật phẩm
            </Link>
          </div>

          {checkoutSuccess && (
            <div className={styles.stateBannerSuccess} role="status" data-testid="coin-checkout-success">
              <CheckCircle2 size={16} aria-hidden="true" />
              <div>
                <strong>Thanh toán bằng Xu thành công</strong>
                <p>{checkoutSuccess}</p>
              </div>
            </div>
          )}

          {checkoutError && (
            <div className={styles.stateBannerDanger} role="alert" data-testid="coin-checkout-error">
              <AlertTriangle size={16} aria-hidden="true" />
              <div>
                <strong>Không thể thanh toán</strong>
                <p>{checkoutError}</p>
              </div>
            </div>
          )}

          {cartItems.length === 0 ? (
            <div className={styles.walletStateBox} data-testid="coin-checkout-empty">
              <ShoppingBag size={20} color="#5A6B7A" aria-hidden="true" />
              <strong>Giỏ thanh toán bằng Xu đang trống</strong>
              <p>Thêm trang phục Fox, khung chat, hình nền hoặc khung hồ sơ từ Cửa hàng để thanh toán nhiều món cùng lúc.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {cartItems.map((item) => (
                  <div
                    key={item.id}
                    data-testid={`checkout-cart-item-${item.code}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: '#FFFDF8',
                      border: '1px solid rgba(22,50,74,0.12)',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 13.5, color: '#16324A' }}>{item.name}</strong>
                      <div style={{ fontSize: 12, color: '#5A6B7A' }}>
                        {item.description || item.category}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <strong style={{ color: '#B84317', fontSize: 13.5 }}>{item.priceCoin} Xu</strong>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        style={{ minHeight: 30, padding: '4px 8px' }}
                        onClick={() => removeCartItem(item.id)}
                        aria-label={`Bỏ ${item.name} khỏi giỏ`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className={styles.checkoutTotalBox}>
                <div>
                  <span>Tổng cộng ({cartItems.length} vật phẩm)</span>
                  <strong className={styles.checkoutTotalCoins} data-testid="coin-checkout-total">
                    {cartTotalCoin.toLocaleString('vi-VN')} Xu
                  </strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span>Số dư sau thanh toán</span>
                  <strong className={styles.checkoutTotalPrice}>
                    {coinBalance !== null
                      ? `${Math.max(0, coinBalance - cartTotalCoin).toLocaleString('vi-VN')} Xu`
                      : '— Xu'}
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={clearCart}
                  disabled={checkoutMut.isPending}
                >
                  Xóa giỏ hàng
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  disabled={!canAffordCart || checkoutMut.isPending}
                  data-testid="coin-checkout-confirm-btn"
                  onClick={() => checkoutMut.mutate(cartItems.map((i) => i.id))}
                >
                  <Coins size={15} aria-hidden="true" />
                  <span>
                    {checkoutMut.isPending
                      ? 'Đang thanh toán...'
                      : canAffordCart
                        ? `Xác nhận thanh toán (${cartTotalCoin} Xu)`
                        : 'Không đủ Xu để thanh toán'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main 2-Column Checkout Layout */}
      <div className={styles.topUpPageGrid}>
        {/* Left: 6 Packages + Payment Methods */}
        <div className={styles.topUpLeftCol}>
          <section className={styles.catalogSection} aria-label="Chọn gói Xu">
            <div className={styles.sectionHeadRow}>
              <h2 className={styles.sectionTitle}>1. Chọn gói Xu</h2>
              <span className={styles.comingSoonPill}>6 gói · Tặng thêm Xu thưởng</span>
            </div>

            <div className={styles.topUpPagePkgGrid}>
              {TOPUP_PACKAGES.map((pkg) => {
                const active = selectedPkgId === pkg.id
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedPkgId(pkg.id)}
                    className={`${styles.topUpCard} ${active ? styles.topUpCardActive : ''}`.trim()}
                    data-testid={`topup-pkg-${pkg.id}`}
                  >
                    {pkg.badge && <span className={styles.topUpPopularTag}>{pkg.badge}</span>}
                    <div className={styles.topUpCoinRow}>
                      <span
                        className={styles.topUpCoinIcon}
                        style={{ background: `${pkg.accent}1A`, color: pkg.accent }}
                        aria-hidden="true"
                      >
                        <Coins size={19} />
                      </span>
                      <div className={styles.topUpCoinVal}>
                        <strong>{pkg.coins.toLocaleString('vi-VN')} Xu</strong>
                        {pkg.bonusCoins > 0 ? (
                          <span className={styles.topUpBonus}>
                            <Sparkles size={10} aria-hidden="true" /> +{pkg.bonusCoins} Xu tặng
                          </span>
                        ) : (
                          <span className={styles.topUpNameSub}>Gói tiêu chuẩn</span>
                        )}
                      </div>
                    </div>
                    <div className={styles.topUpCardFoot}>
                      <span className={styles.topUpPkgName}>{pkg.name}</span>
                      <strong className={styles.topUpPrice}>{pkg.priceVnd}</strong>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          <section className={styles.catalogSection} aria-label="Chọn phương thức thanh toán">
            <div className={styles.sectionHeadRow}>
              <h2 className={styles.sectionTitle}>2. Phương thức thanh toán</h2>
            </div>

            <div className={styles.topUpMethodGrid} role="radiogroup" aria-label="Phương thức thanh toán">
              {PAYMENT_METHODS.map((m) => {
                const Icon =
                  m.id === 'vietqr'
                    ? QrCode
                    : m.id === 'vnpay'
                      ? CreditCard
                      : Wallet
                const active = paymentMethod === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPaymentMethod(m.id)}
                    className={`${styles.topUpMethodBtn} ${active ? styles.topUpMethodActive : ''}`.trim()}
                    data-testid={`topup-method-${m.id}`}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <div>
                      <strong>{m.label}</strong>
                      <span>{m.desc}</span>
                    </div>
                    {active && (
                      <CheckCircle2
                        size={16}
                        color="#F26B3A"
                        style={{ marginLeft: 'auto', flexShrink: 0 }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )
              })}
            </div>
          </section>
        </div>

        {/* Right: Sticky Order Summary */}
        <aside className={styles.topUpCheckoutCard} aria-label="Tóm tắt đơn hàng">
          <h2 className={styles.sectionTitle}>Tóm tắt đơn hàng</h2>

          <div className={styles.checkoutRowList}>
            <div className={styles.checkoutRow}>
              <span>Gói đã chọn</span>
              <strong>{selectedPkg.name}</strong>
            </div>
            <div className={styles.checkoutRow}>
              <span>Xu cơ bản</span>
              <strong>{selectedPkg.coins.toLocaleString('vi-VN')} Xu</strong>
            </div>
            <div className={styles.checkoutRow}>
              <span>Xu thưởng tặng thêm</span>
              <strong className={styles.txAmountEarned}>
                +{selectedPkg.bonusCoins.toLocaleString('vi-VN')} Xu
              </strong>
            </div>
            <div className={styles.checkoutRow}>
              <span>Phương thức</span>
              <strong>{activeMethod.label}</strong>
            </div>
          </div>

          <div className={styles.checkoutTotalBox}>
            <div>
              <span>Tổng Xu nhận được</span>
              <strong className={styles.checkoutTotalCoins}>
                {totalReceive.toLocaleString('vi-VN')} Xu
              </strong>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span>Thanh toán</span>
              <strong className={styles.checkoutTotalPrice}>{selectedPkg.priceVnd}</strong>
            </div>
          </div>

          <button
            type="button"
            className={styles.btnDisabledLocked}
            style={{ width: '100%' }}
            disabled
            data-testid="topup-confirm-disabled-btn"
          >
            <Lock size={14} aria-hidden="true" />
            <span>Thanh toán (Chờ Payment API)</span>
          </button>

          <div className={styles.checkoutSafeNote}>
            <ShieldCheck size={15} color="#168C78" aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>
              Giao diện đang ở chế độ xem trước an toàn. Thanh toán thật chỉ kích hoạt sau khi
              Backend hoàn tất tích hợp cổng thanh toán.
            </span>
          </div>
        </aside>
      </div>
    </div>
  )
}
