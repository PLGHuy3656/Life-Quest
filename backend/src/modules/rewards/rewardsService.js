import { rewardsRepository } from './rewardsRepository.js'
import { ensureShopCatalogSeeded } from './shopCatalogSeed.js'
import { gamificationRepository } from '../gamification/gamificationRepository.js'
import { achievementsService } from '../achievements/achievementsService.js'
import eventBus from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'
import ApiError from '../../common/errors/ApiError.js'

const formatRewardItem = (item, ownershipMap = null) => {
  if (!item) return null
  const ownedInv = ownershipMap ? ownershipMap.get(item.id) || null : null
  return {
    id: item.id,
    code: item.code,
    name: item.name,
    description: item.description,
    category: item.category,
    equipSlot: item.equipSlot ?? null,
    assetRef: item.assetRef ?? null,
    priceCoin: item.priceCoin !== undefined ? Number(item.priceCoin) : 0,
    requiredLevel: item.requiredLevel ?? 1,
    metadata: item.metadata ?? null,
    isActive: Boolean(item.isActive),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    ...(ownershipMap
      ? {
        owned: Boolean(ownedInv),
        equipped: Boolean(ownedInv?.equippedAt),
        inventoryItemId: ownedInv?.id ?? null
      }
      : {})
  }
}

const formatInventoryItem = (inv) => {
  if (!inv) return null
  return {
    id: inv.id,
    userId: inv.userId,
    rewardItemId: inv.rewardItemId,
    quantity: inv.quantity,
    purchasedAt: inv.purchasedAt,
    equippedAt: inv.equippedAt,
    isEquipped: inv.equippedAt !== null,
    equipSlot: inv.rewardItem?.equipSlot ?? null,
    rewardItem: formatRewardItem(inv.rewardItem)
  }
}

const getRewards = async (userId, { category } = {}) => {
  await ensureShopCatalogSeeded()
  const [rewards, inventory] = await Promise.all([
    rewardsRepository.findActiveRewards({ category }),
    userId ? rewardsRepository.findUserInventory(userId) : Promise.resolve([])
  ])
  const ownershipMap = userId ? new Map(inventory.map((inv) => [inv.rewardItemId, inv])) : null
  return rewards.map((item) => formatRewardItem(item, ownershipMap))
}

const getRewardById = async (userId, rewardId) => {
  await ensureShopCatalogSeeded()
  const reward = await rewardsRepository.findRewardById(rewardId)
  if (!reward || !reward.isActive) {
    throw new ApiError(404, 'Reward item not found', 'REWARD_NOT_FOUND')
  }
  const ownedInv = userId ? await rewardsRepository.findUserInventoryByRewardId(userId, rewardId) : null
  const ownershipMap = userId ? new Map(ownedInv ? [[rewardId, ownedInv]] : []) : null
  return formatRewardItem(reward, ownershipMap)
}

const purchaseReward = async (userId, rewardId, { idempotencyKey = null } = {}) => {
  await ensureShopCatalogSeeded()

  const { inventoryItem, newBalance, coinTransaction, idempotentReplay } =
    await rewardsRepository.purchaseRewardAtomic(userId, rewardId, { idempotencyKey })

  const formattedItem = formatInventoryItem(inventoryItem)

  if (!idempotentReplay) {
    eventBus.emit(EVENT_TYPES.COSMETIC_PURCHASED, {
      userId,
      rewardItemId: inventoryItem.rewardItemId,
      itemCode: inventoryItem.rewardItem.code,
      itemName: inventoryItem.rewardItem.name,
      equipSlot: inventoryItem.rewardItem.equipSlot,
      priceCoin: Number(inventoryItem.rewardItem.priceCoin),
      coinTransactionId: coinTransaction.id,
      newBalance: Number(newBalance)
    })

    // Evaluate Wardrobe achievement (0 XP / 0 Coin conservative policy)
    await achievementsService.evaluateAchievementsForUser(userId).catch(() => {})
  }

  return {
    inventoryItem: formattedItem,
    newBalance: Number(newBalance),
    coinTransactionId: coinTransaction.id,
    idempotentReplay
  }
}

const getPurchaseHistory = async (userId, query = {}) => {
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20))
  const skip = (page - 1) * limit
  const sourceType = typeof query.sourceType === 'string' && query.sourceType.trim() ? query.sourceType.trim() : undefined

  const { transactions, total } = await gamificationRepository.findCoinTransactions(userId, {
    skip,
    take: limit,
    sourceType
  })

  return {
    items: transactions.map((t) => ({
      id: t.id,
      amount: Number(t.amount),
      transactionType: t.transactionType,
      sourceType: t.sourceType,
      sourceId: t.sourceId,
      description: t.description,
      createdAt: t.createdAt
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  }
}

const getInventory = async (userId, filter = {}) => {
  await ensureShopCatalogSeeded()
  const items = await rewardsRepository.findUserInventory(userId, filter)
  return items.map(formatInventoryItem)
}

const equipItem = async (userId, itemId) => {
  const updated = await rewardsRepository.equipItemAtomic(userId, itemId)
  eventBus.emit(EVENT_TYPES.COSMETIC_EQUIPPED, {
    userId,
    inventoryItemId: updated.id,
    rewardItemId: updated.rewardItemId,
    itemCode: updated.rewardItem.code,
    equipSlot: updated.rewardItem.equipSlot
  })
  return formatInventoryItem(updated)
}

const unequipItem = async (userId, itemId) => {
  const updated = await rewardsRepository.unequipItemAtomic(userId, itemId)
  eventBus.emit(EVENT_TYPES.COSMETIC_UNEQUIPPED, {
    userId,
    inventoryItemId: updated.id,
    rewardItemId: updated.rewardItemId,
    itemCode: updated.rewardItem.code,
    equipSlot: updated.rewardItem.equipSlot
  })
  return formatInventoryItem(updated)
}

const saveWardrobeLoadout = async (userId, slotsMap) => {
  await ensureShopCatalogSeeded()
  const equippedRows = await rewardsRepository.saveLoadoutAtomic(userId, slotsMap)
  const equippedBySlot = {}
  for (const row of equippedRows) {
    if (row.rewardItem?.equipSlot) {
      equippedBySlot[row.rewardItem.equipSlot] = row.rewardItem.code
    }
  }
  eventBus.emit(EVENT_TYPES.COSMETIC_EQUIPPED, {
    userId,
    loadout: equippedBySlot
  })
  return {
    equipped: equippedRows.map(formatInventoryItem),
    equippedBySlot
  }
}

/**
 * Safe public/friend allowlist projection of equipped cosmetics ONLY.
 * Never exposes Coin balance, full inventory, or purchase history.
 */
const getEquippedCosmeticsForUser = async (userId) => {
  const rows = await rewardsRepository.findEquippedCosmeticsForUser(userId)
  const bySlot = {}
  const items = rows.map((row) => {
    if (row.rewardItem?.equipSlot) {
      bySlot[row.rewardItem.equipSlot] = row.rewardItem.code
    }
    return {
      slot: row.rewardItem.equipSlot,
      code: row.rewardItem.code,
      name: row.rewardItem.name,
      category: row.rewardItem.category,
      assetRef: row.rewardItem.assetRef,
      equippedAt: row.equippedAt
    }
  })
  return { items, bySlot }
}

const checkoutRewards = async (userId, itemIds, { idempotencyKey = null } = {}) => {
  await ensureShopCatalogSeeded()

  const { inventoryItems, totalCharged, newBalance, coinTransaction, idempotentReplay } =
    await rewardsRepository.checkoutRewardsAtomic(userId, itemIds, { idempotencyKey })

  const formattedItems = inventoryItems.map(formatInventoryItem)

  if (!idempotentReplay) {
    for (const inv of inventoryItems) {
      eventBus.emit(EVENT_TYPES.COSMETIC_PURCHASED, {
        userId,
        rewardItemId: inv.rewardItemId,
        itemCode: inv.rewardItem.code,
        itemName: inv.rewardItem.name,
        equipSlot: inv.rewardItem.equipSlot,
        priceCoin: Number(inv.rewardItem.priceCoin),
        coinTransactionId: coinTransaction.id,
        newBalance: Number(newBalance)
      })
    }
    await achievementsService.evaluateAchievementsForUser(userId).catch(() => {})
  }

  return {
    inventoryItems: formattedItems,
    totalCharged,
    newBalance: Number(newBalance),
    coinTransactionId: coinTransaction.id,
    idempotentReplay
  }
}

export const rewardsService = {
  getRewards,
  getRewardById,
  purchaseReward,
  checkoutRewards,
  getPurchaseHistory,
  getInventory,
  equipItem,
  unequipItem,
  saveWardrobeLoadout,
  getEquippedCosmeticsForUser
}
