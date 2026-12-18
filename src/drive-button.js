/*
From Uiverse.io by Z4drus - https://uiverse.io/Z4drus/tough-sloth-76
MIT License, Copyright (c) Z4drus (Z4drus)
*/

// Keep the native button, its accessible name and its pointer capture target.
// The steering chevrons and the pedal icons share one set of moving layers.
export function mountDriveButton(button) {
  const face = document.createElement('span')
  face.className = 'driveFace'
  face.append(...button.childNodes)
  button.append(face)
  for (const type of ['driveRim', 'driveBase']) {
    const layer = document.createElement('span')
    layer.className = type
    layer.setAttribute('aria-hidden', 'true')
    button.append(layer)
  }
}
