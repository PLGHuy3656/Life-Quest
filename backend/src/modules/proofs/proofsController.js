import { StatusCodes } from 'http-status-codes'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { proofsService } from './proofsService.js'
import { proofsRepository } from './proofsRepository.js'
import ApiError from '../../common/errors/ApiError.js'

const uploadRoot = fileURLToPath(new URL('../../../uploads/', import.meta.url))
const imageExtensions = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif'
}

const hasValidImageSignature = (mimeType, buffer) => {
  if (mimeType === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  if (mimeType === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  if (mimeType === 'image/gif') return ['GIF87a', 'GIF89a'].includes(buffer.subarray(0, 6).toString())
  if (mimeType === 'image/webp') return buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP'
  if (mimeType === 'image/avif') return buffer.subarray(4, 8).toString() === 'ftyp' && ['avif', 'avis'].includes(buffer.subarray(8, 12).toString())
  return false
}

const serializeMedia = (media) => ({ ...media, sizeBytes: String(media.sizeBytes) })
const serializeProof = (proof) => ({
  ...proof,
  media: proof.media ? serializeMedia(proof.media) : proof.media
})

const uploadProofMedia = async (req, res, next) => {
  try {
    const mimeType = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase()
    const extension = imageExtensions[mimeType]
    const imageBuffer = req.body

    if (
      !extension ||
      !Buffer.isBuffer(imageBuffer) ||
      imageBuffer.length === 0 ||
      !hasValidImageSignature(mimeType, imageBuffer)
    ) {
      throw new ApiError(400, 'Upload một tệp ảnh hợp lệ trước khi tiếp tục', 'INVALID_MEDIA_UPLOAD')
    }

    if (imageBuffer.length > 8 * 1024 * 1024) {
      throw new ApiError(413, 'Ảnh không được vượt quá 8 MB', 'MEDIA_TOO_LARGE')
    }

    let requestedName = req.headers['x-file-name'] || 'proof'
    try {
      requestedName = decodeURIComponent(requestedName)
    } catch {
      requestedName = 'proof'
    }
    const originalName = path.basename(requestedName).slice(0, 255) || 'proof'
    const mediaCategory = req.headers['x-media-category'] || 'proofs'
    if (!['proofs', 'social-posts'].includes(mediaCategory)) {
      throw new ApiError(400, 'Danh mục lưu ảnh không hợp lệ', 'INVALID_MEDIA_CATEGORY')
    }
    const relativeDirectory = mediaCategory === 'social-posts'
      ? path.join('social', 'posts', req.user.id)
      : path.join('proofs', req.user.id)
    const storageKey = path.join(relativeDirectory, `${randomUUID()}${extension}`).replaceAll('\\', '/')
    const absolutePath = path.join(uploadRoot, storageKey)

    await mkdir(path.dirname(absolutePath), { recursive: true })
    await writeFile(absolutePath, imageBuffer, { flag: 'wx' })

    try {
      const media = await proofsRepository.createMedia({
        ownerUserId: req.user.id,
        storageKey,
        originalName,
        mimeType,
        sizeBytes: imageBuffer.length
      })

      return res.status(StatusCodes.CREATED).json({ success: true, data: serializeMedia(media) })
    } catch (error) {
      await unlink(absolutePath).catch(() => {})
      throw error
    }
  } catch (error) {
    next(error)
  }
}

const getProofMediaContent = async (req, res, next) => {
  try {
    const media = await proofsRepository.findMediaById(req.params.mediaId)
    if (!media || media.deletedAt) {
      throw new ApiError(404, 'Media not found', 'MEDIA_NOT_FOUND')
    }
    if (media.ownerUserId !== req.user.id) {
      throw new ApiError(403, 'You do not have permission to view this media', 'MEDIA_ACCESS_DENIED')
    }

    const absolutePath = path.resolve(uploadRoot, media.storageKey)
    if (!absolutePath.startsWith(path.resolve(uploadRoot) + path.sep)) {
      throw new ApiError(400, 'Invalid media path', 'INVALID_MEDIA_PATH')
    }
    const imageBuffer = await readFile(absolutePath)
    res.setHeader('Content-Type', media.mimeType)
    res.setHeader('Content-Length', imageBuffer.length)
    res.setHeader('Cache-Control', 'private, max-age=3600')
    return res.status(StatusCodes.OK).send(imageBuffer)
  } catch (error) {
    next(error)
  }
}

const deleteUploadedMedia = async (req, res, next) => {
  try {
    const media = await proofsRepository.findMediaById(req.params.mediaId)
    if (!media || media.deletedAt) {
      throw new ApiError(404, 'Media not found', 'MEDIA_NOT_FOUND')
    }
    if (media.ownerUserId !== req.user.id) {
      throw new ApiError(403, 'You do not have permission to delete this media', 'MEDIA_ACCESS_DENIED')
    }
    if (await proofsRepository.hasActiveMediaReferences(media.id)) {
      throw new ApiError(409, 'Media is already attached to content', 'MEDIA_IN_USE')
    }

    const absolutePath = path.resolve(uploadRoot, media.storageKey)
    if (!absolutePath.startsWith(path.resolve(uploadRoot) + path.sep)) {
      throw new ApiError(400, 'Invalid media path', 'INVALID_MEDIA_PATH')
    }
    await unlink(absolutePath).catch((error) => {
      if (error.code !== 'ENOENT') throw error
    })
    const deletedMedia = await proofsRepository.softDeleteMedia(media.id)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: { id: deletedMedia.id, deletedAt: deletedMedia.deletedAt }
    })
  } catch (error) {
    next(error)
  }
}

// Lấy danh sách Proof của một Execution
const getProofsByExecutionId = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { executionId } = req.params

    const proofs = await proofsService.getProofsByExecutionId(userId, executionId)

    return res.status(StatusCodes.OK).json({
      success: true,
      data: proofs.map(serializeProof)
    })
  } catch (error) {
    next(error)
  }
}

// Đính kèm Proof mới cho Execution
const createProof = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { executionId } = req.params
    const proofData = req.body

    const createdProof = await proofsService.createProof(userId, executionId, proofData)

    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: serializeProof(createdProof)
    })
  } catch (error) {
    next(error)
  }
}

// Xóa mềm Proof
const deleteProof = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { proofId } = req.params

    const result = await proofsService.deleteProof(userId, proofId)

    return res.status(StatusCodes.OK).json({
      success: true,
      data: {
        id: result.id,
        deletedAt: result.deletedAt,
        message: 'Proof deleted successfully'
      }
    })
  } catch (error) {
    next(error)
  }
}

// Chia sẻ hoặc cập nhật chế độ hiển thị Proof
const shareProof = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { proofId } = req.params
    const { visibility } = req.body

    const updatedProof = await proofsService.shareProof(userId, proofId, visibility)

    return res.status(StatusCodes.OK).json({
      success: true,
      data: serializeProof(updatedProof)
    })
  } catch (error) {
    next(error)
  }
}

export const proofsController = {
  uploadProofMedia,
  getProofMediaContent,
  deleteUploadedMedia,
  getProofsByExecutionId,
  createProof,
  deleteProof,
  shareProof
}
