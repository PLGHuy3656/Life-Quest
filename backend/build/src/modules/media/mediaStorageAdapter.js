// Adapts VKhamNguyen's LOCAL media adapter from 7cdcc43512e417b2e5a262852233359d76f67534.
import { constants } from 'node:fs';
import { mkdir, open, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import ApiError from "../../common/errors/ApiError.js";
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const PRIVATE_PROVIDER = 'LOCAL_PRIVATE_V1';
export const UUID_PATTERN = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const uuid = UUID_PATTERN.source.slice(1, -1);
const storageKeyPattern = new RegExp(`^(?:avatars|messages|proofs/${uuid}|social/${uuid})/${uuid}\\.jpg$`, 'i');
const formats = new Map([['image/jpeg', 'jpeg'], ['image/png', 'png'], ['image/webp', 'webp']]);
const storageRoot = path.resolve(process.env.MEDIA_STORAGE_ROOT || 'storage/media');
let activeDecodes = 0;
export const avatarPath = id => `/api/v1/media/${id}`;
export const isManagedAvatar = value => typeof value === 'string' && value.startsWith('/api/v1/media/') && UUID_PATTERN.test(value.slice('/api/v1/media/'.length));
export const normalizePhoto = async (bytes, mime, avatar) => {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > MAX_PHOTO_BYTES || !formats.has(mime)) {
    throw new ApiError(415, 'Choose a JPEG, PNG or WebP image up to 8 MB', 'MEDIA_TYPE_UNSUPPORTED');
  }
  if (activeDecodes >= 2) throw new ApiError(503, 'Photo processing is busy; please retry', 'MEDIA_BUSY');
  activeDecodes += 1;
  try {
    const image = sharp(bytes, {
      limitInputPixels: 20_000_000,
      failOn: 'warning'
    });
    const metadata = await image.metadata();
    if (metadata.format !== formats.get(mime) || (metadata.pages ?? 1) !== 1) {
      throw new Error('Invalid photo');
    }
    const oriented = image.rotate().flatten({
      background: '#f5f3ee'
    });
    const scaled = avatar ? oriented.resize(320, 320, {
      fit: 'cover'
    }) : oriented.resize(2400, 2400, {
      fit: 'inside',
      withoutEnlargement: true
    });
    return await scaled.jpeg({
      quality: 85
    }).toBuffer({
      resolveWithObject: true
    });
  } catch {
    throw new ApiError(422, 'Photo bytes do not match a valid image of the declared type', 'MEDIA_INVALID_IMAGE');
  } finally {
    activeDecodes -= 1;
  }
};
const filePath = key => {
  if (typeof key !== 'string' || !storageKeyPattern.test(key)) {
    throw new ApiError(404, 'Photo unavailable', 'MEDIA_NOT_FOUND');
  }
  return path.join(storageRoot, key);
};
export const makeStorageKey = executionId => `${executionId ? `proofs/${executionId}` : 'avatars'}/${randomUUID()}.jpg`;
export const makeMessageStorageKey = () => `messages/${randomUUID()}.jpg`;
export const makeSocialStorageKey = userId => `social/${userId}/${randomUUID()}.jpg`;
export const storePhoto = async (key, data) => {
  const target = filePath(key);
  await mkdir(path.dirname(target), {
    recursive: true,
    mode: 0o700
  });
  await writeFile(target, data, {
    flag: 'wx',
    mode: 0o600,
    flush: true
  });
};
export const removeUnreferencedFile = key => unlink(filePath(key));
export const readStoredPhoto = async (media, readBytes = false) => {
  if (media?.storageProvider !== PRIVATE_PROVIDER || media.status !== 'READY' || media.deletedAt || media.mimeType !== 'image/jpeg' || !storageKeyPattern.test(media.storageKey)) return null;
  let file;
  try {
    file = await open(filePath(media.storageKey), constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
    const stat = await file.stat();
    if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_PHOTO_BYTES || BigInt(stat.size) !== media.sizeBytes) return null;
    return readBytes ? await file.readFile() : true;
  } catch (error) {
    if (['ENOENT', 'ELOOP', 'ENOTDIR'].includes(error.code)) return null;
    throw error;
  } finally {
    await file?.close();
  }
};