import { MAX_IMAGE_BYTES } from '../../convex/limits'
import type { Id } from '../../convex/_generated/dataModel'

const MB = 1024 * 1024

const LONGEST_SIDE = 2000
const MAX_ORIGINAL_BYTES = 50 * MB

export async function preparePicture(file: File) {
  checkFile(file, MAX_ORIGINAL_BYTES, 'image/', 'picture')
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error('The picture could not be read')
  })
  const scale = Math.min(
    1,
    LONGEST_SIDE / Math.max(picture.width, picture.height),
  )
  const width = Math.round(picture.width * scale)
  const height = Math.round(picture.height * scale)
  if (scale === 1 && file.size <= MAX_IMAGE_BYTES)
    return { file, width, height }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')?.drawImage(picture, 0, 0, width, height)
  const small = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.84),
  )
  if (!small) throw new Error('The picture could not be made smaller')
  const smaller = new File([small], 'picture', { type: small.type })
  checkFile(smaller, MAX_IMAGE_BYTES, 'image/', 'picture')
  return { file: smaller, width, height }
}

export function readAudioSeconds(file: File) {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      if (!Number.isFinite(audio.duration) || audio.duration < 1) {
        reject(new Error('The song length could not be read'))
        return
      }
      resolve(Math.round(audio.duration))
    }
    audio.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('The song could not be read'))
    }
    audio.src = url
  })
}

export function checkFile(
  file: File,
  maxBytes: number,
  prefix: string,
  name: string,
) {
  if (file.size === 0) throw new Error(`The ${name} file is empty`)
  if (file.size > maxBytes) {
    throw new Error(
      `The ${name} is over the ${Math.round(maxBytes / MB)} MB limit`,
    )
  }
  if (!file.type.startsWith(prefix)) {
    throw new Error(`The ${name} file has the wrong type`)
  }
}

export async function sendFile(address: string, file: File) {
  const response = await fetch(address, {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!response.ok) throw new Error('The file could not be uploaded')
  const { storageId } = (await response.json()) as { storageId: string }
  return storageId as Id<'_storage'>
}
