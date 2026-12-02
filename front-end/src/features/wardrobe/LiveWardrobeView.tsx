import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Shirt, Sparkles, Store } from 'lucide-react'
import { shopApi, type LiveInventoryItem } from '@/services/api/shopApi'
import { CosmeticPreviewThumb } from './CosmeticPreviewThumb'
import { getCatalogItemById, SLOT_DISPLAY_LABELS } from './wardrobeCatalog'
import type { CosmeticItemId, CosmeticSlot } from '@/mascot/cosmetics/cosmeticContract'

const DISPLAY_SLOTS: CosmeticSlot[] = ['HEAD', 'FACE', 'BODY', 'BACK', 'HAND_RIGHT', 'FEET']

export function LiveWardrobeView() {
  const [inventory, setInventory] = useState<LiveInventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const loadInventory = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const items = await shopApi.getInventory()
      setInventory(items)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải Tủ đồ Fox.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadInventory()
  }, [loadInventory])

  const handleEquip = async (item: LiveInventoryItem) => {
    setBusyId(item.id)
    setNotice(null)
    setErrorMsg(null)
    try {
      await shopApi.equipItem(item.id)
      setNotice(`Đã trang bị "${item.rewardItem.name}" vào vị trí ${item.equipSlot}. Trạng thái đã được lưu trên máy chủ.`)
      await loadInventory()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể trang bị vật phẩm.')
    } finally {
      setBusyId(null)
    }
  }

  const handleUnequip = async (item: LiveInventoryItem) => {
    setBusyId(item.id)
    setNotice(null)
    setErrorMsg(null)
    try {
      await shopApi.unequipItem(item.id)
      setNotice(`Đã gỡ trang bị "${item.rewardItem.name}".`)
      await loadInventory()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gỡ trang bị.')
    } finally {
      setBusyId(null)
    }
  }

  const equippedBySlot = new Map<string, LiveInventoryItem>()
  for (const item of inventory) {
    if (item.isEquipped && item.equipSlot) {
      equippedBySlot.set(item.equipSlot, item)
    }
  }

  return (
    <div
      data-testid="live-wardrobe-hub"
      style={{
        maxWidth: 1100,
        margin: '0 auto',
        padding: '18px 20px 44px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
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
            <Shirt size={21} color="#f26b3a" /> Tủ đồ Fox đồng hành
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#5a6b7a' }}>
            Quản lý vật phẩm đã sở hữu và cấu hình trang bị lưu trên PostgreSQL. (Hợp nhất đồ họa Rive động thuộc giai đoạn INT-01K.)
          </p>
        </div>
        <Link
          to="/shop"
          data-testid="live-wardrobe-open-shop"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 14px',
            borderRadius: 12,
            border: 'none',
            background: '#f26b3a',
            color: '#ffffff',
            fontSize: 12.5,
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          <Store size={14} /> Mở Cửa hàng
        </Link>
      </section>

      {notice && (
        <div role="status" data-testid="live-wardrobe-notice" style={{ padding: '10px 14px', borderRadius: 12, background: '#e6f6f2', border: '1px solid #b5e4d8', color: '#115e52', fontSize: 13, fontWeight: 600 }}>
          {notice}
        </div>
      )}
      {errorMsg && (
        <div role="alert" style={{ padding: '10px 14px', borderRadius: 12, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13, fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {/* Equipped Loadout Summary */}
      <section
        data-testid="live-wardrobe-equipped-summary"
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
        <strong style={{ fontSize: 14.5, color: '#16324a' }}>Cấu hình đang trang bị trên Fox</strong>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
          {DISPLAY_SLOTS.map((slot) => {
            const eq = equippedBySlot.get(slot)
            const defaultLabel = slot === 'BACK' ? 'Balo mặc định' : 'Trống'
            return (
              <div
                key={slot}
                data-testid={`live-wardrobe-slot-${slot}`}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: eq ? '#e6f6f2' : '#faf6ee',
                  border: eq ? '1px solid #a8dfd1' : '1px solid #eadfce',
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, color: '#5a6b7a' }}>{SLOT_DISPLAY_LABELS[slot]}</div>
                <strong style={{ display: 'block', marginTop: 3, fontSize: 13, color: '#16324a' }}>
                  {eq ? eq.rewardItem.name : defaultLabel}
                </strong>
              </div>
            )
          })}
        </div>
      </section>

      {/* Owned Inventory */}
      <section
        data-testid="live-wardrobe-inventory-section"
        style={{
          background: '#fffdf9',
          border: '1px solid #eadfce',
          borderRadius: 18,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <strong style={{ fontSize: 15, color: '#16324a' }}>Kho đồ đã sở hữu ({inventory.length})</strong>

        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#667085', fontSize: 13 }}>Đang tải kho đồ...</div>
        ) : inventory.length === 0 ? (
          <div
            data-testid="live-wardrobe-empty"
            style={{
              padding: 28,
              borderRadius: 14,
              border: '1px dashed #dccfb9',
              background: '#fbf7ef',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Sparkles size={22} color="#8a99a8" />
            <strong style={{ color: '#16324a', fontSize: 14 }}>Bạn chưa sở hữu vật phẩm nào</strong>
            <span style={{ fontSize: 12.5, color: '#5a6b7a' }}>
              Hoàn thành nhiệm vụ để nhận Xu và ghé Cửa hàng chọn trang phục cho Fox nhé.
            </span>
          </div>
        ) : (
          <div
            data-testid="live-wardrobe-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: 14,
            }}
          >
            {inventory.map((item) => {
              const catalogMeta = getCatalogItemById(item.rewardItem.code as CosmeticItemId)
              const isBusy = busyId === item.id
              return (
                <article
                  key={item.id}
                  data-testid={`live-wardrobe-item-${item.rewardItem.code}`}
                  style={{
                    borderRadius: 16,
                    border: item.isEquipped ? '2px solid #168c78' : '1px solid #eadfce',
                    background: '#ffffff',
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ height: 96, borderRadius: 12, background: '#faf6ee', display: 'grid', placeItems: 'center' }}>
                    {catalogMeta ? <CosmeticPreviewThumb kind={catalogMeta.iconKind} palette={catalogMeta.palette} size={68} /> : <Shirt size={24} color="#f26b3a" />}
                  </div>
                  <div>
                    <strong style={{ display: 'block', fontSize: 13.5, color: '#16324a' }}>{item.rewardItem.name}</strong>
                    <span style={{ fontSize: 11.5, color: '#667085' }}>Vị trí: {item.equipSlot}</span>
                  </div>
                  {item.isEquipped ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      data-testid={`live-wardrobe-unequip-${item.rewardItem.code}`}
                      onClick={() => void handleUnequip(item)}
                      style={{
                        padding: '7px 10px',
                        borderRadius: 10,
                        border: '1px solid #d5e8e2',
                        background: '#e6f6f2',
                        color: '#115e52',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                      }}
                    >
                      <Check size={13} /> Đang mặc (Nhấn để gỡ)
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      data-testid={`live-wardrobe-equip-${item.rewardItem.code}`}
                      onClick={() => void handleEquip(item)}
                      style={{
                        padding: '7px 10px',
                        borderRadius: 10,
                        border: 'none',
                        background: '#16324a',
                        color: '#ffffff',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {isBusy ? 'Đang lưu...' : 'Trang bị cho Fox'}
                    </button>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
