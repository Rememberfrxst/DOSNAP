import { mountDriveButton } from './drive-button.js'

// Enhance static controls and screen templates in place. Native buttons retain
// accessible names, focus, keyboard activation and pointer capture.
const iconNames = {
  close: 'M6 6l12 12M6 18L18 6',
  prev: 'M15.5 4L7.5 12l8 8',
  next: 'M8.5 4l8 8-8 8',
  down: 'M5 9l7 7 7-7',
  check: 'M4 12l5.5 5.5L20 6',
  lock: 'M8 10V7a4 4 0 0 1 8 0v3 M6 10h12v10H6z M12 14v2',
  flag: 'M5 21V3m0 1c6-4 10 4 16 0v10c-6 4-10-4-16 0',
  arrow: 'M3 12h17M13 5l7 7-7 7',
  bottle: 'M9 3h6M9 6h6l3 4v11H6V10zM13 10l-3 4h4l-3 4',
  edit: 'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',
}
export function glyph(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${iconNames[name]}"/></svg>`
}
export function GameButton(button, variant) {
  if (button.hasAttribute('data-key')) {
    variant = 'drive'
    if (!button.querySelector('.driveFace')) mountDriveButton(button)
  }
  button.type = 'button'
  button.dataset.variant = variant
  button.classList.add('gameButton')
  if (button.disabled && !button.querySelector('.lock'))
    button.insertAdjacentHTML(
      'beforeend',
      '<span class="lock">' + glyph('lock') + '</span>',
    )
  return button
}
GameButton.mount = (root) => {
  for (const b of root.querySelectorAll('button:not(.gameButton)')) {
    const variant =
      b.dataset.variant ||
      (b.matches('.primary,#chooseCar,#saveLayout')
        ? 'primary'
        : b.matches(
              '.tools button,#closePanel,#dismissPicker,#prev,#next,#prevCar,#nextCar',
            )
          ? 'icon'
          : b.matches(
                'nav button,#restart,#tune,#home,#editLayout,#clearLayout,#region,#skip',
              )
            ? 'secondary'
            : 'ghost')
    GameButton(b, variant)
  }
}
export function feedback(sound, prefs) {
  GameButton.mount(document)
  function cue(b) {
    if (!b || b.disabled) return
    if (prefs.haptics) {
      if (window.CoastFeedback) window.CoastFeedback.tap()
      else navigator.vibrate?.(8)
    }
    sound.open()
    sound.click()
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      const b = e.target.closest('#touch button')
      if (b && !document.body.classList.contains('editing')) cue(b)
    },
    true,
  )
  document.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('button')
      if (!b || (b.closest('#touch') && e.detail)) return
      cue(b)
    },
    true,
  )
}
