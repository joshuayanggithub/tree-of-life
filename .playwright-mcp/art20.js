async (page) => {
  // A screenshot of each art option (whole tree, and a near view), then contact sheets of six.
  const D = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'Tree', exact: true }).click();
  await page.getByRole('button', { name: 'At bottom', exact: true }).click();
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(500);
  for (const id of ['exercise', 'foodbank']) { const b = await page.locator('[data-kind="node"][data-id="' + id + '"]').boundingBox(); if (b) { await page.mouse.click(b.x + b.width / 2 + 30, b.y + b.height / 2); await page.keyboard.press('d'); } }
  await page.mouse.click(1385, 880); await page.waitForTimeout(200);
  const ids = await page.evaluate(() => [...document.querySelectorAll('.cp-art-pick option')].map(o => [o.value, o.textContent]));
  const shots = [];
  for (const [id, label] of ids) {
    await page.locator('.cp-art-pick select').selectOption(id); await page.waitForTimeout(350);
    await page.keyboard.press('Meta+0'); await page.waitForTimeout(300);
    const n = label.slice(0, 2);
    await page.screenshot({ path: D + 'a20-' + n + '-' + id + '.png', clip: { x: 0, y: 44, width: 1400, height: 856 } });
    await page.evaluate(() => { const st = window.tol.state(); const n = st.doc.nodes.hunger; window.tol.setView({ k: 1.3, x: 700 - (n.x + n.w / 2) * 1.3, y: 430 - (n.y + n.h / 2) * 1.3 }); }); await page.waitForTimeout(250);
    await page.screenshot({ path: D + 'a20-' + n + '-' + id + '-close.png', clip: { x: 0, y: 44, width: 1400, height: 856 } });
    shots.push([id, label]);
  }
  await page.locator('.cp-art-pick select').selectOption('classic');
  for (let i = 0; i < 2; i++) await page.keyboard.press('Meta+z');
  // Contact sheets: six options a sheet, 3 by 2, each at half size with its number and name.
  const sheet = async (list, name, suffix) => {
    const imgs = [];
    for (const [id, label] of list) { const r = await page.request.get('http://localhost:5173/.playwright-mcp/shots/a20-' + label.slice(0, 2) + '-' + id + suffix + '.png?t=' + Date.now()); imgs.push(['data:image/png;base64,' + (await r.body()).toString('base64'), label]); }
    const p2 = await page.context().newPage(); await p2.setViewportSize({ width: 2100, height: 856 });
    await p2.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,700px);background:#000">' + imgs.map(([src, label]) => '<div style="position:relative;width:700px;height:428px;overflow:hidden"><img src="' + src + '" style="width:700px;height:428px"><span style="position:absolute;left:8px;top:8px;background:rgba(0,0,0,.75);color:#fff;font:600 15px system-ui;padding:3px 7px;border-radius:3px">' + label + '</span></div>').join('') + '</body>');
    await p2.waitForTimeout(300); await p2.screenshot({ path: D + name }); await p2.close();
  };
  for (let i = 0; i < shots.length; i += 6) {
    await sheet(shots.slice(i, i + 6), 'sheet-' + (i / 6 + 1) + '.png', '');
    await sheet(shots.slice(i, i + 6), 'sheet-' + (i / 6 + 1) + '-close.png', '-close');
  }
  return JSON.stringify({ count: shots.length, errors });
}
