import cvModule from '@techstark/opencv-js'

export const normalizeAreaName = (name) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase()

let openCvPromise

export function getOpenCv() {
  if (openCvPromise) return openCvPromise
  openCvPromise = (async () => {
    if (cvModule instanceof Promise) return cvModule
    if (cvModule.Mat) return cvModule

    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(
        () => reject(new Error('OpenCV is taking too long to start.')),
        20000,
      )
      cvModule.onRuntimeInitialized = () => {
        window.clearTimeout(timeout)
        resolve(cvModule)
      }
    })
  })()
  return openCvPromise
}

export function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Image could not be opened.'))
    image.src = source
  })
}

export function orderPoints(points) {
  const center = points.reduce(
    (total, point) => ({ x: total.x + point.x / 4, y: total.y + point.y / 4 }),
    { x: 0, y: 0 },
  )
  const clockwise = [...points].sort(
    (first, second) => (
      Math.atan2(first.y - center.y, first.x - center.x)
      - Math.atan2(second.y - center.y, second.x - center.x)
    ),
  )
  const topLeftIndex = clockwise.reduce(
    (bestIndex, point, index) => (
      point.x + point.y < clockwise[bestIndex].x + clockwise[bestIndex].y
        ? index
        : bestIndex
    ),
    0,
  )
  return [...clockwise.slice(topLeftIndex), ...clockwise.slice(0, topLeftIndex)]
}

export const distance = (first, second) => Math.hypot(second.x - first.x, second.y - first.y)

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value))

const smoothstep = (minimum, maximum, value) => {
  const normalized = clamp((value - minimum) / (maximum - minimum), 0, 1)
  return normalized * normalized * (3 - 2 * normalized)
}

/**
 * Transfers the room's broad light and shadow onto a warped tile layer.
 * The mask is feathered at the same time so the result does not look pasted on.
 */
export function blendTextureWithRoomLighting({ canvas, roomImage, maskImage, lighting = 1 }) {
  const width = canvas.width
  const height = canvas.height
  if (!width || !height) return

  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = width
  maskCanvas.height = height
  const maskContext = maskCanvas.getContext('2d', { willReadFrequently: true })
  maskContext.drawImage(maskImage, 0, 0, width, height)
  const maskPixels = maskContext.getImageData(0, 0, width, height)

  // Preserve partially selected pixels from soft masks instead of converting
  // every edge to a hard 0/1 cutout.
  for (let index = 0; index < maskPixels.data.length; index += 4) {
    const sourceAlpha = maskPixels.data[index + 3] / 255
    const maskValue = Math.max(
      maskPixels.data[index],
      maskPixels.data[index + 1],
      maskPixels.data[index + 2],
    ) / 255
    const coverage = smoothstep(0.32, 0.68, maskValue) * sourceAlpha
    maskPixels.data[index] = 255
    maskPixels.data[index + 1] = 255
    maskPixels.data[index + 2] = 255
    maskPixels.data[index + 3] = Math.round(coverage * 255)
  }
  maskContext.putImageData(maskPixels, 0, 0)

  const featheredMaskCanvas = document.createElement('canvas')
  featheredMaskCanvas.width = width
  featheredMaskCanvas.height = height
  const featheredMaskContext = featheredMaskCanvas.getContext('2d', { willReadFrequently: true })
  const featherRadius = clamp(Math.round(Math.min(width, height) * 0.002), 1, 4)
  featheredMaskContext.filter = `blur(${featherRadius}px)`
  featheredMaskContext.drawImage(maskCanvas, 0, 0)
  featheredMaskContext.filter = 'none'
  const featheredMask = featheredMaskContext.getImageData(0, 0, width, height)

  // A low-resolution copy removes furniture texture and image noise while
  // retaining the broad illumination gradient and cast shadows of the room.
  const lightingScale = Math.min(1, 320 / Math.max(width, height))
  const lightingSampleCanvas = document.createElement('canvas')
  lightingSampleCanvas.width = Math.max(1, Math.round(width * lightingScale))
  lightingSampleCanvas.height = Math.max(1, Math.round(height * lightingScale))
  const lightingSampleContext = lightingSampleCanvas.getContext('2d')
  lightingSampleContext.imageSmoothingEnabled = true
  lightingSampleContext.imageSmoothingQuality = 'high'
  lightingSampleContext.drawImage(
    roomImage,
    0,
    0,
    lightingSampleCanvas.width,
    lightingSampleCanvas.height,
  )

  const lightingCanvas = document.createElement('canvas')
  lightingCanvas.width = width
  lightingCanvas.height = height
  const lightingContext = lightingCanvas.getContext('2d', { willReadFrequently: true })
  lightingContext.imageSmoothingEnabled = true
  lightingContext.imageSmoothingQuality = 'high'
  lightingContext.drawImage(lightingSampleCanvas, 0, 0, width, height)
  const lightingPixels = lightingContext.getImageData(0, 0, width, height)

  let weightedLuminance = 0
  let totalWeight = 0
  for (let index = 0; index < lightingPixels.data.length; index += 16) {
    const coverage = featheredMask.data[index + 3] / 255
    if (coverage <= 0.05) continue
    const luminance = (
      lightingPixels.data[index] * 0.2126
      + lightingPixels.data[index + 1] * 0.7152
      + lightingPixels.data[index + 2] * 0.0722
    )
    weightedLuminance += luminance * coverage
    totalWeight += coverage
  }
  const averageLuminance = totalWeight ? weightedLuminance / totalWeight : 128

  const outputContext = canvas.getContext('2d', { willReadFrequently: true })
  const tilePixels = outputContext.getImageData(0, 0, width, height)
  for (let index = 0; index < tilePixels.data.length; index += 4) {
    const coverage = featheredMask.data[index + 3] / 255
    if (coverage <= 0 || tilePixels.data[index + 3] === 0) {
      tilePixels.data[index + 3] = 0
      continue
    }

    const roomRed = lightingPixels.data[index]
    const roomGreen = lightingPixels.data[index + 1]
    const roomBlue = lightingPixels.data[index + 2]
    const luminance = roomRed * 0.2126 + roomGreen * 0.7152 + roomBlue * 0.0722
    const illumination = clamp(1 + ((luminance - averageLuminance) / 255) * 0.9, 0.72, 1.28)

    // A restrained colour-temperature transfer helps warm/cool room lighting
    // affect the tile without replacing the product's actual colour.
    // Scale only the room's light and colour transfer. At 0, the product's
    // original colours remain intact; at 1, the existing blend is unchanged.
    tilePixels.data[index] = clamp(tilePixels.data[index] + ((tilePixels.data[index] * (illumination - 1)) + (roomRed - luminance) * 0.08) * lighting, 0, 255)
    tilePixels.data[index + 1] = clamp(tilePixels.data[index + 1] + ((tilePixels.data[index + 1] * (illumination - 1)) + (roomGreen - luminance) * 0.08) * lighting, 0, 255)
    tilePixels.data[index + 2] = clamp(tilePixels.data[index + 2] + ((tilePixels.data[index + 2] * (illumination - 1)) + (roomBlue - luminance) * 0.08) * lighting, 0, 255)
    tilePixels.data[index + 3] = Math.round(tilePixels.data[index + 3] * coverage * 0.96)
  }
  outputContext.putImageData(tilePixels, 0, 0)
}

export function colorizeMask(source) {
  return new Promise((resolve, reject) => {
    const maskImage = new Image()

    maskImage.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = maskImage.naturalWidth
        canvas.height = maskImage.naturalHeight
        const context = canvas.getContext('2d', { willReadFrequently: true })

        context.drawImage(maskImage, 0, 0, canvas.width, canvas.height)
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height)

        for (let index = 0; index < imageData.data.length; index += 4) {
          const isSelected = imageData.data[index] > 127
          imageData.data[index] = 239
          imageData.data[index + 1] = 68
          imageData.data[index + 2] = 68
          imageData.data[index + 3] = isSelected ? 92 : 0
        }

        context.putImageData(imageData, 0, 0)
        canvas.toBlob((blob) => {
          if (blob) resolve(blob)
          else reject(new Error('Mask overlay could not be created.'))
        }, 'image/png')
      } catch (error) {
        reject(error)
      }
    }

    maskImage.onerror = () => reject(new Error('Mask image could not be opened.'))
    maskImage.src = source
  })
}
