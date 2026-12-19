import { sheet, dismiss } from './picker.js'
import { packages, prices, purchase, showroom } from './garage.js'
import { models } from './stages.js'
import { GameButton, glyph } from './game-button.js'

export const money = (amount) => amount.toLocaleString('en-US') + ' NC'

export function workshop(trigger, garage, index, commit) {
  const car = models[index],
    offer = showroom[car.voice],
    spec = garage.cars[car.voice]
  sheet(trigger, car.name, (rows) => {
    const panel = document.createElement('div')
    panel.className = 'shop'
    panel.innerHTML = `<div class="funds">NITRO COINS <span class="wallet">${money(garage.coins)}</span></div>
    <div class="parts"></div>
    <div class="invoice" aria-live="polite"></div>`
    rows.append(panel)
    const parts = panel.querySelector('.parts')
    const invoice = panel.querySelector('.invoice')
    function confirm(key, price, title) {
      const enough = price <= garage.coins
      invoice.innerHTML = `<div>${enough ? 'After purchase · ' + money(garage.coins - price) : money(price - garage.coins) + ' more needed · Earn coins by clearing levels'}</div>
       <button class="primary" id="pay" ${enough ? '' : 'disabled'}>${title.toUpperCase()} · ${money(price)}</button>`
      GameButton.mount(invoice)
      const pay = invoice.querySelector('#pay')
      pay.onclick = () => {
        if (pay.disabled || !purchase(garage, index, key, price)) return
        pay.disabled = true
        dismiss()
        commit()
      }
    }
    if (!spec) {
      parts.innerHTML = `<div class="offer"><b>${offer.name.toUpperCase()}</b> ${offer.effect}<p>Unlock this car, its paint options and nine upgrades.</p></div>`
      confirm('car', offer.price, 'Buy & equip')
      return
    }
    for (const { key, name, effect } of packages) {
      const level = spec[key],
        price = prices[level]
      const row = GameButton(document.createElement('button'), 'ghost')
      row.dataset.part = key
      row.innerHTML = `<span><b>${name.toUpperCase()}</b><i aria-label="Level ${level} of 3" style="--level:${level}"></i><small>${effect}</small></span><strong>${price ? money(price) : 'MAX ' + glyph('check')}</strong>`
      row.disabled = !price
      row.onclick = () => {
        for (const button of parts.children)
          button.setAttribute('aria-pressed', button === row)
        confirm(key, price, name + ' ' + (level + 1) + '/3')
        invoice.scrollIntoView({ block: 'nearest' })
      }
      parts.append(row)
    }
    invoice.textContent = parts.querySelector('button:enabled')
      ? 'Choose an upgrade to review the cost.'
      : 'All upgrades installed.'
  })
}
