// Exercise the same pointer-operated pickers and segments as a player.
module.exports = async function choose(page, selector, value) {
  const trigger = page.locator(selector)
  if ((await trigger.getAttribute('aria-haspopup')) === 'dialog') {
    await trigger.tap()
    await page.locator('#pickList [data-value="' + value + '"]').tap()
    await page.locator('#picker').waitFor({ state: 'hidden' })
  } else {
    await trigger.locator('[data-value="' + value + '"]').tap()
  }
}
