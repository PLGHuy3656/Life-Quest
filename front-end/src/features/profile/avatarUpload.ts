export const MAX_AVATAR_FILE_BYTES = 5 * 1024 * 1024 // 5 MB
export const ACCEPTED_AVATAR_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const

const TARGET_SIZE_PX = 320

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Không thể đọc tệp ảnh đã chọn.'))
      }
    }
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'))
    reader.readAsDataURL(file)
  })
}

function cropAndCompressSquare(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = TARGET_SIZE_PX
        canvas.height = TARGET_SIZE_PX
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(dataUrl)
          return
        }
        const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height)
        const sx = Math.max(0, ((img.naturalWidth || img.width) - side) / 2)
        const sy = Math.max(0, ((img.naturalHeight || img.height) - side) / 2)
        ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_SIZE_PX, TARGET_SIZE_PX)
        const compressed = canvas.toDataURL('image/jpeg', 0.86)
        resolve(compressed && compressed.startsWith('data:image/') ? compressed : dataUrl)
      } catch {
        resolve(dataUrl)
      }
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })
}

/**
 * Validates, center-crops to 320x320, and compresses a user-selected avatar image
 * into a lightweight data URL safe for local preview persistence.
 */
export async function processCustomAvatarFile(file: File): Promise<string> {
  if (
    !ACCEPTED_AVATAR_MIME_TYPES.includes(
      file.type as (typeof ACCEPTED_AVATAR_MIME_TYPES)[number]
    )
  ) {
    throw new Error('Chỉ hỗ trợ ảnh định dạng JPG, PNG, WebP hoặc GIF.')
  }
  if (file.size > MAX_AVATAR_FILE_BYTES) {
    throw new Error('Ảnh đại diện tối đa 5 MB. Vui lòng chọn ảnh nhỏ hơn.')
  }
  const rawDataUrl = await readFileAsDataUrl(file)
  // Preserve animated GIFs directly if small enough; compress static photos to square JPEG
  if (file.type === 'image/gif') {
    return rawDataUrl
  }
  return cropAndCompressSquare(rawDataUrl)
}
