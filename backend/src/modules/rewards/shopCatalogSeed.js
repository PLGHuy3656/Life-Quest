import prisma from '../../config/database.js'

/**
 * Authoritative Gate I H1/H2 Fox V2 Cosmetic Catalog (18 verified non-fixture items).
 *
 * - Strictly mapped to verified asset IDs and slots from `front-end/src/mascot/cosmetics/cosmeticContract.ts`.
 * - Technical slot-test fixtures (`slot_test_sneakers`, `slot_test_tail_ribbon`) are EXCLUDED.
 * - Proposed Coin prices are explicitly documented in `INT01H_SHOP_WARDROBE_REPORT.md`
 *   (scaled to Reward Policy V1: 10–30 Coin per completed Task/Habit).
 */
export const VALID_COSMETIC_SLOTS = new Set([
  'HEAD',
  'FACE',
  'NECK',
  'BODY',
  'BACK',
  'HAND_LEFT',
  'HAND_RIGHT',
  'FEET',
  'TAIL'
])

export const GATE_I_SHOP_CATALOG = [
  // HEAD (6 items)
  {
    code: 'student_cap',
    name: 'Mũ lưỡi trai Học sinh',
    description: 'Mũ lưỡi trai gắn khớp ATT_HAT phong cách học sinh năng động.',
    category: 'HAT',
    equipSlot: 'HEAD',
    assetRef: 'models/cosmetics/h1/student_cap.glb',
    priceCoin: 80,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_student', gate: 'H1', iconKind: 'cap' }
  },
  {
    code: 'sports_headband',
    name: 'Băng đô Thể thao',
    description: 'Băng đô gắn khớp HEAD gọn gàng dưới tai cáo cho các buổi luyện tập.',
    category: 'HAT',
    equipSlot: 'HEAD',
    assetRef: 'models/cosmetics/h1/sports_headband.glb',
    priceCoin: 60,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_sports', gate: 'H1', iconKind: 'headband' }
  },
  {
    code: 'explorer_hat',
    name: 'Mũ Safari Thám hiểm',
    description: 'Mũ Safari vành rộng sẵn sàng cho những chặng Quest đường dài.',
    category: 'HAT',
    equipSlot: 'HEAD',
    assetRef: 'models/cosmetics/h2/explorer_hat.glb',
    priceCoin: 120,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_explorer', gate: 'H2', iconKind: 'safari' }
  },
  {
    code: 'mage_hat',
    name: 'Mũ Chóp Pháp sư',
    description: 'Mũ chóp tím đính sao vàng dành cho hành trình tập trung sâu.',
    category: 'HAT',
    equipSlot: 'HEAD',
    assetRef: 'models/cosmetics/h2/mage_hat.glb',
    priceCoin: 150,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_mage', gate: 'H2', iconKind: 'mage_hat' }
  },
  {
    code: 'ninja_headband',
    name: 'Băng trán Ninja',
    description: 'Đai xanh đậm kèm mảnh thép biểu tượng kỷ luật bền bỉ.',
    category: 'HAT',
    equipSlot: 'HEAD',
    assetRef: 'models/cosmetics/h2/ninja_headband.glb',
    priceCoin: 110,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_ninja', gate: 'H2', iconKind: 'ninja_band' }
  },
  {
    code: 'tet_khan_dong',
    name: 'Khăn đóng Tết',
    description: 'Khăn đóng đỏ son viền nhũ vàng mang sắc xuân Việt Nam.',
    category: 'HAT',
    equipSlot: 'HEAD',
    assetRef: 'models/cosmetics/h2/tet_khan_dong.glb',
    priceCoin: 160,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_tet', gate: 'H2', iconKind: 'khan_dong' }
  },

  // FACE (1 item)
  {
    code: 'student_glasses',
    name: 'Kính tròn Học sinh',
    description: 'Gọng kính thanh lịch gắn khớp ATT_GLASSES cho giờ học tập trung.',
    category: 'ACCESSORY',
    equipSlot: 'FACE',
    assetRef: 'models/cosmetics/h1/student_glasses.glb',
    priceCoin: 70,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_student', gate: 'H1', iconKind: 'glasses' }
  },

  // BODY (4 items)
  {
    code: 'simple_jacket',
    name: 'Áo khoác Học sinh',
    description: 'Áo khoác xanh navy năng động theo khung xương thân Fox V2.',
    category: 'OUTFIT',
    equipSlot: 'BODY',
    assetRef: 'models/cosmetics/h1/simple_jacket.glb',
    priceCoin: 140,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_student', gate: 'H1', iconKind: 'jacket' }
  },
  {
    code: 'sports_jersey',
    name: 'Áo đấu Thể thao',
    description: 'Áo đấu thoáng nhẹ cho các chuỗi thói quen vận động mỗi ngày.',
    category: 'OUTFIT',
    equipSlot: 'BODY',
    assetRef: 'models/cosmetics/h2/sports_jersey.glb',
    priceCoin: 140,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_sports', gate: 'H2', iconKind: 'jersey' }
  },
  {
    code: 'ninja_gi',
    name: 'Võ phục Ninja',
    description: 'Trang phục ẩn mình tinh gọn dành cho chiến binh kỷ luật.',
    category: 'OUTFIT',
    equipSlot: 'BODY',
    assetRef: 'models/cosmetics/h2/ninja_gi.glb',
    priceCoin: 180,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_ninja', gate: 'H2', iconKind: 'ninja_gi' }
  },
  {
    code: 'tet_ao_dai',
    name: 'Áo dài Tết',
    description: 'Áo dài truyền thống đỏ vàng cho dịp đặc biệt cùng Fox đồng hành.',
    category: 'OUTFIT',
    equipSlot: 'BODY',
    assetRef: 'models/cosmetics/h2/tet_ao_dai.glb',
    priceCoin: 200,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_tet', gate: 'H2', iconKind: 'ao_dai' }
  },

  // BACK (3 items)
  {
    code: 'explorer_backpack',
    name: 'Balo Thám hiểm',
    description: 'Balo thám hiểm kèm bình nước và huy hiệu thay thế balo mặc định.',
    category: 'BACKPACK',
    equipSlot: 'BACK',
    assetRef: 'models/cosmetics/h1/explorer_backpack.glb',
    priceCoin: 130,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_explorer', gate: 'H1', iconKind: 'backpack', replacesDefault: 'default_backpack' }
  },
  {
    code: 'mage_capelet',
    name: 'Áo choàng Pháp sư',
    description: 'Áo choàng vai viền ánh vàng thay thế balo mặc định.',
    category: 'BACKPACK',
    equipSlot: 'BACK',
    assetRef: 'models/cosmetics/h2/mage_capelet.glb',
    priceCoin: 160,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_mage', gate: 'H2', iconKind: 'capelet', replacesDefault: 'default_backpack' }
  },
  {
    code: 'ninja_scroll',
    name: 'Cuộn bí kíp Ninja',
    description: 'Cuộn bí kíp đeo lưng gắn khớp ATT_BACKPACK thay thế balo mặc định.',
    category: 'BACKPACK',
    equipSlot: 'BACK',
    assetRef: 'models/cosmetics/h2/ninja_scroll.glb',
    priceCoin: 150,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_ninja', gate: 'H2', iconKind: 'scroll', replacesDefault: 'default_backpack' }
  },

  // HAND_RIGHT (3 items)
  {
    code: 'explorer_magnifier',
    name: 'Kính lúp Thám hiểm',
    description: 'Kính lúp cầm tay phải giúp Fox khám phá mọi chi tiết hành trình.',
    category: 'ACCESSORY',
    equipSlot: 'HAND_RIGHT',
    assetRef: 'models/cosmetics/h1/explorer_magnifier.glb',
    priceCoin: 90,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_explorer', gate: 'H1', iconKind: 'magnifier' }
  },
  {
    code: 'mage_wand',
    name: 'Đũa phép Sao vàng',
    description: 'Đũa phép ánh sao cầm tay phải đồng bộ cùng bộ Pháp sư.',
    category: 'ACCESSORY',
    equipSlot: 'HAND_RIGHT',
    assetRef: 'models/cosmetics/h2/mage_wand.glb',
    priceCoin: 120,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_mage', gate: 'H2', iconKind: 'wand' }
  },
  {
    code: 'tet_lixi',
    name: 'Bao lì xì Tết',
    description: 'Bao lì xì may mắn cầm tay phải mang năng lượng tích cực.',
    category: 'ACCESSORY',
    equipSlot: 'HAND_RIGHT',
    assetRef: 'models/cosmetics/h2/tet_lixi.glb',
    priceCoin: 90,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_tet', gate: 'H2', iconKind: 'lixi' }
  },

  // FEET (1 item)
  {
    code: 'sports_sneakers',
    name: 'Giày Thể thao',
    description: 'Đôi giày thể thao năng động gắn khớp chân Fox V2.',
    category: 'ACCESSORY',
    equipSlot: 'FEET',
    assetRef: 'models/cosmetics/h2/sports_sneakers.glb',
    priceCoin: 100,
    requiredLevel: 1,
    metadata: { outfitThemeId: 'outfit_sports', gate: 'H2', iconKind: 'sneakers' }
  }
]

let catalogSeededPromise = null

/**
 * Idempotently ensures the 18 verified Gate I Fox V2 cosmetics exist in `RewardItem`.
 * Never modifies existing user inventories or Coin balances.
 */
export async function ensureShopCatalogSeeded(db = prisma) {
  if (db === prisma && catalogSeededPromise) {
    return await catalogSeededPromise
  }
  const run = async () => {
    for (const item of GATE_I_SHOP_CATALOG) {
      await db.rewardItem.upsert({
        where: { code: item.code },
        create: {
          code: item.code,
          name: item.name,
          description: item.description,
          category: item.category,
          equipSlot: item.equipSlot,
          assetRef: item.assetRef,
          priceCoin: BigInt(item.priceCoin),
          requiredLevel: item.requiredLevel,
          metadata: item.metadata,
          isActive: true
        },
        update: {
          name: item.name,
          description: item.description,
          category: item.category,
          equipSlot: item.equipSlot,
          assetRef: item.assetRef,
          metadata: item.metadata
        }
      })
    }
  }
  if (db === prisma) {
    catalogSeededPromise = run().catch((err) => {
      catalogSeededPromise = null
      throw err
    })
    return await catalogSeededPromise
  }
  return await run()
}

export function resetShopCatalogSeedCache() {
  catalogSeededPromise = null
}
