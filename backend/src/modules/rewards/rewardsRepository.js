import prisma from '../../config/database.js'
import { randomUUID } from 'crypto'
import ApiError from '../../common/errors/ApiError.js'
import { acquireUserEconomyLock } from '../../common/locks/accountLocks.js'
import { VALID_COSMETIC_SLOTS } from './shopCatalogSeed.js'

const findActiveRewards = async ({ category } = {}) => {
  const where = {
    isActive: true
  }

  if (category) {
    where.category = category
  }

  return await prisma.rewardItem.findMany({
    where,
    include: {
      media: true
    },
    orderBy: [
      { requiredLevel: 'asc' },
      { priceCoin: 'asc' },
      { code: 'asc' }
    ]
  })
}

const findRewardById = async (rewardId) => {
  return await prisma.rewardItem.findUnique({
    where: { id: rewardId },
    include: { media: true }
  })
}

const findRewardByCode = async (code) => {
  return await prisma.rewardItem.findUnique({
    where: { code },
    include: { media: true }
  })
}

const findUserInventory = async (userId, { category, isEquipped } = {}) => {
  const where = { userId }

  if (category) {
    where.rewardItem = { category }
  }

  if (isEquipped !== undefined) {
    where.equippedAt = isEquipped ? { not: null } : null
  }

  return await prisma.userInventory.findMany({
    where,
    include: {
      rewardItem: {
        include: { media: true }
      }
    },
    orderBy: { purchasedAt: 'desc' }
  })
}

const findInventoryItemById = async (userId, itemId) => {
  return await prisma.userInventory.findFirst({
    where: { id: itemId, userId },
    include: {
      rewardItem: {
        include: { media: true }
      }
    }
  })
}

const findUserInventoryByRewardId = async (userId, rewardItemId, tx) => {
  const db = tx || prisma
  return await db.userInventory.findUnique({
    where: {
      userId_rewardItemId: { userId, rewardItemId }
    },
    include: {
      rewardItem: {
        include: { media: true }
      }
    }
  })
}

/**
 * Authoritative Atomic Shop Purchase (INT-01H):
 * - Acquires per-user economy advisory lock (`user_economy:<userId>`).
 * - Checks idempotencyKey inside the transaction to prevent double charging on retries.
 * - Re-reads RewardItem authoritative price & availability from DB (never trusts client price).
 * - Checks duplicate ownership, level requirement, and Coin balance INSIDE the lock.
 * - Executes conditional Coin debit (never allows negative balance).
 * - Creates auditable CoinTransaction (`COSMETIC_PURCHASE`) and `UserInventory` atomically.
 */
const purchaseRewardAtomic = async (userId, rewardId, { idempotencyKey = null } = {}) => {
  const normalizedKey =
    typeof idempotencyKey === 'string' && idempotencyKey.trim().length > 0
      ? `shop_purchase:${userId}:${idempotencyKey.trim().slice(0, 100)}`
      : `shop_purchase:${userId}:${rewardId}:${randomUUID()}`

  return await prisma.$transaction(async (tx) => {
    await acquireUserEconomyLock(tx, userId)

    // 1. Idempotency replay check (if caller provided a stable key)
    if (idempotencyKey && idempotencyKey.trim().length > 0) {
      const existingTx = await tx.coinTransaction.findUnique({
        where: { idempotencyKey: normalizedKey }
      })
      if (existingTx) {
        if (existingTx.userId !== userId) {
          throw new ApiError(409, 'Idempotency key conflict', 'IDEMPOTENCY_CONFLICT')
        }
        const existingInv = await findUserInventoryByRewardId(userId, existingTx.sourceId || rewardId, tx)
        const currentGam = await tx.userGamification.findUnique({ where: { userId } })
        return {
          inventoryItem: existingInv,
          newBalance: currentGam ? currentGam.coinBalance : BigInt(0),
          coinTransaction: existingTx,
          idempotentReplay: true
        }
      }
    }

    // 2. Load authoritative catalog item inside transaction
    const rewardItem = await tx.rewardItem.findUnique({
      where: { id: rewardId },
      include: { media: true }
    })
    if (!rewardItem || !rewardItem.isActive) {
      throw new ApiError(404, 'Reward item not found or unavailable', 'REWARD_NOT_FOUND')
    }
    if (!rewardItem.assetRef || !rewardItem.equipSlot || !VALID_COSMETIC_SLOTS.has(rewardItem.equipSlot)) {
      throw new ApiError(400, 'Reward item does not have a valid approved asset or equipment slot', 'INVALID_CATALOG_ITEM')
    }

    // 3. Duplicate ownership check inside transaction
    const existingOwnership = await tx.userInventory.findUnique({
      where: { userId_rewardItemId: { userId, rewardItemId: rewardItem.id } }
    })
    if (existingOwnership) {
      throw new ApiError(409, 'You already own this reward item', 'ALREADY_OWNED')
    }

    // 4. Load or initialize UserGamification inside transaction
    let gamification = await tx.userGamification.findUnique({ where: { userId } })
    if (!gamification) {
      gamification = await tx.userGamification.create({
        data: {
          userId,
          totalXp: BigInt(0),
          level: 1,
          coinBalance: BigInt(0)
        }
      })
    }

    // 5. Level & Balance checks inside lock
    if (gamification.level < rewardItem.requiredLevel) {
      throw new ApiError(400, `Requires level ${rewardItem.requiredLevel} to purchase this item`, 'INSUFFICIENT_LEVEL')
    }
    const priceCoin = BigInt(rewardItem.priceCoin)
    if (priceCoin < BigInt(0)) {
      throw new ApiError(400, 'Invalid authoritative item price', 'INVALID_PRICE')
    }
    if (gamification.coinBalance < priceCoin) {
      throw new ApiError(400, 'Insufficient coin balance to purchase this item', 'INSUFFICIENT_COINS')
    }

    // 6. Conditional atomic Coin debit (defense-in-depth against negative balance)
    const debitResult = await tx.userGamification.updateMany({
      where: {
        userId,
        coinBalance: { gte: priceCoin }
      },
      data: {
        coinBalance: { decrement: priceCoin }
      }
    })
    if (debitResult.count !== 1) {
      throw new ApiError(400, 'Insufficient coin balance to purchase this item', 'INSUFFICIENT_COINS')
    }
    const updatedGamification = await tx.userGamification.findUnique({ where: { userId } })

    // 7. Create auditable CoinTransaction (matches schema.prisma CoinTransaction contract)
    const coinTransaction = await tx.coinTransaction.create({
      data: {
        userId,
        amount: -priceCoin,
        transactionType: 'SPENT',
        sourceType: 'COSMETIC_PURCHASE',
        sourceId: rewardItem.id,
        idempotencyKey: normalizedKey,
        description: `Mua vật phẩm: ${rewardItem.name}`
      }
    })

    // 8. Create UserInventory ownership
    const inventoryItem = await tx.userInventory.create({
      data: {
        userId,
        rewardItemId: rewardItem.id,
        quantity: 1
      },
      include: {
        rewardItem: {
          include: { media: true }
        }
      }
    })

    return {
      inventoryItem,
      newBalance: updatedGamification.coinBalance,
      coinTransaction,
      idempotentReplay: false
    }
  })
}

/**
 * Atomic Equip (slot-exclusive):
 * - Validates ownership and valid equipment slot inside lock.
 * - Unequips only other items occupying the SAME `equipSlot` (not broad category!).
 */
const equipItemAtomic = async (userId, itemId) => {
  return await prisma.$transaction(async (tx) => {
    await acquireUserEconomyLock(tx, userId)

    const inventoryItem = await tx.userInventory.findFirst({
      where: { id: itemId, userId },
      include: { rewardItem: { include: { media: true } } }
    })
    if (!inventoryItem) {
      throw new ApiError(404, 'Item not found in inventory', 'INVENTORY_ITEM_NOT_FOUND')
    }

    const slot = inventoryItem.rewardItem.equipSlot
    if (!slot || !VALID_COSMETIC_SLOTS.has(slot)) {
      throw new ApiError(400, 'Item does not have a valid equipment slot', 'INVALID_EQUIPMENT_SLOT')
    }

    await tx.userInventory.updateMany({
      where: {
        userId,
        equippedAt: { not: null },
        rewardItem: { equipSlot: slot }
      },
      data: { equippedAt: null }
    })

    return await tx.userInventory.update({
      where: { id: inventoryItem.id },
      data: { equippedAt: new Date() },
      include: {
        rewardItem: { include: { media: true } }
      }
    })
  })
}

const unequipItemAtomic = async (userId, itemId) => {
  return await prisma.$transaction(async (tx) => {
    await acquireUserEconomyLock(tx, userId)

    const inventoryItem = await tx.userInventory.findFirst({
      where: { id: itemId, userId },
      include: { rewardItem: { include: { media: true } } }
    })
    if (!inventoryItem) {
      throw new ApiError(404, 'Item not found in inventory', 'INVENTORY_ITEM_NOT_FOUND')
    }
    if (!inventoryItem.equippedAt) {
      throw new ApiError(400, 'Item is not currently equipped', 'ITEM_NOT_EQUIPPED')
    }

    return await tx.userInventory.update({
      where: { id: inventoryItem.id },
      data: { equippedAt: null },
      include: {
        rewardItem: { include: { media: true } }
      }
    })
  })
}

/**
 * Atomic Wardrobe Loadout Save:
 * Accepts `{ [slot]: itemCodeOrInventoryId | null }`.
 * Validates every requested slot & ownership before mutating.
 */
const saveLoadoutAtomic = async (userId, slotsMap) => {
  return await prisma.$transaction(async (tx) => {
    await acquireUserEconomyLock(tx, userId)

    const owned = await tx.userInventory.findMany({
      where: { userId },
      include: { rewardItem: { include: { media: true } } }
    })
    const ownedByCode = new Map(owned.map((i) => [i.rewardItem.code, i]))
    const ownedById = new Map(owned.map((i) => [i.id, i]))

    const targetIdsToEquip = new Set()
    for (const [slot, value] of Object.entries(slotsMap || {})) {
      if (!VALID_COSMETIC_SLOTS.has(slot)) {
        throw new ApiError(400, `Unsupported equipment slot: ${slot}`, 'INVALID_EQUIPMENT_SLOT')
      }
      if (value === null || value === '') continue
      const match = ownedByCode.get(value) || ownedById.get(value)
      if (!match) {
        throw new ApiError(403, `You do not own cosmetic item: ${value}`, 'ITEM_NOT_OWNED')
      }
      if (match.rewardItem.equipSlot !== slot) {
        throw new ApiError(400, `Item ${match.rewardItem.code} cannot be equipped in slot ${slot}`, 'SLOT_MISMATCH')
      }
      targetIdsToEquip.add(match.id)
    }

    await tx.userInventory.updateMany({
      where: { userId, equippedAt: { not: null } },
      data: { equippedAt: null }
    })

    const now = new Date()
    for (const invId of targetIdsToEquip) {
      await tx.userInventory.update({
        where: { id: invId },
        data: { equippedAt: now }
      })
    }

    return await tx.userInventory.findMany({
      where: { userId, equippedAt: { not: null } },
      include: { rewardItem: { include: { media: true } } },
      orderBy: { equippedAt: 'desc' }
    })
  })
}

const findEquippedCosmeticsForUser = async (userId) => {
  return await prisma.userInventory.findMany({
    where: { userId, equippedAt: { not: null } },
    include: { rewardItem: true },
    orderBy: { equippedAt: 'desc' }
  })
}

/**
 * Atomic All-Or-Nothing Multi-Item Coin Checkout (MERGE-04A-UAT-R1):
 * - Acquires `user_economy:<userId>` advisory lock.
 * - Checks idempotencyKey inside the lock to prevent duplicate charges on retries.
 * - Loads authoritative RewardItem rows by ID or code (never trusts client prices/totals).
 * - Rejects if ANY item is invalid, unavailable, already owned, or if totalCoin > coinBalance.
 * - Debits total Coin atomically and creates CoinTransaction + UserInventory rows together.
 */
const checkoutRewardsAtomic = async (userId, itemIdentifiers, { idempotencyKey = null } = {}) => {
  const uniqueInputs = [...new Set((itemIdentifiers || []).map((v) => String(v).trim()).filter(Boolean))]
  if (uniqueInputs.length === 0) {
    throw new ApiError(400, 'Checkout requires at least one item', 'EMPTY_CHECKOUT')
  }
  const normalizedKey =
    typeof idempotencyKey === 'string' && idempotencyKey.trim().length > 0
      ? `shop_checkout:${userId}:${idempotencyKey.trim().slice(0, 100)}`
      : `shop_checkout:${userId}:${randomUUID()}`

  return await prisma.$transaction(async (tx) => {
    await acquireUserEconomyLock(tx, userId)

    if (idempotencyKey && idempotencyKey.trim().length > 0) {
      const existingTx = await tx.coinTransaction.findUnique({ where: { idempotencyKey: normalizedKey } })
      if (existingTx) {
        if (existingTx.userId !== userId) {
          throw new ApiError(409, 'Idempotency key conflict', 'IDEMPOTENCY_CONFLICT')
        }
        const currentGam = await tx.userGamification.findUnique({ where: { userId } })
        const allInv = await tx.userInventory.findMany({
          where: { userId },
          include: { rewardItem: { include: { media: true } } },
          orderBy: { purchasedAt: 'desc' }
        })
        return {
          inventoryItems: allInv,
          totalCharged: Math.abs(Number(existingTx.amount)),
          newBalance: currentGam ? currentGam.coinBalance : BigInt(0),
          coinTransaction: existingTx,
          idempotentReplay: true
        }
      }
    }

    const foundItems = await tx.rewardItem.findMany({
      where: {
        OR: [
          { id: { in: uniqueInputs.filter((v) => /^[0-9a-f-]{36}$/i.test(v)) } },
          { code: { in: uniqueInputs } }
        ]
      },
      include: { media: true }
    })

    if (foundItems.length !== uniqueInputs.length) {
      throw new ApiError(404, 'One or more requested items were not found', 'REWARD_NOT_FOUND')
    }

    let totalCost = BigInt(0)
    let maxRequiredLevel = 1
    for (const item of foundItems) {
      if (!item.isActive) {
        throw new ApiError(404, `Item ${item.name} is currently unavailable`, 'REWARD_NOT_FOUND')
      }
      if (!item.assetRef || !item.equipSlot || !VALID_COSMETIC_SLOTS.has(item.equipSlot)) {
        throw new ApiError(400, `Item ${item.code} does not have a valid approved slot`, 'INVALID_CATALOG_ITEM')
      }
      totalCost += BigInt(item.priceCoin)
      if (item.requiredLevel > maxRequiredLevel) maxRequiredLevel = item.requiredLevel
    }

    const existingOwned = await tx.userInventory.findMany({
      where: { userId, rewardItemId: { in: foundItems.map((i) => i.id) } },
      include: { rewardItem: true }
    })
    if (existingOwned.length > 0) {
      throw new ApiError(409, `You already own: ${existingOwned.map((o) => o.rewardItem.name).join(', ')}`, 'ALREADY_OWNED')
    }

    let gamification = await tx.userGamification.findUnique({ where: { userId } })
    if (!gamification) {
      gamification = await tx.userGamification.create({
        data: { userId, totalXp: BigInt(0), level: 1, coinBalance: BigInt(0) }
      })
    }
    if (gamification.level < maxRequiredLevel) {
      throw new ApiError(400, `Requires level ${maxRequiredLevel} to complete checkout`, 'INSUFFICIENT_LEVEL')
    }
    if (gamification.coinBalance < totalCost) {
      throw new ApiError(400, 'Insufficient coin balance for checkout', 'INSUFFICIENT_COINS')
    }

    const debit = await tx.userGamification.updateMany({
      where: { userId, coinBalance: { gte: totalCost } },
      data: { coinBalance: { decrement: totalCost } }
    })
    if (debit.count !== 1) {
      throw new ApiError(400, 'Insufficient coin balance for checkout', 'INSUFFICIENT_COINS')
    }
    const updatedGam = await tx.userGamification.findUnique({ where: { userId } })

    const coinTransaction = await tx.coinTransaction.create({
      data: {
        userId,
        amount: -totalCost,
        transactionType: 'SPENT',
        sourceType: 'COSMETIC_PURCHASE',
        sourceId: foundItems[0].id,
        idempotencyKey: normalizedKey,
        description:
          foundItems.length === 1
            ? `Mua vật phẩm: ${foundItems[0].name}`
            : `Thanh toán đơn hàng (${foundItems.length} vật phẩm): ${foundItems.map((i) => i.name).join(', ')}`
      }
    })

    const createdItems = []
    for (const item of foundItems) {
      const inv = await tx.userInventory.create({
        data: { userId, rewardItemId: item.id, quantity: 1 },
        include: { rewardItem: { include: { media: true } } }
      })
      createdItems.push(inv)
    }

    return {
      inventoryItems: createdItems,
      totalCharged: Number(totalCost),
      newBalance: updatedGam.coinBalance,
      coinTransaction,
      idempotentReplay: false
    }
  })
}

export const rewardsRepository = {
  findActiveRewards,
  findRewardById,
  findRewardByCode,
  findUserInventory,
  findInventoryItemById,
  findUserInventoryByRewardId,
  purchaseRewardAtomic,
  checkoutRewardsAtomic,
  equipItemAtomic,
  unequipItemAtomic,
  saveLoadoutAtomic,
  findEquippedCosmeticsForUser
}
