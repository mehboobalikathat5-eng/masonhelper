const MAX_INPUT_BYTES = 10 * 1024 * 1024 // 10 MB input guard
const MAX_DIMENSION = 1000
const OUTPUT_QUALITY = 0.8

export interface CompressedImage {
  blob: Blob
  contentType: 'image/webp' | 'image/jpeg'
  extension: 'webp' | 'jpg'
}

export async function compressImage(file: File): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('कृपया केवल तस्वीर (image) फ़ाइल चुनें। / Please select an image file.')
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('फ़ाइल बहुत बड़ी है (अधिकतम 10 MB)। / Image file is too large (max 10 MB).')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('तस्वीर लोड नहीं हो सकी। / Failed to load image.'))
      element.src = objectUrl
    })

    const longest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height)
    const scale = longest > MAX_DIMENSION ? MAX_DIMENSION / longest : 1
    const targetWidth = Math.max(1, Math.round((img.naturalWidth || img.width) * scale))
    const targetHeight = Math.max(1, Math.round((img.naturalHeight || img.height) * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('ब्राउज़र तस्वीर को प्रोसेस नहीं कर सका। / Browser could not process the image.')
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

    const webpBlob = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, 'image/webp', OUTPUT_QUALITY),
    )
    if (webpBlob && webpBlob.type === 'image/webp') {
      return { blob: webpBlob, contentType: 'image/webp', extension: 'webp' }
    }

    const jpegBlob = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, 'image/jpeg', OUTPUT_QUALITY),
    )
    if (jpegBlob) {
      return { blob: jpegBlob, contentType: 'image/jpeg', extension: 'jpg' }
    }

    throw new Error('तस्वीर compress नहीं हो सकी। / Could not compress image.')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
