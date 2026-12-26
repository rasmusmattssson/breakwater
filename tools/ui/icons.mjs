// Contact sheet of every icon, large and at the size of the kill feed.
export default async ({ page, run }) => {
  await run(async () => {
    const { weaponIcon, icon, bow, ICON_IDS } = await import('/src/ui/icons.js')
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99;background:linear-gradient(#0d1730 70%,#e6edf8);padding:20px;color:#f7f2e6;display:flex;flex-wrap:wrap;gap:22px;align-content:flex-start'
    d.innerHTML = '<style>.gun{height:80px;display:block}.ico{width:80px;height:80px;display:block}.s .gun{height:18px}.s .ico{width:22px;height:22px}.s{display:flex;gap:16px;width:100%;align-items:center}</style>'
      + ICON_IDS.guns.map((i) => weaponIcon(i)).join('') + ICON_IDS.small.map((i) => icon(i)).join('') + '<div class="s">' + ICON_IDS.guns.map((i) => weaponIcon(i)).join('') + ICON_IDS.small.map((i) => icon(i)).join('') + '</div><div class="s">' + bow('red') + bow('gold') + '</div><style>.bow{width:260px}</style>'
    document.body.append(d)
  })
  await page.screenshot({ path: 'shots/xmas/ui/icons.png' })
}
