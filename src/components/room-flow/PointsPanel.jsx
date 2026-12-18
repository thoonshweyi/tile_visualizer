import { useState } from 'react'

import { normalizeAreaName } from './flowUtils'
import { DEFAULT_TEXTURE_ADJUSTMENT, MAX_SURFACE_AREAS, SURFACE_TYPES } from './flowData'
import Icon from './Icon'

function TextureSlider({ label, value, displayValue, min, max, step, onChange }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between text-[8px] font-semibold text-[#555]">
        <span>{label}</span>
        <span className="tabular-nums text-[#222]">{displayValue}</span>
      </span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-1 w-full cursor-pointer accent-[#ef4444]"
      />
    </label>
  )
}

export default function PointsPanel({
  areas,
  activeAreaId,
  selectedAreaIds,
  setSelectedAreaIds,
  multiSelectMode,
  onToggleMultiSelectMode,
  pointsByArea,
  confirmedPointsByArea,
  selectedProductsByArea,
  textureAdjustmentsByArea,
  onSelectArea,
  onDeleteArea,
  onDeleteSelectedAreas,
  onOpenProductsForSelectedAreas,
  onUpdateArea,
  onReorderArea,
  onOpenProducts,
  maskStates,
  pointsEditorAreaId,
  onOpenPerspective,
  onCancelPointEditing,
  onConfirmPoints,
  onResetPoints,
  onTextureAdjustmentChange,
  onResetTextureAdjustment,
  onBulkTextureAdjustmentChange,
  onResetBulkTextureAdjustment,
  isAddingArea,
  pendingArea,
  draftName,
  setDraftName,
  draftType,
  setDraftType,
  onStartAdd,
  onCancelAdd,
  onSaveArea,
}) {
  const [filter, setFilter] = useState('All')
  const [editingAreaId, setEditingAreaId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editType, setEditType] = useState(SURFACE_TYPES[0].value)
  const [draggedAreaId, setDraggedAreaId] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)
  const [bulkTextureOpen, setBulkTextureOpen] = useState(false)
  const visibleAreas = filter === 'All' ? areas : areas.filter((area) => area.type === filter)
  const areaLimitReached = areas.length >= MAX_SURFACE_AREAS
  const duplicateName = Boolean(draftName.trim()) && areas.some((area) => normalizeAreaName(area.name) === normalizeAreaName(draftName))
  const duplicateEditName = Boolean(editName.trim()) && areas.some((area) => (
    area.id !== editingAreaId
    && normalizeAreaName(area.name) === normalizeAreaName(editName)
  ))
  const editingArea = areas.find((area) => area.id === pointsEditorAreaId && area.id === activeAreaId)
  const editingPointCount = editingArea ? (pointsByArea[editingArea.id] || []).length : 0
  const textureAdjustmentAreaId = multiSelectMode ? selectedAreaIds.at(-1) : activeAreaId
  const bulkAdjustment = textureAdjustmentsByArea[selectedAreaIds.at(-1)] || DEFAULT_TEXTURE_ADJUSTMENT
  const bulkDisplayValue = (key, format) => selectedAreaIds.some((id) => (
    (textureAdjustmentsByArea[id] || DEFAULT_TEXTURE_ADJUSTMENT)[key] !== bulkAdjustment[key]
  )) ? 'Mixed' : format(bulkAdjustment[key])
  const selectedProductCount = selectedAreaIds.filter((id) => Boolean(selectedProductsByArea[id])).length

  const toggleSelectedArea = (areaId) => {
    setBulkTextureOpen(false)
    setSelectedAreaIds((current) => current.includes(areaId)
      ? current.filter((id) => id !== areaId)
      : [...current, areaId])
  }

  const startEditingArea = (area) => {
    setEditingAreaId(area.id)
    setEditName(area.name)
    setEditType(area.type)
  }

  const cancelEditingArea = () => {
    setEditingAreaId(null)
    setEditName('')
    setEditType(SURFACE_TYPES[0].value)
  }

  const saveEditedArea = () => {
    if (!editingAreaId || !editName.trim() || duplicateEditName) return
    onUpdateArea(editingAreaId, {
      name: editName.trim(),
      type: editType,
    })
    cancelEditingArea()
  }

  const finishLayerDrag = () => {
    setDraggedAreaId(null)
    setDropTarget(null)
  }

  const handleLayerDragStart = (event, areaId) => {
    setDraggedAreaId(areaId)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', areaId)
  }

  const handleLayerDragOver = (event, areaId) => {
    if (!draggedAreaId || draggedAreaId === areaId) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const bounds = event.currentTarget.getBoundingClientRect()
    const position = event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after'
    if (dropTarget?.areaId !== areaId || dropTarget.position !== position) {
      setDropTarget({ areaId, position })
    }
  }

  const handleLayerDrop = (event, areaId) => {
    event.preventDefault()
    const sourceAreaId = draggedAreaId || event.dataTransfer.getData('text/plain')
    const bounds = event.currentTarget.getBoundingClientRect()
    const position = event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after'
    if (sourceAreaId && sourceAreaId !== areaId) {
      onReorderArea(sourceAreaId, areaId, position)
    }
    finishLayerDrag()
  }

  return (
    <aside className="relative flex h-full min-h-0 flex-col border-r border-[#dfdfdf] bg-white">
      <div className="flex min-h-[72px] items-center justify-between gap-3 border-b border-[#e5e5e5] px-4">
        <div><p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#ef4444]">SURFACE SETUP</p><h2 className="mt-1 text-sm font-bold">Define surface areas</h2></div>
        <button type="button" disabled={areaLimitReached || isAddingArea} onClick={onStartAdd} className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#ef4444] px-3 py-2 text-[9px] font-semibold text-[#ef4444] transition hover:bg-[#ef4444] hover:text-white disabled:cursor-not-allowed disabled:border-[#d5d5d5] disabled:bg-[#f4f4f4] disabled:text-[#aaa]"><Icon name="areaAdd" size={16} /> Add area</button>
      </div>

      {isAddingArea && (
        <div className="border-b border-[#e7e7e7] bg-[#fff8f7] p-3">
          <div className="rounded-xl border border-[#ffc8c4] bg-white p-3 shadow-sm">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#ef4444] text-[10px] font-bold text-white">{pendingArea ? '✓' : '1'}</span>
              <div><strong className="block text-[10px]">{pendingArea ? 'Area position selected' : 'Click a position on the room'}</strong><small className="mt-1 block text-[8px] leading-4 text-[#888]">{pendingArea ? 'Set a name and surface type, then save.' : 'The marker will use the name entered below.'}</small></div>
            </div>

            <label className="mt-3 block text-[8px] font-bold uppercase tracking-[0.08em] text-[#666]">Name
              <input value={draftName} onChange={(event) => setDraftName(event.target.value)} maxLength={30} aria-invalid={duplicateName} aria-describedby={duplicateName ? 'area-name-error' : undefined} className={`mt-1.5 h-9 w-full rounded-lg border px-3 text-[10px] font-medium normal-case tracking-normal text-[#333] outline-none ${duplicateName ? 'border-[#ef4444] bg-[#fff8f7]' : 'border-[#ddd] focus:border-[#ef4444]'}`} />
            </label>
            {duplicateName && <p id="area-name-error" className="mt-1.5 text-[8px] font-semibold normal-case tracking-normal text-[#ef4444]">This area name is already in use.</p>}

            <label className="mt-3 block text-[8px] font-bold uppercase tracking-[0.08em] text-[#666]">Type
              <select value={draftType} onChange={(event) => setDraftType(event.target.value)} className="mt-1.5 h-9 w-full rounded-lg border border-[#ddd] bg-white px-3 text-[10px] font-medium normal-case tracking-normal text-[#333] outline-none focus:border-[#ef4444]">{SURFACE_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select>
            </label>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={onCancelAdd} className="h-9 rounded-lg border border-[#ddd] text-[9px] font-semibold text-[#666] hover:bg-[#f5f5f5]">Cancel</button>
              <button type="button" disabled={!pendingArea || !draftName.trim() || duplicateName} onClick={onSaveArea} className="h-9 rounded-lg bg-[#ef4444] text-[9px] font-bold text-white hover:bg-[#dc3838] disabled:cursor-not-allowed disabled:bg-[#d8d8d8]">Save area</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-1 overflow-x-auto border-b border-[#e8e8e8] p-3">
        {[{ value: 'All', label: 'All' }, ...SURFACE_TYPES].map((item) => (
          <button key={item.value} type="button" onClick={() => setFilter(item.value)} className={`flex h-8 min-w-[70px] shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-[9px] font-semibold ${filter === item.value ? 'bg-[#ef4444] text-white' : 'text-[#777] hover:bg-[#f5f5f5]'}`}>{item.icon && <Icon name={item.icon} size={13} />}{item.label}</button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {visibleAreas.length === 0 && !isAddingArea && <div className="px-6 py-10 text-center"><span className="mx-auto grid size-11 place-items-center rounded-full bg-[#f3f3f3] text-[#999]"><Icon name="surfaceRoom" size={20} /></span><strong className="mt-3 block text-[10px]">No areas yet</strong><p className="mt-1 text-[8px] leading-4 text-[#999]">Click Add area to mark your first wall or floor.</p></div>}
        {visibleAreas.map((area) => {
          const selected = multiSelectMode ? selectedAreaIds.includes(area.id) : activeAreaId === area.id
          const isCurrent = activeAreaId === area.id
          const showTextureAdjustment = textureAdjustmentAreaId === area.id
          const areaPoints = pointsByArea[area.id] || []
          const pointsConfirmed = Boolean(confirmedPointsByArea[area.id] && areaPoints.length === 4)
          const selectedProduct = selectedProductsByArea[area.id]
          const adjustment = textureAdjustmentsByArea[area.id] || DEFAULT_TEXTURE_ADJUSTMENT
          const maskReady = maskStates[area.id]?.status === 'success'

          return (
            <div
              key={area.id}
              onDragOver={(event) => handleLayerDragOver(event, area.id)}
              onDrop={(event) => handleLayerDrop(event, area.id)}
              className={`relative border-b border-[#ededed] transition-opacity ${draggedAreaId === area.id ? 'opacity-45' : 'opacity-100'} ${isCurrent ? 'bg-[#fff0ef]' : 'bg-white hover:bg-[#fafafa]'}`}
            >
              {dropTarget?.areaId === area.id && <span className={`pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-[#ef4444] ${dropTarget.position === 'before' ? 'top-0' : 'bottom-0'}`} />}
              <div className="relative grid min-h-[92px] grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 p-3">
                {multiSelectMode && <button type="button" onClick={() => toggleSelectedArea(area.id)} aria-pressed={selected} aria-label={`${selected ? 'Deselect' : 'Select'} ${area.name} for multiple areas`} title={`${selected ? 'Deselect' : 'Select'} ${area.name}`} className={`absolute left-2.5 top-2.5 z-30 grid size-5 place-items-center rounded-full transition ${selected ? 'bg-[#ef4444] text-white shadow-[0_2px_6px_rgba(239,68,68,.3)]' : 'bg-white text-[#999] shadow-sm hover:text-[#ef4444]'}`}><Icon name="check" size={12} /></button>}
                <button type="button" onClick={() => onSelectArea(area)} aria-label={`Make ${area.name} current area`} className="absolute inset-0 z-20 cursor-pointer rounded-sm hover:ring-1 hover:ring-inset hover:ring-[#d6d6d6]" title={`Make ${area.name} current area`} />
                <button type="button" onClick={() => onSelectArea(area)} className={`relative grid size-14 overflow-hidden rounded-sm text-white ${selectedProduct ? 'border border-[#ddd] bg-white' : isCurrent ? 'place-items-center bg-[#ef4444]' : 'place-items-center bg-[#333]'}`}>
                  {selectedProduct ? <><img src={selectedProduct.src} alt={selectedProduct.name} className="size-full object-cover" /><span className="absolute bottom-0.5 right-0.5 grid size-4 place-items-center rounded bg-[#242424]/85 text-[7px] font-bold text-white">{areas.indexOf(area) + 1}</span></> : <strong className="text-[11px]">{String(areas.indexOf(area) + 1).padStart(2, '0')}</strong>}
                </button>
                <div className="min-w-0 self-stretch py-0.5">
                  <button type="button" onClick={() => onSelectArea(area)} className="block w-full min-w-0 text-left"><strong className="block truncate text-[11px]">{area.name}</strong><small className="mt-1 flex items-center gap-1 text-[8px] text-[#999]"><Icon name={SURFACE_TYPES.find((type) => type.value === area.type)?.icon || 'points'} size={11} /> {area.type} · {areaPoints.length}/4</small></button>
                  <div className="mt-1.5 flex items-center gap-0.5">
                    <button type="button" draggable onDragStart={(event) => handleLayerDragStart(event, area.id)} onDragEnd={finishLayerDrag} className="relative z-30 grid size-6 cursor-grab place-items-center rounded text-[#888] transition hover:bg-white hover:text-[#ef4444] active:cursor-grabbing" aria-label={`Reorder layer ${area.name}`} title="Drag to reorder layer"><Icon name="grip" size={14} /></button>
                    <button type="button" onClick={() => onDeleteArea(area.id)} className="relative z-30 grid size-6 place-items-center rounded text-[#888] transition hover:bg-white hover:text-[#ef4444]" aria-label={`Delete ${area.name}`} title="Delete area"><Icon name="trash" size={13} /></button>
                    <button type="button" onClick={() => startEditingArea(area)} className={`relative z-30 grid size-6 place-items-center rounded transition ${editingAreaId === area.id ? 'bg-white text-[#ef4444]' : 'text-[#888] hover:bg-white hover:text-[#ef4444]'}`} aria-label={`Edit ${area.name}`} title="Edit area"><Icon name="edit" size={13} /></button>
                    <button type="button" onClick={() => onOpenPerspective(area)} disabled={!maskReady} className={`relative z-30 grid size-6 place-items-center rounded transition ${isCurrent && pointsEditorAreaId === area.id ? 'bg-[#ef4444] text-white shadow-[0_2px_7px_rgba(239,68,68,.25)]' : 'text-[#888] hover:bg-white hover:text-[#ef4444]'} disabled:cursor-not-allowed disabled:opacity-40`} aria-label={`Open Perspective Transform for ${area.name}`} title={maskReady ? 'Perspective Transform' : 'Wait for surface mask'}><Icon name="points" size={13} /></button>
                  </div>
                  {maskStates[area.id]?.status === 'loading' && <small className="mt-1 block truncate text-[7px] font-semibold text-[#ef4444]">Generating mask…</small>}
                  {maskReady && <small className={`mt-1 block truncate text-[7px] font-semibold ${areaPoints.length > 0 && !pointsConfirmed ? 'text-[#b46a31]' : 'text-[#568638]'}`}>{selectedProduct ? `${selectedProduct.name} applied` : areaPoints.length === 4 && !pointsConfirmed ? 'Open Perspective Transform to confirm' : areaPoints.length > 0 && !pointsConfirmed ? `${areaPoints.length}/4 points saved` : 'Mask ready'}</small>}
                  {maskStates[area.id]?.status === 'error' && <small className="mt-1 block truncate text-[7px] font-semibold text-[#ef4444]" title={maskStates[area.id].error}>Mask failed</small>}
                </div>
                {pointsConfirmed && <button type="button" onClick={() => onOpenProducts(area)} className={`relative z-30 min-w-[82px] rounded-full px-3 py-2 text-[8px] font-semibold transition ${selectedProduct ? 'bg-[#f0e5e4] text-[#777] hover:bg-[#eadad8]' : 'bg-black text-white hover:bg-[#222]'}`}>{selectedProduct ? 'Change product' : '+ Select product'}</button>}
              </div>
              {editingAreaId === area.id && (
                <div className="border-t border-[#f1cfcc] bg-[#fff8f7] px-3 pb-3 pt-3">
                  <form
                    onSubmit={(event) => { event.preventDefault(); saveEditedArea() }}
                    onKeyDown={(event) => { if (event.key === 'Escape') cancelEditingArea() }}
                    className="overflow-hidden rounded-xl border border-[#f0d4d1] bg-white shadow-[0_8px_22px_rgba(63,31,28,0.08)]"
                  >
                    <div className="flex items-center gap-2.5 border-b border-[#f2e5e3] bg-[linear-gradient(135deg,#fff7f6,#fff)] px-3 py-2.5">
                      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#ef4444] text-white shadow-[0_4px_10px_rgba(239,68,68,0.25)]"><Icon name="edit" size={13} /></span>
                      <span className="min-w-0 flex-1">
                        <strong className="block text-[10px] text-[#292929]">Edit surface area</strong>
                        <small className="mt-0.5 block truncate text-[7px] text-[#999]">Update the display name and surface type.</small>
                      </span>
                      <button type="button" onClick={cancelEditingArea} className="grid size-6 place-items-center rounded-full text-[15px] leading-none text-[#999] transition hover:bg-[#f5e8e7] hover:text-[#ef4444]" aria-label="Close edit form" title="Close">×</button>
                    </div>

                    <div className="space-y-3 p-3">
                      <label className="block text-[7px] font-bold uppercase tracking-[0.1em] text-[#777]">Area name
                        <span className={`mt-1.5 flex h-9 items-center rounded-lg border bg-[#fafafa] px-2.5 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-[#ef4444]/10 ${duplicateEditName ? 'border-[#ef4444]' : 'border-[#dedede] focus-within:border-[#ef4444]'}`}>
                          <Icon name="edit" size={12} />
                          <input value={editName} onChange={(event) => setEditName(event.target.value)} maxLength={30} aria-invalid={duplicateEditName} autoFocus className="ml-2 min-w-0 flex-1 border-0 bg-transparent text-[9px] font-semibold normal-case tracking-normal text-[#333] outline-none" />
                          <span className="ml-2 text-[7px] font-medium normal-case tracking-normal text-[#aaa]">{editName.length}/30</span>
                        </span>
                      </label>
                      {duplicateEditName && <p className="-mt-1.5 flex items-center gap-1 text-[8px] font-semibold text-[#ef4444]"><span className="grid size-3.5 place-items-center rounded-full bg-[#ef4444] text-[7px] text-white">!</span>This area name is already in use.</p>}

                      <label className="block text-[7px] font-bold uppercase tracking-[0.1em] text-[#777]">Surface type
                        <span className="mt-1.5 flex h-9 items-center rounded-lg border border-[#dedede] bg-[#fafafa] px-2.5 transition focus-within:border-[#ef4444] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#ef4444]/10">
                          <Icon name={SURFACE_TYPES.find((type) => type.value === editType)?.icon || 'points'} size={13} />
                          <select value={editType} onChange={(event) => setEditType(event.target.value)} className="ml-2 min-w-0 flex-1 border-0 bg-transparent text-[9px] font-semibold normal-case tracking-normal text-[#333] outline-none">
                            {SURFACE_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                          </select>
                        </span>
                      </label>

                      <div className="flex items-center justify-between gap-3 border-t border-[#eee] pt-3">
                        <small className="max-w-[112px] text-[7px] leading-3 text-[#aaa]">Mask, points and product will stay unchanged.</small>
                        <span className="flex shrink-0 gap-1.5">
                          <button type="button" onClick={cancelEditingArea} className="h-8 rounded-lg border border-[#ddd] bg-white px-3 text-[8px] font-semibold text-[#666] transition hover:border-[#bbb] hover:bg-[#f7f7f7]">Cancel</button>
                          <button type="submit" disabled={!editName.trim() || duplicateEditName} className="flex h-8 items-center gap-1.5 rounded-lg bg-[#ef4444] px-3.5 text-[8px] font-bold text-white shadow-[0_5px_12px_rgba(239,68,68,0.22)] transition hover:bg-[#dc3838] disabled:cursor-not-allowed disabled:bg-[#d8d8d8] disabled:shadow-none"><span>Save changes</span><span aria-hidden="true">✓</span></button>
                        </span>
                      </div>
                    </div>
                  </form>
                </div>
              )}
              {showTextureAdjustment && selectedProduct && areaPoints.length === 4 && (
                <div className="border-t border-[#f1cfcc] px-3 pb-3 pt-2.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <div>
                      <strong className="block text-[9px]">Texture adjustment</strong>
                      <small className="mt-0.5 block text-[7px] text-[#999]">Adjust only {area.name}</small>
                    </div>
                    <button type="button" onClick={() => onResetTextureAdjustment(area)} className="grid size-6 place-items-center rounded text-[#888] hover:bg-white hover:text-[#ef4444]" aria-label={`Reset texture adjustment for ${area.name}`} title="Reset texture adjustment"><Icon name="reset" size={13} /></button>
                  </div>
                  <div className="grid gap-2.5 rounded-lg border border-[#ecd8d6] bg-white/80 p-2.5">
                    <TextureSlider label="Scale" value={adjustment.scale} displayValue={`${Math.round(adjustment.scale * 100)}%`} min={0.1} max={2} step={0.05} onChange={(value) => onTextureAdjustmentChange(area, 'scale', value)} />
                    <TextureSlider label="Rotate" value={adjustment.rotation} displayValue={`${adjustment.rotation}°`} min={-180} max={180} step={1} onChange={(value) => onTextureAdjustmentChange(area, 'rotation', value)} />
                    <TextureSlider label="Move X" value={adjustment.offsetX} displayValue={`${adjustment.offsetX}%`} min={-100} max={100} step={1} onChange={(value) => onTextureAdjustmentChange(area, 'offsetX', value)} />
                    <TextureSlider label="Move Y" value={adjustment.offsetY} displayValue={`${adjustment.offsetY}%`} min={-100} max={100} step={1} onChange={(value) => onTextureAdjustmentChange(area, 'offsetY', value)} />
                    <TextureSlider label="Lighting blend" value={adjustment.lighting ?? 1} displayValue={`${Math.round((adjustment.lighting ?? 1) * 100)}%`} min={0} max={2} step={0.05} onChange={(value) => onTextureAdjustmentChange(area, 'lighting', value)} />
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="shrink-0 border-t border-[#e6e6e6] bg-white px-3 py-2 shadow-[0_-6px_18px_rgba(0,0,0,0.04)]">
        <div className="mb-1 flex items-center justify-between text-[8px]"><strong className="text-[#444]">Area actions</strong><span className="tabular-nums text-[#888]">{areas.length}/{MAX_SURFACE_AREAS} areas</span></div>
        <div className="flex items-center gap-1">
          {multiSelectMode && <span className="text-[8px] font-semibold tabular-nums text-[#ef4444]">{selectedAreaIds.length} selected</span>}
          <div className="ml-auto flex items-center gap-1" aria-label="Bulk area actions">
            <button type="button" onClick={onDeleteSelectedAreas} disabled={!multiSelectMode || selectedAreaIds.length === 0} aria-label={`Delete ${selectedAreaIds.length} selected areas`} title="Delete selected areas" className="grid size-7 place-items-center rounded-md text-[#b44b46] transition hover:bg-[#fff0ef] hover:text-[#ef4444] disabled:cursor-not-allowed disabled:opacity-35"><Icon name="trash" size={15} /></button>
            <button type="button" onClick={onOpenProductsForSelectedAreas} disabled={!multiSelectMode || selectedAreaIds.length === 0} aria-label="Select product for selected areas" title="Select product for selected areas" className="grid size-7 place-items-center rounded-md text-[#555] transition hover:bg-[#f4f4f4] hover:text-[#ef4444] disabled:cursor-not-allowed disabled:opacity-35"><Icon name="products" size={15} /></button>
            <button type="button" onClick={() => setBulkTextureOpen(true)} disabled={!multiSelectMode || selectedAreaIds.length === 0} aria-label="Adjust texture for selected areas" title="Adjust texture for selected areas" className="grid size-7 place-items-center rounded-md text-[#555] transition hover:bg-[#f4f4f4] hover:text-[#ef4444] disabled:cursor-not-allowed disabled:opacity-35"><Icon name="adjust" size={15} /></button>
            <button type="button" onClick={() => { setBulkTextureOpen(false); onToggleMultiSelectMode() }} aria-label="Select mode" aria-pressed={multiSelectMode} title={multiSelectMode ? 'Exit select mode' : 'Enter select mode'} className={`grid size-7 place-items-center rounded-md border transition ${multiSelectMode ? 'border-[#242424] bg-[#242424] text-white hover:bg-black' : 'border-[#bcbcbc] bg-white text-[#242424] hover:bg-[#f5f5f5]'}`}><Icon name={multiSelectMode ? 'checkFilled' : 'check'} size={15} /></button>
          </div>
        </div>
      </div>
      {editingArea && (
        <div className="absolute inset-0 z-40 flex flex-col bg-white" role="region" aria-label={`Perspective Transform for ${editingArea.name}`}>
          <div className="flex min-h-[72px] items-center justify-between border-b border-[#e8e8e8] px-4">
            <div><p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#ef4444]">PERSPECTIVE TRANSFORM</p><div className="mt-1 flex items-center gap-1.5">{editingPointCount === 4 && confirmedPointsByArea[editingArea.id] && <span role="img" aria-label="Perspective verified" title="Perspective verified" className="text-[#4f86f7]"><Icon name="verifiedBadge" size={18} /></span>}<h2 className="text-sm font-bold">{editingArea.name}</h2></div></div>
            <button type="button" onClick={onCancelPointEditing} aria-label="Close Perspective Transform" title="Close" className="grid size-7 place-items-center rounded-full text-lg text-[#777] hover:bg-[#f4f4f4]">×</button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <div className="rounded-xl border border-[#f1d7d5] bg-[#fff8f7] p-3">
              <div className="flex items-center justify-between"><strong className="text-[11px]">Set perspective points</strong><span className="rounded-full bg-white px-2 py-1 text-[9px] font-bold tabular-nums text-[#ef4444]">{editingPointCount}/4</span></div>
              <p className="mt-2 text-[9px] leading-4 text-[#777]">{editingPointCount < 4 ? 'Click the four corners on the image. Drag a point to adjust it.' : 'Drag the points to refine the area, then press Done.'}</p>
              <div className="mt-3 grid grid-cols-4 gap-1.5" aria-label={`${editingPointCount} of 4 points placed`}>
                {[0, 1, 2, 3].map((index) => <span key={index} className={`h-1.5 rounded-full ${index < editingPointCount ? 'bg-[#ef4444]' : 'bg-[#e8d8d7]'}`} />)}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2"><p className="text-[9px] leading-4 text-[#888]">Points and lines are visible on the selected area.</p><button type="button" onClick={() => onResetPoints(editingArea)} disabled={editingPointCount === 0} aria-label="Reset perspective points" title="Reset points" className="grid size-7 shrink-0 place-items-center rounded-md text-[#777] hover:bg-[#fff0ef] hover:text-[#ef4444] disabled:cursor-not-allowed disabled:opacity-40"><Icon name="reset" size={15} /></button></div>
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-[#e8e8e8] bg-white p-3">
            <button type="button" onClick={onCancelPointEditing} className="h-9 rounded-lg border border-[#d8d8d8] bg-white text-[10px] font-semibold text-[#555] hover:bg-[#f7f7f7]">Close</button>
            <button type="button" disabled={editingPointCount !== 4} onClick={() => onConfirmPoints(editingArea.id)} className="h-9 rounded-lg bg-[#ef4444] text-[10px] font-bold text-white hover:bg-[#db3838] disabled:cursor-not-allowed disabled:bg-[#d6d6d6]">Done</button>
          </div>
        </div>
      )}
      {bulkTextureOpen && multiSelectMode && selectedAreaIds.length > 0 && (
        <div className="absolute inset-0 z-40 flex flex-col bg-white" role="region" aria-label="Texture adjustment for selected areas">
          <div className="flex min-h-[72px] items-center justify-between border-b border-[#e8e8e8] px-4">
            <div><p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#ef4444]">TEXTURE ADJUSTMENT</p><h2 className="mt-1 text-sm font-bold">{selectedAreaIds.length} selected areas</h2></div>
            <button type="button" onClick={() => setBulkTextureOpen(false)} aria-label="Close texture adjustment" title="Close" className="grid size-7 place-items-center rounded-full text-lg text-[#777] hover:bg-[#f4f4f4]">×</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <p className="mb-4 text-[9px] leading-4 text-[#777]">Move a slider to set the same value for every selected area.</p>
            <div className="space-y-5 rounded-xl border border-[#ecd8d6] bg-[#fffaf9] p-4">
              <TextureSlider label="Scale" value={bulkAdjustment.scale} displayValue={bulkDisplayValue('scale', (value) => `${Math.round(value * 100)}%`)} min={0.1} max={2} step={0.05} onChange={(value) => onBulkTextureAdjustmentChange('scale', value)} />
              <TextureSlider label="Rotate" value={bulkAdjustment.rotation} displayValue={bulkDisplayValue('rotation', (value) => `${value}°`)} min={-180} max={180} step={1} onChange={(value) => onBulkTextureAdjustmentChange('rotation', value)} />
              <TextureSlider label="Move X" value={bulkAdjustment.offsetX} displayValue={bulkDisplayValue('offsetX', (value) => `${value}%`)} min={-100} max={100} step={1} onChange={(value) => onBulkTextureAdjustmentChange('offsetX', value)} />
              <TextureSlider label="Move Y" value={bulkAdjustment.offsetY} displayValue={bulkDisplayValue('offsetY', (value) => `${value}%`)} min={-100} max={100} step={1} onChange={(value) => onBulkTextureAdjustmentChange('offsetY', value)} />
              <TextureSlider label="Lighting blend" value={bulkAdjustment.lighting ?? 1} displayValue={bulkDisplayValue('lighting', (value) => `${Math.round(value * 100)}%`)} min={0} max={2} step={0.05} onChange={(value) => onBulkTextureAdjustmentChange('lighting', value)} />
            </div>
            {selectedProductCount < selectedAreaIds.length && <p className="mt-4 text-[9px] leading-4 text-[#888]">Areas without a product will use these settings when a product is selected.</p>}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#e8e8e8] bg-white p-3">
            <button type="button" onClick={onResetBulkTextureAdjustment} className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-[9px] font-semibold text-[#777] hover:bg-[#f7f7f7]"><Icon name="reset" size={14} /> Reset all</button>
            <button type="button" onClick={() => setBulkTextureOpen(false)} className="h-9 min-w-20 rounded-lg bg-[#ef4444] px-4 text-[10px] font-bold text-white hover:bg-[#db3838]">Done</button>
          </div>
        </div>
      )}
    </aside>
  )
}
