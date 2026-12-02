import { useState } from 'react'
import { usePrivatePhoto } from '@/hooks/usePrivatePhoto'
import styles from './PrivateAvatar.module.css'

interface AvatarFaceProps {
  initials: string
  src?: string | null
  imageClassName?: string
  alt?: string
}

export function AvatarFace({ src, initials, imageClassName, alt = '' }: AvatarFaceProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (!src || failedSrc === src) return <>{initials}</>
  return <img src={src} alt={alt} className={imageClassName ?? styles.photo} onError={() => setFailedSrc(src)} />
}

export function PrivateAvatar({ pointer, ...face }: Omit<AvatarFaceProps, 'src'> & { pointer?: string | null }) {
  return <AvatarFace {...face} src={usePrivatePhoto(pointer)} />
}
