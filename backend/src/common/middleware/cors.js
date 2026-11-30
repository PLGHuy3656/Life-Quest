const DEFAULT_DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173']

const parseAllowedOrigins = () => {
  const isProduction = process.env.NODE_ENV === 'production' || process.env.BUILD_MODE === 'production'
  const raw = process.env.CORS_ORIGINS

  if (!raw || !raw.trim()) {
    return isProduction ? [] : DEFAULT_DEV_ORIGINS
  }

  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item !== '*')
}

const corsMiddleware = (req, res, next) => {
  const origin = req.headers.origin

  if (!origin) {
    return next()
  }

  const allowedOrigins = parseAllowedOrigins()
  if (allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Credentials', 'true')
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    res.setHeader('Access-Control-Max-Age', '600')
  }

  if (req.method === 'OPTIONS') {
    return res.sendStatus(allowedOrigins.includes(origin) ? 204 : 403)
  }

  return next()
}

export default corsMiddleware
