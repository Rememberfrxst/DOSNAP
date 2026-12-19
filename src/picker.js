import { GameButton, glyph } from './game-button.js'
const modal = document.getElementById('picker')
const rows = document.getElementById('pickList')
const closeButton = document.getElementById('dismissPicker')
let closing, restore
export function dismiss() {
  if (!modal.open) return false
  if (!closing) {
    modal.classList.add('leaving')
    closing = setTimeout(
      () => {
        modal.close()
        modal.classList.remove('leaving')
        closing = undefined
        if (restore?.isConnected) restore.focus({ preventScroll: true })
      },
      matchMedia('(prefers-reduced-motion:reduce)').matches
        ? 0
        : parseFloat(getComputedStyle(modal).getPropertyValue('--exit')),
    )
  }
  return true
}
closeButton.onclick = dismiss
modal.addEventListener('cancel', (e) => {
  e.preventDefault()
  dismiss()
})
modal.onclick = (e) => {
  if (e.target === modal) dismiss()
}
export function sheet(trigger, title, populate) {
  if (modal.open) return
  restore = trigger
  document.getElementById('pickTitle').textContent = title
  rows.replaceChildren()
  populate(rows)
  modal.showModal()
  const selected = rows.querySelector('[aria-pressed=true]') || closeButton
  selected.focus({ preventScroll: true })
  selected.scrollIntoView({ block: 'nearest' })
}
export function picker(trigger, title, values, current, onSelect) {
  return sheet(trigger, title, (rows) => {
    for (const [key, label] of values) {
      const row = GameButton(document.createElement('button'), 'ghost')
      row.dataset.value = key
      row.setAttribute('aria-pressed', key === current)
      row.textContent = label
      if (key === current) row.insertAdjacentHTML('beforeend', glyph('check'))
      row.onclick = () => {
        if (closing) return
        dismiss()
        if (key !== current) onSelect(key)
      }
      rows.append(row)
    }
  })
}
