import multer from 'multer'
import ApiError from '../../common/errors/ApiError.js'

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only image/jpeg, image/png, and image/webp are allowed', 'INVALID_FILE_TYPE'))
    }
    return cb(null, true)
  }
})

const handleUploadMiddleware = (req, res, next) => {
  const middleware = upload.fields([
    { name: 'file', maxCount: 1 },
    { name: 'image', maxCount: 1 }
  ])

  middleware(req, res, (err) => {
    if (!err) {
      req.file = req.files?.file?.[0] || req.files?.image?.[0] || null
      return next()
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'File size must not exceed 5MB', 'FILE_TOO_LARGE'))
      }
      return next(new ApiError(400, err.message, 'UPLOAD_ERROR'))
    }
    return next(err)
  })
}

export const mediaValidation = {
  handleUploadMiddleware
}
