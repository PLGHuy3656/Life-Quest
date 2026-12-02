import { useCallback, useEffect, useState } from 'react'

const CART_STORAGE_KEY = 'lq_shop_coin_cart_v1'
const CART_EVENT = 'lq-shop-cart-changed'

function readCart(): string[] {
  try {
    const raw = window.sessionStorage.getItem(CART_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return Array.from(new Set(parsed.filter((x): x is string => typeof x === 'string' && x.length > 0)))
  } catch {
    return []
  }
}

function writeCart(ids: string[]) {
  try {
    const deduped = Array.from(new Set(ids))
    window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(deduped))
    window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: deduped }))
  } catch {
    // ignore storage errors
  }
}

export function useShopCart() {
  const [itemIds, setItemIds] = useState<string[]>(() => readCart())

  useEffect(() => {
    const sync = () => setItemIds(readCart())
    window.addEventListener(CART_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(CART_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const toggleItem = useCallback((rewardId: string) => {
    const current = readCart()
    const next = current.includes(rewardId)
      ? current.filter((id) => id !== rewardId)
      : [...current, rewardId]
    writeCart(next)
    setItemIds(next)
  }, [])

  const removeItem = useCallback((rewardId: string) => {
    const next = readCart().filter((id) => id !== rewardId)
    writeCart(next)
    setItemIds(next)
  }, [])

  const clearCart = useCallback(() => {
    writeCart([])
    setItemIds([])
  }, [])

  return { itemIds, toggleItem, removeItem, clearCart }
}
