import { useEffect, useRef, useState } from 'react'
import { ToastContainer, toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

import ActivityButton from './ActivityButton'
import Brand from './Brand'
import CompareSlider from './CompareSlider'
import { DEFAULT_GROUT_SETTING, DEFAULT_TEXTURE_ADJUSTMENT, MAX_SURFACE_AREAS, SURFACE_TYPES } from './flowData'
import { blendTextureWithRoomLighting, colorizeMask, distance, getOpenCv, loadImage, normalizeAreaName, orderPoints } from './flowUtils'
import Icon from './Icon'
import GroutSettingsModal from './GroutSettingsModal'
import PointsPanel from './PointsPanel'
import ProductsPanel from './ProductsPanel'



export default function Workspace({ room, onChangeRoom }) {
  const roomImageRef = useRef(null)
  const workspaceViewportRef = useRef(null)
  const panStartRef = useRef(null)
  const suppressRoomClickRef = useRef(false)
  const tileCanvasRef = useRef(null)
  const dragPointRef = useRef(null)
  const pointEditingSnapshotRef = useRef(null)
  const roomFileRef = useRef(null)
  const maskRequestRef = useRef(null)
  const maskObjectUrlsRef = useRef(new Set())
  const textureAdjustmentTimersRef = useRef({})
  const textureAdjustmentsByAreaRef = useRef({})
  const bulkTextureTimerRef = useRef(null)
  const bulkTextureVersionRef = useRef(0)
  const bulkTextureQueueRef = useRef(Promise.resolve())
  const applyRequestRef = useRef(0)
  const applyVersionByAreaRef = useRef({})
  const [panel, setPanel] = useState('points')
  const [areas, setAreas] = useState([])
  const [activeAreaId, setActiveAreaId] = useState(null)
  const [selectedAreaIds, setSelectedAreaIds] = useState([])
  const [bulkProductAreaIds, setBulkProductAreaIds] = useState(null)
  const [isBulkApplying, setIsBulkApplying] = useState(false)
  const [multiSelectMode, setMultiSelectMode] = useState(false)
  const [maskStates, setMaskStates] = useState({})
  const [pointsByArea, setPointsByArea] = useState({})
  const [confirmedPointsByArea, setConfirmedPointsByArea] = useState({})
  const [roomImageSize, setRoomImageSize] = useState({ width: 3, height: 2 })
  const [workspaceViewportSize, setWorkspaceViewportSize] = useState({ width: 0, height: 0 })
  const [zoomPercent, setZoomPercent] = useState(null)
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [isAddingArea, setIsAddingArea] = useState(false)
  const [pointMode, setPointMode] = useState(false)
  const [pointsEditorAreaId, setPointsEditorAreaId] = useState(null)
  const [pendingArea, setPendingArea] = useState(null)
  const [draftName, setDraftName] = useState('Area 01')
  const [draftType, setDraftType] = useState(SURFACE_TYPES[0].value)
  const [selectedProductsByArea, setSelectedProductsByArea] = useState({})
  const [appliedPreviewsByArea, setAppliedPreviewsByArea] = useState({})
  const [textureAdjustmentsByArea, setTextureAdjustmentsByArea] = useState({})
  const [groutSettingsByArea, setGroutSettingsByArea] = useState({})
  const [applyingProduct, setApplyingProduct] = useState(null)
  const [isApplying, setIsApplying] = useState(false)
  const [applyError, setApplyError] = useState('')
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const [compareMode, setCompareMode] = useState(false)
  const [comparePosition, setComparePosition] = useState(50)
  const [groutModalOpen, setGroutModalOpen] = useState(false)

  useEffect(() => () => {
    maskRequestRef.current?.controller.abort()
    Object.values(textureAdjustmentTimersRef.current).forEach((timer) => window.clearTimeout(timer))
    window.clearTimeout(bulkTextureTimerRef.current)
    bulkTextureVersionRef.current += 1
    maskObjectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  useEffect(() => {
    textureAdjustmentsByAreaRef.current = textureAdjustmentsByArea
  }, [textureAdjustmentsByArea])

  useEffect(() => {
    const viewport = workspaceViewportRef.current
    if (!viewport) return undefined
    const observer = new ResizeObserver(([entry]) => {
      setWorkspaceViewportSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      })
    })
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [])

  const changeRoom = () => {
    if (room.workspaceObjectUrl) URL.revokeObjectURL(room.src)
    onChangeRoom()
  }

  const getRoomFile = async () => {
    if (room.file) return room.file
    if (!roomFileRef.current) {
      roomFileRef.current = fetch(room.src).then(async (response) => {
        if (!response.ok) throw new Error('Room image could not be prepared for the mask API.')
        const blob = await response.blob()
        return new File([blob], `${room.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'room'}.jpg`, {
          type: blob.type || 'image/jpeg',
        })
      })
    }
    return roomFileRef.current
  }

  const trackMaskUrl = (blob) => {
    const url = URL.createObjectURL(blob)
    maskObjectUrlsRef.current.add(url)
    return url
  }

  const requestMaskForArea = async (area) => {
    const currentRequest = maskRequestRef.current
    if (currentRequest?.areaId === area.id) return
    currentRequest?.controller.abort()
    if (maskStates[area.id]?.status === 'success') return

    const controller = new AbortController()
    maskRequestRef.current = { areaId: area.id, controller }
    setMaskStates((current) => ({
      ...current,
      [area.id]: { status: 'loading', url: '', error: '' },
    }))

    try {
      const image = roomImageRef.current
      if (!image?.naturalWidth || !image?.naturalHeight) {
        throw new Error('Room image is not ready yet.')
      }

      const x = Math.max(0, Math.min(image.naturalWidth - 1, Math.floor((area.x / 100) * image.naturalWidth)))
      const y = Math.max(0, Math.min(image.naturalHeight - 1, Math.floor((area.y / 100) * image.naturalHeight)))
      const imageFile = await getRoomFile()
      const formData = new FormData()
      formData.append('image', imageFile)
      formData.append('x', String(x))
      formData.append('y', String(y))

      const response = await fetch(import.meta.env.VITE_MASK_API_URL || '/api/mask', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      })

      if (!response.ok) {
        let message = `Mask API error (${response.status})`
        try {
          const body = await response.json()
          message = body.detail || body.message || message
        } catch {
          // Keep the status-based error when the response is not JSON.
        }
        throw new Error(message)
      }

      const contentType = response.headers.get('content-type') || ''
      let overlayUrl = ''
      let maskSource = ''

      if (contentType.includes('application/json')) {
        const data = await response.json()
        const imageUrl = data.mask_url || data.image_url || data.url
        maskSource = data.mask
          ? (data.mask.startsWith('data:') ? data.mask : `data:image/png;base64,${data.mask}`)
          : imageUrl

        if (!maskSource) throw new Error('Mask API did not return a mask image.')

        try {
          const overlayBlob = await colorizeMask(maskSource)
          overlayUrl = trackMaskUrl(overlayBlob)
        } catch (overlayError) {
          if (!imageUrl) throw overlayError
          overlayUrl = imageUrl
        }
      } else {
        const maskBlob = await response.blob()
        const rawMaskUrl = trackMaskUrl(maskBlob)
        maskSource = rawMaskUrl
        try {
          const overlayBlob = await colorizeMask(rawMaskUrl)
          overlayUrl = trackMaskUrl(overlayBlob)
        } catch {
          overlayUrl = rawMaskUrl
        }
      }

      setMaskStates((current) => ({
        ...current,
        [area.id]: { status: 'success', url: overlayUrl, maskSource, error: '', x, y },
      }))
    } catch (requestError) {
      if (requestError.name === 'AbortError') {
        setMaskStates((current) => ({
          ...current,
          [area.id]: { status: 'idle', url: '', error: '' },
        }))
        return
      }
      setMaskStates((current) => ({
        ...current,
        [area.id]: { status: 'error', url: '', error: requestError.message || 'Mask could not be created.' },
      }))
    } finally {
      if (maskRequestRef.current?.controller === controller) maskRequestRef.current = null
    }
  }

  const clearWorkingCanvas = () => {
    const canvas = tileCanvasRef.current
    if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
    setApplyError('')
  }

  const clearAreaProduct = (areaId) => {
    if (!areaId) return
    setCompareMode(false)
    setGroutModalOpen(false)
    window.clearTimeout(textureAdjustmentTimersRef.current[areaId])
    delete textureAdjustmentTimersRef.current[areaId]
    applyVersionByAreaRef.current[areaId] = (applyVersionByAreaRef.current[areaId] || 0) + 1
    setSelectedProductsByArea((current) => {
      const next = { ...current }
      delete next[areaId]
      return next
    })
    setAppliedPreviewsByArea((current) => {
      const next = { ...current }
      delete next[areaId]
      return next
    })
    setTextureAdjustmentsByArea((current) => {
      const next = { ...current }
      delete next[areaId]
      return next
    })
    setGroutSettingsByArea((current) => {
      const next = { ...current }
      delete next[areaId]
      return next
    })
  }

  const getPerspectivePoint = (clientX, clientY, allowOutside = false) => {
    const image = roomImageRef.current
    if (!image) return null
    const bounds = image.getBoundingClientRect()
    const isOutside = (
      clientX < bounds.left
      || clientX > bounds.right
      || clientY < bounds.top
      || clientY > bounds.bottom
    )
    if (isOutside && !allowOutside) return null

    const rawLeft = (clientX - bounds.left) / bounds.width
    const rawTop = (clientY - bounds.top) / bounds.height
    const left = allowOutside ? Math.max(-0.5, Math.min(1.5, rawLeft)) : rawLeft
    const top = allowOutside ? Math.max(-0.5, Math.min(1.5, rawTop)) : rawTop
    return {
      x: Math.round(left * image.naturalWidth),
      y: Math.round(top * image.naturalHeight),
      left: left * 100,
      top: top * 100,
    }
  }

  const toggleMultiSelectMode = () => {
    setSelectedAreaIds([])
    setMultiSelectMode(!multiSelectMode)
  }

  const selectArea = (area) => {
    clearWorkingCanvas()
    pointEditingSnapshotRef.current = null
    setBulkProductAreaIds(null)
    setPointMode(false)
    setPointsEditorAreaId(null)
    setPanel('points')
    setActiveAreaId(area.id)
    requestMaskForArea(area)
  }

  const clearAreaSelection = () => {
    clearWorkingCanvas()
    pointEditingSnapshotRef.current = null
    setBulkProductAreaIds(null)
    setSelectedAreaIds([])
    setActiveAreaId(null)
    setPointMode(false)
    setPointsEditorAreaId(null)
    setPanel('points')
  }

  const openPerspectiveTransform = (area) => {
    const areaId = area.id
    if (maskStates[areaId]?.status !== 'success') return
    clearWorkingCanvas()
    pointEditingSnapshotRef.current = {
      areaId,
      points: [...(pointsByArea[areaId] || [])],
      confirmed: Boolean(confirmedPointsByArea[areaId]),
    }
    setActiveAreaId(areaId)
    setPanel('points')
    setPointMode((pointsByArea[areaId] || []).length < 4)
    setPointsEditorAreaId(areaId)
  }

  const confirmAreaPoints = (areaId) => {
    if (activeAreaId !== areaId || (pointsByArea[areaId] || []).length !== 4) return
    const snapshot = pointEditingSnapshotRef.current
    if (snapshot?.areaId === areaId && JSON.stringify(snapshot.points) !== JSON.stringify(pointsByArea[areaId])) {
      clearAreaProduct(areaId)
    }
    pointEditingSnapshotRef.current = null
    setConfirmedPointsByArea((current) => ({ ...current, [areaId]: true }))
    setPointMode(false)
    setPointsEditorAreaId(null)
  }

  const cancelPointEditing = () => {
    const snapshot = pointEditingSnapshotRef.current
    if (snapshot?.confirmed) {
      setPointsByArea((current) => ({ ...current, [snapshot.areaId]: snapshot.points }))
      setConfirmedPointsByArea((current) => ({ ...current, [snapshot.areaId]: snapshot.confirmed }))
    }
    pointEditingSnapshotRef.current = null
    setPointMode(false)
    setPointsEditorAreaId(null)
  }

  const resetPoints = (area) => {
    const areaId = area?.id || activeAreaId
    if (!areaId || pointsEditorAreaId !== areaId) return
    clearWorkingCanvas()
    clearAreaProduct(areaId)
    pointEditingSnapshotRef.current = null
    setPointsByArea((current) => ({ ...current, [areaId]: [] }))
    setConfirmedPointsByArea((current) => ({ ...current, [areaId]: false }))
    setPointMode(true)
  }

  const openProductsForArea = (area) => {
    if (maskStates[area.id]?.status !== 'success' || (pointsByArea[area.id] || []).length !== 4 || !confirmedPointsByArea[area.id]) return
    window.clearTimeout(textureAdjustmentTimersRef.current[area.id])
    delete textureAdjustmentTimersRef.current[area.id]
    clearWorkingCanvas()
    setBulkProductAreaIds(null)
    setActiveAreaId(area.id)
    setPointMode(false)
    setPointsEditorAreaId(null)
    setPanel('products')
  }

  const openProductsForSelectedAreas = () => {
    if (!multiSelectMode || selectedAreaIds.length === 0) return
    const selectedAreas = selectedAreaIds.map((id) => areas.find((area) => area.id === id)).filter(Boolean)
    const incompleteAreas = selectedAreas.filter((area) => (
      (pointsByArea[area.id] || []).length !== 4 || !confirmedPointsByArea[area.id]
    ))
    if (incompleteAreas.length) {
      toast.warning('Complete Perspective Transform for all areas first (4 points and Done).');
      return
    }
    const unreadyAreas = selectedAreas.filter((area) => maskStates[area.id]?.status !== 'success')
    if (unreadyAreas.length) {
      toast.info(`Surface masks are not ready for ${unreadyAreas.map((area) => area.name).join(', ')}.`)
      return
    }
    if (!selectedAreas.length) return
    setBulkProductAreaIds(selectedAreas.map((area) => area.id))
    setApplyError('')
    setPointMode(false)
    setPointsEditorAreaId(null)
    setPanel('products')
  }

  const deleteAreas = (areaIds) => {
    const idsToDelete = new Set(areaIds.filter((id) => areas.some((area) => area.id === id)))
    if (!idsToDelete.size) return
    const remainingAreas = areas.filter((area) => !idsToDelete.has(area.id))
    setSelectedAreaIds((current) => current.filter((id) => !idsToDelete.has(id)))
    if (idsToDelete.has(maskRequestRef.current?.areaId)) {
      maskRequestRef.current.controller.abort()
      maskRequestRef.current = null
    }
    idsToDelete.forEach((areaId) => {
      const maskState = maskStates[areaId]
      const urlsToRelease = [maskState?.url, maskState?.maskSource]
      urlsToRelease.forEach((url) => {
        if (url && maskObjectUrlsRef.current.has(url)) {
          URL.revokeObjectURL(url)
          maskObjectUrlsRef.current.delete(url)
        }
      })
      clearAreaProduct(areaId)
    })
    setAreas(remainingAreas)
    setMaskStates((current) => {
      const next = { ...current }
      idsToDelete.forEach((id) => { delete next[id] })
      return next
    })
    setPointsByArea((current) => {
      const next = { ...current }
      idsToDelete.forEach((id) => { delete next[id] })
      return next
    })
    setConfirmedPointsByArea((current) => {
      const next = { ...current }
      idsToDelete.forEach((id) => { delete next[id] })
      return next
    })
    if (idsToDelete.has(pointEditingSnapshotRef.current?.areaId)) pointEditingSnapshotRef.current = null
    if (idsToDelete.has(pointsEditorAreaId)) {
      setPointsEditorAreaId(null)
      setPointMode(false)
    }
    if (idsToDelete.has(activeAreaId)) {
      const previousIndex = areas.findIndex((area) => area.id === activeAreaId)
      const nextArea = remainingAreas[Math.min(previousIndex, remainingAreas.length - 1)]
      if (nextArea) selectArea(nextArea)
      else clearAreaSelection()
    }
  }

  const deleteArea = (areaId) => deleteAreas([areaId])
  const deleteSelectedAreas = () => deleteAreas(selectedAreaIds)

  const updateArea = (areaId, updates) => {
    setAreas((current) => current.map((area) => (
      area.id === areaId
        ? { ...area, name: updates.name, type: updates.type }
        : area
    )))
  }

  const reorderArea = (sourceAreaId, targetAreaId, position = 'before') => {
    if (!sourceAreaId || !targetAreaId || sourceAreaId === targetAreaId) return
    setAreas((current) => {
      const sourceArea = current.find((area) => area.id === sourceAreaId)
      if (!sourceArea || !current.some((area) => area.id === targetAreaId)) return current

      const reordered = current.filter((area) => area.id !== sourceAreaId)
      const targetIndex = reordered.findIndex((area) => area.id === targetAreaId)
      const insertIndex = targetIndex + (position === 'after' ? 1 : 0)
      reordered.splice(insertIndex, 0, sourceArea)
      return reordered
    })
  }

  const startAddingArea = () => {
    if (areas.length >= MAX_SURFACE_AREAS) return
    clearWorkingCanvas()
    setPointMode(false)
    setPointsEditorAreaId(null)
    setPanel('points')
    setIsAddingArea(true)
    setActiveAreaId(null)
    setPendingArea(null)
    setDraftName(`Area ${String(areas.length + 1).padStart(2, '0')}`)
    setDraftType(SURFACE_TYPES[0].value)
  }

  const cancelAddingArea = () => {
    setIsAddingArea(false)
    setPendingArea(null)
  }

  const handleRoomClick = (event) => {
    if (suppressRoomClickRef.current) {
      event.stopPropagation()
      return
    }
    if (pointMode && activeAreaId) {
      const nextPoint = getPerspectivePoint(event.clientX, event.clientY)
      if (!nextPoint) return
      const currentPoints = pointsByArea[activeAreaId] || []
      if (currentPoints.length >= 4) return
      const nextPoints = [...currentPoints, nextPoint]
      const completedPoints = nextPoints.length === 4 ? orderPoints(nextPoints) : nextPoints
      setPointsByArea((current) => ({ ...current, [activeAreaId]: completedPoints }))
      setConfirmedPointsByArea((current) => ({ ...current, [activeAreaId]: false }))
      if (completedPoints.length === 4) setPointMode(false)
      clearWorkingCanvas()
      return
    }

    if (pointsEditorAreaId === activeAreaId && activeAreaId) return
    if (!isAddingArea) {
      clearAreaSelection()
      return
    }
    const image = roomImageRef.current
    if (!image) return
    const bounds = image.getBoundingClientRect()
    if (
      event.clientX < bounds.left
      || event.clientX > bounds.right
      || event.clientY < bounds.top
      || event.clientY > bounds.bottom
    ) return
    const x = ((event.clientX - bounds.left) / bounds.width) * 100
    const y = ((event.clientY - bounds.top) / bounds.height) * 100
    setPendingArea({ x, y })
  }

  const handlePerspectivePointDown = (index, event) => {
    event.stopPropagation()
    if (!activeAreaId) return
    clearWorkingCanvas()
    dragPointRef.current = { areaId: activeAreaId, index }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePerspectivePointMove = (event) => {
    const dragging = dragPointRef.current
    if (!dragging) return
    event.stopPropagation()
    const nextPoint = getPerspectivePoint(event.clientX, event.clientY, true)
    if (!nextPoint) return
    const currentPoint = pointsByArea[dragging.areaId]?.[dragging.index]
    if (currentPoint?.x === nextPoint.x && currentPoint?.y === nextPoint.y) return
    setConfirmedPointsByArea((current) => ({ ...current, [dragging.areaId]: false }))
    setPointsByArea((current) => ({
      ...current,
      [dragging.areaId]: (current[dragging.areaId] || []).map((point, index) => (
        index === dragging.index ? nextPoint : point
      )),
    }))
  }

  const handlePerspectivePointUp = (event) => {
    const dragging = dragPointRef.current
    if (!dragging) return
    event.stopPropagation()
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    dragPointRef.current = null
    setPointsByArea((current) => ({
      ...current,
      [dragging.areaId]: (current[dragging.areaId] || []).length === 4
        ? orderPoints(current[dragging.areaId])
        : (current[dragging.areaId] || []),
    }))
  }

  const saveArea = () => {
    const duplicateName = areas.some((area) => normalizeAreaName(area.name) === normalizeAreaName(draftName))
    if (!pendingArea || !draftName.trim() || duplicateName || areas.length >= MAX_SURFACE_AREAS) return
    const nextArea = {
      id: `area-${Date.now()}`,
      name: draftName.trim(),
      type: draftType,
      x: pendingArea.x,
      y: pendingArea.y,
    }
    setAreas((currentAreas) => [...currentAreas, nextArea])
    setIsAddingArea(false)
    setPendingArea(null)
    selectArea(nextArea)
  }

  const applyProduct = async (product, targetAreaId = activeAreaId, adjustmentOverride, groutOverride) => {
    const areaId = targetAreaId
    const points = areaId ? pointsByArea[areaId] || [] : []
    const maskSource = areaId ? maskStates[areaId]?.maskSource : ''
    if (!areaId || points.length !== 4 || !maskSource) {
      setApplyError('Select an area and add four points before choosing a product.')
      return false
    }

    const adjustment = adjustmentOverride || textureAdjustmentsByArea[areaId] || DEFAULT_TEXTURE_ADJUSTMENT
    const groutSetting = groutOverride || groutSettingsByArea[areaId] || DEFAULT_GROUT_SETTING
    const requestId = applyRequestRef.current + 1
    applyRequestRef.current = requestId
    const areaVersion = (applyVersionByAreaRef.current[areaId] || 0) + 1
    applyVersionByAreaRef.current[areaId] = areaVersion

    setApplyingProduct(product)
    setIsApplying(true)
    setApplyError('')

    let tileMat
    let warpedMat
    let sourcePoints
    let destinationPoints
    let transform

    try {
      const [cv, tileImage, maskImage] = await Promise.all([
        getOpenCv(),
        loadImage(product.src),
        loadImage(maskSource),
      ])
      const image = roomImageRef.current
      const canvas = tileCanvasRef.current
      if (!image || !canvas) throw new Error('Room preview is not ready.')

      const width = image.naturalWidth
      const height = image.naturalHeight
      const [topLeft, topRight, bottomRight, bottomLeft] = orderPoints(points)
      const surfaceWidth = Math.max(
        1,
        (distance(topLeft, topRight) + distance(bottomLeft, bottomRight)) / 2,
      )
      const surfaceHeight = Math.max(
        1,
        (distance(topLeft, bottomLeft) + distance(topRight, bottomRight)) / 2,
      )

      // Keep the source canvas large enough for clean interpolation without
      // changing its aspect ratio. The tile cell and grout use the same scale,
      // so warpPerspective cannot compress one axis independently.
      const desiredWorkingScale = Math.max(1, 240 / Math.min(surfaceWidth, surfaceHeight))
      const maximumWorkingScale = Math.max(1, 4096 / Math.max(surfaceWidth, surfaceHeight))
      const workingScale = Math.min(desiredWorkingScale, maximumWorkingScale, 8)
      const textureWidth = Math.max(1, Math.round(surfaceWidth * workingScale))
      const textureHeight = Math.max(1, Math.round(surfaceHeight * workingScale))
      const textureCanvas = document.createElement('canvas')
      textureCanvas.width = textureWidth
      textureCanvas.height = textureHeight
      const textureContext = textureCanvas.getContext('2d')
      const normalizedWidth = Number(product.normalized_size?.width_mm)
      const normalizedHeight = Number(product.normalized_size?.height_mm)
      const hasNormalizedSize = (
        Number.isFinite(normalizedWidth)
        && Number.isFinite(normalizedHeight)
        && normalizedWidth > 0
        && normalizedHeight > 0
      )
      const tileRatio = hasNormalizedSize
        ? normalizedWidth / normalizedHeight
        : tileImage.naturalWidth / tileImage.naturalHeight
      const tileSize = 120 * adjustment.scale * workingScale
      const cellWidth = tileSize
      const cellHeight = tileSize / tileRatio
      const grout = Math.max(0, groutSetting.gap * adjustment.scale * workingScale)
      const defaultRotation = Number(product.normalized_size?.default_rotation_deg) || 0
      const rotation = ((defaultRotation + adjustment.rotation) * Math.PI) / 180
      const offsetX = (adjustment.offsetX / 100) * cellWidth
      const offsetY = (adjustment.offsetY / 100) * cellHeight
      const patternPadding = Math.ceil(Math.hypot(textureWidth, textureHeight))
      const cellCanvas = document.createElement('canvas')
      cellCanvas.width = Math.max(1, Math.round(cellWidth))
      cellCanvas.height = Math.max(1, Math.round(cellHeight))
      const cellContext = cellCanvas.getContext('2d')

      cellContext.fillStyle = groutSetting.color
      cellContext.fillRect(0, 0, cellCanvas.width, cellCanvas.height)
      cellContext.drawImage(
        tileImage,
        grout,
        grout,
        Math.max(1, cellCanvas.width - grout * 2),
        Math.max(1, cellCanvas.height - grout * 2),
      )

      textureContext.fillStyle = groutSetting.color
      textureContext.fillRect(0, 0, textureWidth, textureHeight)
      textureContext.save()
      textureContext.translate((textureWidth / 2) + offsetX, (textureHeight / 2) + offsetY)
      textureContext.rotate(rotation)
      textureContext.translate(-(textureWidth / 2), -(textureHeight / 2))
      textureContext.fillStyle = textureContext.createPattern(cellCanvas, 'repeat')
      textureContext.fillRect(
        -patternPadding,
        -patternPadding,
        textureWidth + patternPadding * 2,
        textureHeight + patternPadding * 2,
      )
      textureContext.restore()

      tileMat = cv.imread(textureCanvas)
      warpedMat = cv.Mat.zeros(height, width, cv.CV_8UC4)
      sourcePoints = cv.matFromArray(4, 1, cv.CV_32FC2, [
        0, 0,
        textureWidth - 1, 0,
        textureWidth - 1, textureHeight - 1,
        0, textureHeight - 1,
      ])
      destinationPoints = cv.matFromArray(4, 1, cv.CV_32FC2, [
        topLeft.x, topLeft.y,
        topRight.x, topRight.y,
        bottomRight.x, bottomRight.y,
        bottomLeft.x, bottomLeft.y,
      ])
      transform = cv.getPerspectiveTransform(sourcePoints, destinationPoints)
      cv.warpPerspective(
        tileMat,
        warpedMat,
        transform,
        new cv.Size(width, height),
        cv.INTER_LINEAR,
        cv.BORDER_CONSTANT,
        new cv.Scalar(0, 0, 0, 0),
      )
      cv.imshow(canvas, warpedMat)

      blendTextureWithRoomLighting({ canvas, roomImage: image, maskImage, lighting: adjustment.lighting ?? 1 })
      const outputContext = canvas.getContext('2d')
      const previewUrl = canvas.toDataURL('image/png')

      if (applyVersionByAreaRef.current[areaId] !== areaVersion) return false

      setPointsByArea((current) => ({
        ...current,
        [areaId]: [topLeft, topRight, bottomRight, bottomLeft].map((point) => ({
          ...point,
          left: (point.x / width) * 100,
          top: (point.y / height) * 100,
        })),
      }))
      setSelectedProductsByArea((current) => ({ ...current, [areaId]: product }))
      setAppliedPreviewsByArea((current) => ({
        ...current,
        [areaId]: { productId: product.id, url: previewUrl },
      }))
      outputContext.clearRect(0, 0, canvas.width, canvas.height)
      return true
    } catch (error) {
      clearWorkingCanvas()
      setApplyError(error.message || 'Product perspective could not be applied.')
      return false
    } finally {
      tileMat?.delete()
      warpedMat?.delete()
      sourcePoints?.delete()
      destinationPoints?.delete()
      transform?.delete()
      if (applyRequestRef.current === requestId) {
        setIsApplying(false)
        setApplyingProduct(null)
      }
    }
  }

  const applyChosenProduct = async (product) => {
    if (!bulkProductAreaIds) {
      await applyProduct(product)
      return
    }

    setIsBulkApplying(true)
    const failedAreas = []
    try {
      for (const areaId of bulkProductAreaIds) {
        const succeeded = await applyProduct(product, areaId)
        if (!succeeded) {
          const area = areas.find((item) => item.id === areaId)
          failedAreas.push(area?.name || 'an area')
        }
      }
      if (failedAreas.length) toast.error(`Could not apply the product to ${failedAreas.join(', ')}.`)
      else toast.success(`Product applied to ${bulkProductAreaIds.length} selected areas.`)
    } finally {
      setIsBulkApplying(false)
    }
  }

  const updateTextureAdjustment = (area, key, value) => {
    const currentAdjustment = textureAdjustmentsByArea[area.id] || DEFAULT_TEXTURE_ADJUSTMENT
    const nextAdjustment = { ...currentAdjustment, [key]: value }
    setTextureAdjustmentsByArea((current) => ({ ...current, [area.id]: nextAdjustment }))

    const product = selectedProductsByArea[area.id]
    if (!product) return
    window.clearTimeout(textureAdjustmentTimersRef.current[area.id])
    textureAdjustmentTimersRef.current[area.id] = window.setTimeout(() => {
      applyProduct(product, area.id, nextAdjustment)
    }, 120)
  }

  const resetTextureAdjustment = (area) => {
    window.clearTimeout(textureAdjustmentTimersRef.current[area.id])
    delete textureAdjustmentTimersRef.current[area.id]
    const nextAdjustment = { ...DEFAULT_TEXTURE_ADJUSTMENT }
    setTextureAdjustmentsByArea((current) => ({ ...current, [area.id]: nextAdjustment }))
    const product = selectedProductsByArea[area.id]
    if (product) applyProduct(product, area.id, nextAdjustment)
  }

  const scheduleBulkTextureRender = (areaIds) => {
    const version = ++bulkTextureVersionRef.current
    window.clearTimeout(bulkTextureTimerRef.current)
    areaIds.forEach((areaId) => {
      window.clearTimeout(textureAdjustmentTimersRef.current[areaId])
      delete textureAdjustmentTimersRef.current[areaId]
    })
    setIsBulkApplying(true)
    bulkTextureTimerRef.current = window.setTimeout(() => {
      bulkTextureQueueRef.current = bulkTextureQueueRef.current.catch(() => {}).then(async () => {
        if (version !== bulkTextureVersionRef.current) return
        const failedAreas = []
        for (const areaId of areaIds) {
          if (version !== bulkTextureVersionRef.current) break
          const product = selectedProductsByArea[areaId]
          if (!product) continue
          const succeeded = await applyProduct(
            product,
            areaId,
            textureAdjustmentsByAreaRef.current[areaId] || DEFAULT_TEXTURE_ADJUSTMENT,
          )
          if (!succeeded) failedAreas.push(areas.find((area) => area.id === areaId)?.name || 'an area')
        }
        if (version !== bulkTextureVersionRef.current) return
        setIsBulkApplying(false)
        if (failedAreas.length) toast.error(`Could not update texture for ${failedAreas.join(', ')}.`)
      }).catch((error) => {
        if (version !== bulkTextureVersionRef.current) return
        setIsBulkApplying(false)
        toast.error(error.message || 'Could not update the selected textures.')
      })
    }, 150)
  }

  const updateBulkTextureAdjustment = (key, value) => {
    if (!selectedAreaIds.length) return
    const areaIds = [...selectedAreaIds]
    setTextureAdjustmentsByArea((current) => {
      const next = { ...current }
      areaIds.forEach((areaId) => {
        next[areaId] = { ...(current[areaId] || DEFAULT_TEXTURE_ADJUSTMENT), [key]: value }
      })
      return next
    })
    scheduleBulkTextureRender(areaIds)
  }

  const resetBulkTextureAdjustment = () => {
    if (!selectedAreaIds.length) return
    const areaIds = [...selectedAreaIds]
    setTextureAdjustmentsByArea((current) => {
      const next = { ...current }
      areaIds.forEach((areaId) => { next[areaId] = { ...DEFAULT_TEXTURE_ADJUSTMENT } })
      return next
    })
    scheduleBulkTextureRender(areaIds)
  }

  const updateGroutSetting = (key, value) => {
    if (!activeAreaId) return
    const currentSetting = groutSettingsByArea[activeAreaId] || DEFAULT_GROUT_SETTING
    const nextSetting = { ...currentSetting, [key]: value }
    setGroutSettingsByArea((current) => ({ ...current, [activeAreaId]: nextSetting }))

    const product = selectedProductsByArea[activeAreaId]
    if (!product) return
    window.clearTimeout(textureAdjustmentTimersRef.current[activeAreaId])
    textureAdjustmentTimersRef.current[activeAreaId] = window.setTimeout(() => {
      applyProduct(
        product,
        activeAreaId,
        textureAdjustmentsByArea[activeAreaId] || DEFAULT_TEXTURE_ADJUSTMENT,
        nextSetting,
      )
    }, 120)
  }

  const resetGroutSetting = () => {
    if (!activeAreaId) return
    window.clearTimeout(textureAdjustmentTimersRef.current[activeAreaId])
    const nextSetting = { ...DEFAULT_GROUT_SETTING }
    setGroutSettingsByArea((current) => ({ ...current, [activeAreaId]: nextSetting }))
    const product = selectedProductsByArea[activeAreaId]
    if (product) {
      applyProduct(
        product,
        activeAreaId,
        textureAdjustmentsByArea[activeAreaId] || DEFAULT_TEXTURE_ADJUSTMENT,
        nextSetting,
      )
    }
  }

  const downloadRoom = async () => {
    if (isDownloading || isApplying || isBulkApplying) return
    setIsDownloading(true)
    setDownloadError('')

    try {
      const roomImage = roomImageRef.current
      if (!roomImage?.naturalWidth || !roomImage?.naturalHeight) {
        throw new Error('Room image is not ready to download.')
      }

      const downloadCanvas = document.createElement('canvas')
      downloadCanvas.width = roomImage.naturalWidth
      downloadCanvas.height = roomImage.naturalHeight
      const downloadContext = downloadCanvas.getContext('2d')
      downloadContext.drawImage(roomImage, 0, 0, downloadCanvas.width, downloadCanvas.height)

      const previewSources = [...areas].reverse()
        .map((area) => appliedPreviewsByArea[area.id]?.url)
        .filter(Boolean)
      const previewImages = await Promise.all(previewSources.map((source) => loadImage(source)))
      previewImages.forEach((previewImage) => {
        downloadContext.drawImage(previewImage, 0, 0, downloadCanvas.width, downloadCanvas.height)
      })

      const downloadBlob = await new Promise((resolve, reject) => {
        downloadCanvas.toBlob((blob) => {
          if (blob) resolve(blob)
          else reject(new Error('The download image could not be created.'))
        }, 'image/png')
      })
      const downloadUrl = URL.createObjectURL(downloadBlob)
      const downloadLink = document.createElement('a')
      const safeRoomName = room.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'room'
      downloadLink.href = downloadUrl
      downloadLink.download = `${safeRoomName}-tile-preview.png`
      document.body.appendChild(downloadLink)
      downloadLink.click()
      downloadLink.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
    } catch (error) {
      setDownloadError(error.message || 'The room preview could not be downloaded.')
    } finally {
      setIsDownloading(false)
    }
  }

  const hasAppliedPreviews = areas.some((area) => Boolean(appliedPreviewsByArea[area.id]))
  const canCompare = hasAppliedPreviews && !isApplying && !isBulkApplying && !isAddingArea && !pointsEditorAreaId

  const toggleCompare = () => {
    if (compareMode) {
      setCompareMode(false)
      return
    }
    if (!canCompare) return
    setComparePosition(50)
    setCompareMode(true)
  }

  const activeArea = areas.find((area) => area.id === activeAreaId) ?? null
  const activeMaskState = activeArea ? maskStates[activeArea.id] : null
  const activePoints = activeAreaId ? pointsByArea[activeAreaId] || [] : []
  const selectedProduct = activeAreaId ? selectedProductsByArea[activeAreaId] || null : null
  const bulkSelectedProduct = bulkProductAreaIds?.length && bulkProductAreaIds.every((id) => (
    selectedProductsByArea[id]?.id === selectedProductsByArea[bulkProductAreaIds[0]]?.id
  )) ? selectedProductsByArea[bulkProductAreaIds[0]] : null
  const productForPanel = bulkProductAreaIds ? bulkSelectedProduct : selectedProduct
  const canUseProducts = Boolean(activeArea && activeMaskState?.status === 'success' && activePoints.length === 4 && confirmedPointsByArea[activeAreaId])
  const productActivityLabel = canUseProducts ? 'Products' : activePoints.length === 4 ? 'Confirm points first' : 'Add 4 points first'
  const canOpenGrout = Boolean(activeArea && selectedProduct && activePoints.length === 4 && !isApplying && !isBulkApplying)
  const activeGroutSetting = activeAreaId ? groutSettingsByArea[activeAreaId] || DEFAULT_GROUT_SETTING : DEFAULT_GROUT_SETTING

  const openGroutSettings = () => {
    if (!canOpenGrout) return
    setCompareMode(false)
    setGroutModalOpen(true)
  }
  const fitScale = Math.min(
    1180 / roomImageSize.width,
    Math.max(0, workspaceViewportSize.width - 40) / roomImageSize.width,
    Math.max(0, workspaceViewportSize.height - 40) / roomImageSize.height,
  )
  const currentZoomPercent = zoomPercent ?? fitScale * 100
  const startPan = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button, input')) return
    panStartRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      panX: panOffset.x,
      panY: panOffset.y,
      dragging: false,
    }
  }
  const movePan = (event) => {
    const start = panStartRef.current
    if (!start || start.pointerId !== event.pointerId) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (!start.dragging && Math.hypot(deltaX, deltaY) < 4) return
    const viewport = workspaceViewportRef.current
    if (!start.dragging) {
      start.dragging = true
      viewport.setPointerCapture(event.pointerId)
      setIsPanning(true)
    }
    event.preventDefault()
    setPanOffset({ x: start.panX + deltaX, y: start.panY + deltaY })
  }
  const stopPan = (event) => {
    const start = panStartRef.current
    if (!start || start.pointerId !== event.pointerId) return
    panStartRef.current = null
    if (!start.dragging) return
    const viewport = workspaceViewportRef.current
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId)
    setIsPanning(false)
    suppressRoomClickRef.current = true
    window.setTimeout(() => { suppressRoomClickRef.current = false }, 0)
  }
  const changeZoom = (direction) => {
    setZoomPercent(Math.max(10, Math.min(300, Math.round(currentZoomPercent) + direction * 10)))
  }
  const fitRoomToWorkspace = () => {
    setZoomPercent(null)
    setPanOffset({ x: 0, y: 0 })
  }
  const roomFrameStyle = {
    aspectRatio: `${roomImageSize.width} / ${roomImageSize.height}`,
    width: `${roomImageSize.width * currentZoomPercent / 100}px`,
  }


  return (
    <div className="grid h-screen grid-rows-[72px_minmax(0,1fr)] overflow-hidden border-t-[5px] border-[#333] bg-[#f1f3f4] font-sans text-[#242424]">
      <header className="grid grid-cols-[auto_1fr_auto] items-center border-b border-[#ddd] bg-white px-5 max-md:px-3"><Brand /><nav className="flex items-center justify-center gap-1 max-md:hidden"><div className="mr-2 flex items-center gap-1" role="group" aria-label="Workspace zoom"><button type="button" onClick={() => changeZoom(-1)} disabled={currentZoomPercent <= 10} aria-label="Zoom out" className="grid size-8 place-items-center rounded-lg text-[#555] hover:bg-[#f4f4f4] disabled:opacity-35"><Icon name="zoomOut" size={17} /></button><button type="button" onClick={fitRoomToWorkspace} title="Fit image to workspace" className="min-w-12 rounded-lg px-1 py-2 text-center text-[11px] text-[#333] hover:bg-[#f4f4f4]">{Math.round(currentZoomPercent)}%</button><button type="button" onClick={() => changeZoom(1)} disabled={currentZoomPercent >= 300} aria-label="Zoom in" className="grid size-8 place-items-center rounded-lg text-[#555] hover:bg-[#f4f4f4] disabled:opacity-35"><Icon name="zoomIn" size={17} /></button></div><button type="button" onClick={toggleCompare} disabled={!compareMode && !canCompare} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] transition disabled:cursor-not-allowed disabled:opacity-35 ${compareMode ? 'bg-[#242424] text-white' : 'text-[#444] hover:bg-[#f4f4f4]'}`}><Icon name="compare" size={17} /> {compareMode ? 'Close compare' : 'Compare'}</button><button type="button" onClick={downloadRoom} disabled={isDownloading || isApplying || isBulkApplying} className="flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] text-[#444] hover:bg-[#f4f4f4] disabled:cursor-wait disabled:opacity-45"><Icon name="download" size={17} /> {isDownloading ? 'Preparing…' : 'Download'}</button><button className="flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] text-[#444] hover:bg-[#f4f4f4]"><Icon name="share" size={17} /> Share</button><button onClick={changeRoom} className="ml-2 flex items-center gap-2 rounded-full border border-[#ef4444] px-4 py-2 text-[11px] font-semibold text-[#ef4444]"><Icon name="plus" size={16} /> New room</button></nav><button className="justify-self-end rounded-full bg-[#f1f1f1] px-4 py-2 text-[10px] text-[#666]">Exit</button></header>

      <main className="grid min-h-0 grid-cols-[58px_310px_minmax(0,1fr)] max-lg:grid-cols-[58px_260px_minmax(0,1fr)] max-md:grid-cols-[52px_minmax(0,1fr)]">
        <aside className="z-20 flex min-h-0 flex-col items-center bg-[#242424]"><ActivityButton active={panel === 'points'} icon="surfaceRoom" label="Surface setup" disabled={isBulkApplying} onClick={() => { setBulkProductAreaIds(null); setPanel('points') }} /><ActivityButton active={panel === 'products'} icon="products" label={productActivityLabel} disabled={!canUseProducts || isBulkApplying} onClick={() => { setBulkProductAreaIds(null); setPointMode(false); setPointsEditorAreaId(null); setPanel('products') }} /><div className="mt-auto w-full border-t border-white/10"><ActivityButton icon="adjust" label="Settings" /></div></aside>
        <div className="min-h-0 max-md:absolute max-md:bottom-0 max-md:left-[52px] max-md:top-[72px] max-md:z-10 max-md:w-[280px] max-md:shadow-xl">
          {panel === 'points' ? (
            <PointsPanel
              areas={areas} activeAreaId={activeAreaId} selectedAreaIds={selectedAreaIds}
              setSelectedAreaIds={setSelectedAreaIds} multiSelectMode={multiSelectMode}
              onToggleMultiSelectMode={toggleMultiSelectMode} pointsByArea={pointsByArea}
              confirmedPointsByArea={confirmedPointsByArea} selectedProductsByArea={selectedProductsByArea}
              textureAdjustmentsByArea={textureAdjustmentsByArea} onSelectArea={selectArea}
              onDeleteArea={deleteArea} onDeleteSelectedAreas={deleteSelectedAreas}
              onOpenProductsForSelectedAreas={openProductsForSelectedAreas}
              onUpdateArea={updateArea} onReorderArea={reorderArea} onOpenProducts={openProductsForArea}
              maskStates={maskStates} pointsEditorAreaId={pointsEditorAreaId}
              onOpenPerspective={openPerspectiveTransform} onCancelPointEditing={cancelPointEditing}
              onConfirmPoints={confirmAreaPoints} onResetPoints={resetPoints}
              onTextureAdjustmentChange={updateTextureAdjustment}
              onResetTextureAdjustment={resetTextureAdjustment} isAddingArea={isAddingArea}
              onBulkTextureAdjustmentChange={updateBulkTextureAdjustment}
              onResetBulkTextureAdjustment={resetBulkTextureAdjustment}
              pendingArea={pendingArea} draftName={draftName} setDraftName={setDraftName}
              draftType={draftType} setDraftType={setDraftType} onStartAdd={startAddingArea}
              onCancelAdd={cancelAddingArea} onSaveArea={saveArea}
            />
          ) : (
            <ProductsPanel
              selectedProduct={productForPanel} applyingProduct={applyingProduct}
              onSelectProduct={applyChosenProduct} isApplying={isApplying || isBulkApplying}
              activeArea={activeArea} targetAreaCount={bulkProductAreaIds?.length || 0}
              applyError={applyError}
            />
          )}
        </div>
        <section className="relative grid min-h-0 min-w-0 grid-rows-[40px_minmax(0,1fr)_58px] bg-[#f3f4f5] bg-[radial-gradient(#d0d0d0_0.7px,transparent_0.7px)] bg-[length:7px_7px]">
          {downloadError && <div className="absolute right-5 top-12 z-50 max-w-xs rounded-lg bg-[#242424] px-4 py-2 text-[9px] font-semibold text-white shadow-lg" role="alert">{downloadError}</div>}
          <div className="flex items-center justify-between px-5 text-[9px] text-[#888]"><span>Workspace / <strong className="text-[#333]">{room.name}</strong></span><div className="flex items-center gap-2"><div className="hidden items-center gap-1 max-md:flex" role="group" aria-label="Workspace zoom"><button type="button" onClick={() => changeZoom(-1)} disabled={currentZoomPercent <= 10} aria-label="Zoom out" className="grid size-7 place-items-center rounded bg-white disabled:opacity-35"><Icon name="zoomOut" size={15} /></button><button type="button" onClick={fitRoomToWorkspace} title="Fit image to workspace" className="min-w-10 rounded bg-white px-1 py-1.5 text-center text-[#333]">{Math.round(currentZoomPercent)}%</button><button type="button" onClick={() => changeZoom(1)} disabled={currentZoomPercent >= 300} aria-label="Zoom in" className="grid size-7 place-items-center rounded bg-white disabled:opacity-35"><Icon name="zoomIn" size={15} /></button></div><span className="rounded-full bg-white px-3 py-1 shadow-sm max-md:hidden">{panel === 'points' ? 'Surface areas' : 'Products'}</span></div></div>
          <div ref={workspaceViewportRef} onPointerDown={startPan} onPointerMove={movePan} onPointerUp={stopPan} onPointerCancel={stopPan} onPointerLeave={(event) => { if (!panStartRef.current?.dragging) stopPan(event) }} className={`relative min-h-0 min-w-0 overflow-hidden select-none ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}>
            <div
              onClick={handleRoomClick}
              style={{ ...roomFrameStyle, transform: `translate(calc(-50% + ${panOffset.x}px), calc(-50% + ${panOffset.y}px))` }}
              className={`absolute left-1/2 top-1/2 overflow-visible rounded-sm bg-[#ddd] shadow-[0_18px_50px_rgba(0,0,0,0.16)] ${(isAddingArea || pointMode) ? 'cursor-crosshair ring-2 ring-[#ef4444] ring-offset-2' : ''}`}
            >
              <img
                ref={roomImageRef}
                src={room.src}
                alt={room.name}
                onLoad={(event) => setRoomImageSize({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                })}
                className="absolute inset-0 block h-full w-full select-none rounded-sm object-contain"
                draggable="false"
              />

              {!compareMode && activeMaskState?.status === 'success' && !appliedPreviewsByArea[activeAreaId] && (
                <img src={activeMaskState.url} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-contain" />
              )}

              {[...areas].reverse().map((area) => appliedPreviewsByArea[area.id] && (
                <img key={area.id} src={appliedPreviewsByArea[area.id].url} alt="" aria-hidden="true" style={compareMode ? { clipPath: `inset(0 0 0 ${comparePosition}%)` } : undefined} className="pointer-events-none absolute inset-0 z-[2] h-full w-full object-contain" />
              ))}

              <canvas ref={tileCanvasRef} className={`pointer-events-none absolute inset-0 z-[3] h-full w-full ${compareMode ? 'hidden' : ''}`} aria-hidden="true" />

              {compareMode && <CompareSlider value={comparePosition} onChange={setComparePosition} />}

              {!compareMode && panel === 'points' && pointsEditorAreaId === activeAreaId && activePoints.length > 1 && (
                <svg className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible" viewBox={`0 0 ${roomImageSize.width} ${roomImageSize.height}`} preserveAspectRatio="none" aria-hidden="true">
                  {activePoints.length === 4
                    ? <polygon points={activePoints.map(({ x, y }) => `${x},${y}`).join(' ')} fill="rgba(239,68,68,0.08)" stroke="#ef4444" strokeWidth="3" strokeDasharray="10 8" vectorEffect="non-scaling-stroke" />
                    : <polyline points={activePoints.map(({ x, y }) => `${x},${y}`).join(' ')} fill="none" stroke="#ef4444" strokeWidth="3" strokeDasharray="10 8" vectorEffect="non-scaling-stroke" />}
                </svg>
              )}

              {!compareMode && panel === 'points' && pointsEditorAreaId === activeAreaId && activePoints.map((point, index) => (
                <button
                  key={`${activeAreaId}-${index}`}
                  type="button"
                  style={{ left: `${point.left}%`, top: `${point.top}%` }}
                  className="absolute z-30 grid size-7 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full border-2 border-white bg-[#ef4444] text-[9px] font-bold text-white shadow-[0_3px_12px_rgba(0,0,0,.35)]"
                  aria-label={`Perspective point ${index + 1}`}
                  onClick={(event) => event.stopPropagation()}
                  onPointerDown={(event) => handlePerspectivePointDown(index, event)}
                  onPointerMove={handlePerspectivePointMove}
                  onPointerUp={handlePerspectivePointUp}
                  onPointerCancel={handlePerspectivePointUp}
                >
                  {index + 1}
                </button>
              ))}

              {!compareMode && activeMaskState?.status === 'loading' && (
                <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-[#242424]/85 px-4 py-2 text-[9px] font-semibold text-white shadow-lg backdrop-blur-sm"><span className="size-3 animate-spin rounded-full border-2 border-white/35 border-t-white" /> Generating {activeArea?.name} mask…</div>
              )}

              {!compareMode && isApplying && (
                <div className="pointer-events-none absolute left-1/2 top-1/2 z-40 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-[#242424]/85 px-4 py-2 text-[9px] font-semibold text-white shadow-lg backdrop-blur-sm"><span className="size-3 animate-spin rounded-full border-2 border-white/35 border-t-white" /> Applying {applyingProduct?.name}…</div>
              )}

              {!compareMode && activeMaskState?.status === 'error' && (
                <div className="absolute bottom-4 left-1/2 z-20 max-w-[80%] -translate-x-1/2 rounded-lg bg-[#242424]/90 px-4 py-2 text-center text-[9px] font-semibold text-white shadow-lg" role="alert">{activeMaskState.error}</div>
              )}

              {!compareMode && isAddingArea && !pendingArea && <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-[#222]/85 px-4 py-2 text-[9px] font-semibold text-white shadow-lg">Click the image to place Area {String(areas.length + 1).padStart(2, '0')}</div>}

              {!compareMode && pointMode && <div className="pointer-events-none absolute left-1/2 top-4 z-40 -translate-x-1/2 rounded-full bg-[#222]/85 px-4 py-2 text-[9px] font-semibold text-white shadow-lg">Add perspective points · {activePoints.length}/4</div>}

              {!compareMode && areas.map((area, areaIndex) => {
                const selected = area.id === activeAreaId
                return (
                  <div
                    key={area.id}
                    onClick={(event) => event.stopPropagation()}
                    style={{ left: `${area.x}%`, top: `${area.y}%`, zIndex: 10 + areas.length - areaIndex }}
                    className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center rounded-full border-2 border-white px-2.5 py-1.5 text-[8px] font-bold text-white shadow-[0_4px_14px_rgba(0,0,0,.35)] ${selected ? 'bg-[#ef4444] ring-4 ring-[#ef4444]/25' : 'bg-[#242424]/90'}`}
                  >
                    <button type="button" onClick={(event) => { event.stopPropagation(); selectArea(area) }} className="whitespace-nowrap" aria-label={`Select ${area.name}`}>{area.name}</button>
                  </div>
                )
              })}

              {!compareMode && pendingArea && (
                <span
                  style={{ left: `${pendingArea.x}%`, top: `${pendingArea.y}%` }}
                  className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
                >
                  <span className="relative flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-white bg-[#ef4444] px-3 py-1.5 text-[8px] font-bold text-white shadow-[0_4px_14px_rgba(0,0,0,.28)] ring-4 ring-[#ef4444]/20"><Icon name="areaAdd" size={12} /> {draftName.trim() || `Area ${String(areas.length + 1).padStart(2, '0')}`}</span>
                </span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-[minmax(170px,240px)_minmax(0,1fr)] border-t border-[#ddd] bg-white">
            <div className="flex min-w-0 items-center gap-3 border-r border-[#ddd] px-4"><span className="relative grid size-8 shrink-0 place-items-center rounded-lg bg-[#f2f2f2] text-[#333]"><Icon name={panel === 'points' ? 'layers' : 'products'} size={17} /><i className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-[#ef4444] text-[8px] not-italic text-white">{panel === 'points' ? areas.length : productForPanel ? 1 : 0}</i></span><span className="min-w-0"><small className="block text-[8px] text-[#888]">{panel === 'points' ? 'Selected surface' : 'Selected product'}</small><strong className="mt-0.5 block truncate text-[10px]">{panel === 'points' ? (activeArea ? `${activeArea.name} · ${activeArea.type}` : 'No area selected') : (productForPanel?.name || 'Choose a product')}</strong></span></div>
            <div className="flex items-center justify-end gap-1 overflow-x-auto px-4 text-[10px]">
              <button className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[#333] hover:bg-[#f5f5f5]"><Icon name="reset" size={17} /> Reset</button>
              <button type="button" onClick={openGroutSettings} disabled={!canOpenGrout} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[#333] hover:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-35"><Icon name="grout" size={17} /> Grout</button>
              <button className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[#333] hover:bg-[#f5f5f5]"><Icon name="layout" size={17} /> Layout</button>
              <button className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[#333] hover:bg-[#f5f5f5]"><Icon name="applied" size={17} /> Applied products</button>
              <button type="button" onClick={toggleCompare} disabled={!compareMode && !canCompare} className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 disabled:cursor-not-allowed disabled:opacity-35 ${compareMode ? 'bg-[#242424] text-white' : 'text-[#333] hover:bg-[#f5f5f5]'}`}><Icon name="compare" size={17} /> {compareMode ? 'Close compare' : 'Compare'}</button>
            </div>
          </div>
        </section>
      </main>
      {groutModalOpen && activeArea && (
        <GroutSettingsModal
          areaName={activeArea.name}
          setting={activeGroutSetting}
          onChange={updateGroutSetting}
          onReset={resetGroutSetting}
          onClose={() => setGroutModalOpen(false)}
        />
      )}
      <ToastContainer position="top-right" autoClose={4500} newestOnTop theme="light" />
    </div>
  )
}

