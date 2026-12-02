import prisma from '../../config/database.js'

/**
 * Authoritative Gate I H1/H2 Fox V2 Cosmetic Catalog (18 verified non-fixture items).
 *
 * - Strictly mapped to verified asset IDs and slots from `front-end/src/mascot/cosmetics/cosmeticContract.ts`.
 * - Technical slot-test fixtures (`slot_test_sneakers`, `slot_test_tail_ribbon`) are EXCLUDED.
 * - Proposed Coin prices are explicitly documented in `INT01H_SHOP_WARDROBE_REPORT.md`
 *   (scaled to Reward Policy V1: 10–30 Coin per completed Task/Habit).
 */
export const FOX_COSMETIC_SLOTS = new Set([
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

export const PERSONALIZATION_SLOTS = new Set([
  'PROFILE_FRAME',
  'PROFILE_TITLE',
  'CHAT_BACKGROUND',
  'CHAT_FRAME',
  'ALBUM_FRAME'
])

export const VALID_COSMETIC_SLOTS = new Set([
  ...FOX_COSMETIC_SLOTS,
  ...PERSONALIZATION_SLOTS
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
  },

  // =========================================================================
  // PROFILE AVATAR FRAMES (5 approved items from shopCatalog.ts)
  // =========================================================================
  {
    code: 'frame-forest-compass',
    name: 'Khung La Bàn Rừng Xanh',
    description: 'Viền xanh ngọc tĩnh kèm điểm nhấn vàng đồng nhẹ nhàng.',
    category: 'PROFILE_FRAME',
    equipSlot: 'PROFILE_FRAME',
    assetRef: 'ui/profile/frame-forest-compass',
    priceCoin: 150,
    requiredLevel: 1,
    metadata: { ringGradient: 'linear-gradient(135deg, #168C78 0%, #2EC4A6 55%, #D99B1E 100%)', accentHex: '#168C78', badgeGlyph: '✦' }
  },
  {
    code: 'frame-sunrise-trail',
    name: 'Khung Bình Minh Săn Quest',
    description: 'Tông cam ấm chuyển sắc lấy cảm hứng từ cung đường sáng sớm.',
    category: 'PROFILE_FRAME',
    equipSlot: 'PROFILE_FRAME',
    assetRef: 'ui/profile/frame-sunrise-trail',
    priceCoin: 220,
    requiredLevel: 1,
    metadata: { ringGradient: 'linear-gradient(135deg, #F26B3A 0%, #FFB057 55%, #FFE3A3 100%)', accentHex: '#F26B3A', badgeGlyph: '☀' }
  },
  {
    code: 'frame-navy-journal',
    name: 'Khung Bìa Sổ Nhật Ký',
    description: 'Viền xanh navy cổ điển với đường chỉ khâu kem tinh tế.',
    category: 'PROFILE_FRAME',
    equipSlot: 'PROFILE_FRAME',
    assetRef: 'ui/profile/frame-navy-journal',
    priceCoin: 260,
    requiredLevel: 1,
    metadata: { ringGradient: 'linear-gradient(135deg, #16324A 0%, #34628A 60%, #FBF7EF 100%)', accentHex: '#16324A', badgeGlyph: '❖' }
  },
  {
    code: 'frame-starlight-plum',
    name: 'Khung Đêm Sao Pháp Sư',
    description: 'Sắc tím mận tĩnh lặng điểm sao vàng cho hành trình học tập tối.',
    category: 'PROFILE_FRAME',
    equipSlot: 'PROFILE_FRAME',
    assetRef: 'ui/profile/frame-starlight-plum',
    priceCoin: 460,
    requiredLevel: 1,
    metadata: { ringGradient: 'linear-gradient(135deg, #4A3A5C 0%, #8668AD 55%, #F7C96B 100%)', accentHex: '#4A3A5C', badgeGlyph: '★' }
  },
  {
    code: 'frame-golden-lantern',
    name: 'Khung Đèn Lồng Mùa Xuân',
    description: 'Viền đỏ đất ấm và ánh kim sang trọng, không hoạt ảnh gây rối.',
    category: 'PROFILE_FRAME',
    equipSlot: 'PROFILE_FRAME',
    assetRef: 'ui/profile/frame-golden-lantern',
    priceCoin: 620,
    requiredLevel: 1,
    metadata: { ringGradient: 'linear-gradient(135deg, #8E4A30 0%, #F26B3A 50%, #F7C96B 100%)', accentHex: '#8E4A30', badgeGlyph: '✿' }
  },

  // =========================================================================
  // PROFILE DECORATIVE TITLES (5 approved items from shopCatalog.ts)
  // =========================================================================
  {
    code: 'title-maple-explorer',
    name: 'Nhà thám hiểm rừng phong',
    description: 'Danh hiệu trang trí hiển thị dưới tên trên trang cá nhân.',
    category: 'PROFILE_TITLE',
    equipSlot: 'PROFILE_TITLE',
    assetRef: 'ui/profile/title-maple-explorer',
    priceCoin: 140,
    requiredLevel: 1,
    metadata: { toneBg: '#FFF4E5', toneColor: '#8F4A07', isDecorative: true }
  },
  {
    code: 'title-dawn-runner',
    name: 'Người giữ nhịp bình minh',
    description: 'Tôn vinh thói quen khởi đầu ngày mới nhẹ nhàng cùng Fox.',
    category: 'PROFILE_TITLE',
    equipSlot: 'PROFILE_TITLE',
    assetRef: 'ui/profile/title-dawn-runner',
    priceCoin: 180,
    requiredLevel: 1,
    metadata: { toneBg: '#E6F6F2', toneColor: '#0E695A', isDecorative: true }
  },
  {
    code: 'title-quiet-scholar',
    name: 'Kẻ lữ hành lặng lẽ',
    description: 'Phong cách điềm tĩnh dành cho các phiên tập trung sâu.',
    category: 'PROFILE_TITLE',
    equipSlot: 'PROFILE_TITLE',
    assetRef: 'ui/profile/title-quiet-scholar',
    priceCoin: 260,
    requiredLevel: 1,
    metadata: { toneBg: '#EDF3F8', toneColor: '#16324A', isDecorative: true }
  },
  {
    code: 'title-story-collector',
    name: 'Người sưu tầm kỷ niệm',
    description: 'Dành cho những cuốn Sổ lưu niệm đầy ắp dấu chân hành trình.',
    category: 'PROFILE_TITLE',
    equipSlot: 'PROFILE_TITLE',
    assetRef: 'ui/profile/title-story-collector',
    priceCoin: 380,
    requiredLevel: 1,
    metadata: { toneBg: '#F4EEFA', toneColor: '#4A3A5C', isDecorative: true }
  },
  {
    code: 'title-golden-fox-ally',
    name: 'Tri kỷ của Fox V2',
    description: 'Danh hiệu trang trí đặc biệt (không thay thế huy hiệu thành tích).',
    category: 'PROFILE_TITLE',
    equipSlot: 'PROFILE_TITLE',
    assetRef: 'ui/profile/title-golden-fox-ally',
    priceCoin: 580,
    requiredLevel: 1,
    metadata: { toneBg: '#FFF1EB', toneColor: '#B84317', isDecorative: true }
  },

  // =========================================================================
  // MESSENGER CHAT BACKGROUNDS (2 approved items from shopCatalog.ts)
  // =========================================================================
  {
    code: 'p2-chat-bg-meadow',
    name: 'Nền Thảo Nguyên Hoàng Hôn',
    description: 'Hình nền trò chuyện dịu mắt đồng bộ tông ấm cùng bạn đồng hành.',
    category: 'CHAT_BACKGROUND',
    equipSlot: 'CHAT_BACKGROUND',
    assetRef: 'ui/messenger/chat-bg-meadow',
    priceCoin: 120,
    requiredLevel: 1,
    metadata: { subType: 'Hình nền khung chat', accentGradient: 'linear-gradient(135deg, #FFE8C8 0%, #F5A978 100%)', surfaceStyle: 'meadow' }
  },
  {
    code: 'p2-chat-bg-starlight',
    name: 'Nền Trại Đêm Lấp Lánh',
    description: 'Không gian trò chuyện ban đêm yên tĩnh bên ánh lửa trại Fox.',
    category: 'CHAT_BACKGROUND',
    equipSlot: 'CHAT_BACKGROUND',
    assetRef: 'ui/messenger/chat-bg-starlight',
    priceCoin: 140,
    requiredLevel: 1,
    metadata: { subType: 'Hình nền khung chat', accentGradient: 'linear-gradient(135deg, #1C3A54 0%, #3E6385 100%)', surfaceStyle: 'starlight' }
  },

  // =========================================================================
  // MESSENGER CHAT FRAMES / BUBBLE STYLES (2 approved items from shopCatalog.ts)
  // =========================================================================
  {
    code: 'p2-chat-bubble-paper',
    name: 'Bong Bóng Giấy Nhật Ký',
    description: 'Bo góc mềm kiểu giấy viết tay kèm viền chỉ mảnh tinh tế.',
    category: 'CHAT_FRAME',
    equipSlot: 'CHAT_FRAME',
    assetRef: 'ui/messenger/chat-bubble-paper',
    priceCoin: 100,
    requiredLevel: 1,
    metadata: { subType: 'Kiểu bong bóng chat', accentGradient: 'linear-gradient(135deg, #FBF7EF 0%, #E7DEC9 100%)', bubbleStyle: 'paper' }
  },
  {
    code: 'p2-chat-bubble-teal',
    name: 'Bong Bóng Ngọc Bích',
    description: 'Sắc xanh ngọc trong trẻo cho nhóm cùng chạy Quest.',
    category: 'CHAT_FRAME',
    equipSlot: 'CHAT_FRAME',
    assetRef: 'ui/messenger/chat-bubble-teal',
    priceCoin: 110,
    requiredLevel: 1,
    metadata: { subType: 'Kiểu bong bóng chat', accentGradient: 'linear-gradient(135deg, #C7EFE6 0%, #168C78 100%)', bubbleStyle: 'teal' }
  },

  // =========================================================================
  // ALBUM / MOMENT FRAMES (2 approved items from shopCatalog.ts)
  // =========================================================================
  {
    code: 'p2-album-frame-polaroid',
    name: 'Khung Polaroid Tem Bưu Chính',
    description: 'Đóng khung kỷ niệm kèm dấu tem hành trình cổ điển.',
    category: 'ALBUM_FRAME',
    equipSlot: 'ALBUM_FRAME',
    assetRef: 'ui/album/frame-polaroid',
    priceCoin: 120,
    requiredLevel: 1,
    metadata: { subType: 'Khung ảnh Album / Moment', accentGradient: 'linear-gradient(135deg, #FBF7EF 0%, #F2C9A0 100%)', frameStyle: 'polaroid' }
  },
  {
    code: 'p2-album-frame-botanical',
    name: 'Khung Lá Phong Mùa Thu',
    description: 'Viền lá ép khô thanh lịch cho trang sổ và bài đăng Moment.',
    category: 'ALBUM_FRAME',
    equipSlot: 'ALBUM_FRAME',
    assetRef: 'ui/album/frame-botanical',
    priceCoin: 130,
    requiredLevel: 1,
    metadata: { subType: 'Khung ảnh Album / Moment', accentGradient: 'linear-gradient(135deg, #FCE3D2 0%, #D47746 100%)', frameStyle: 'botanical' }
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
