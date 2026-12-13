async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/hd-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Tree'); await press('At bottom');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400);
  await page.mouse.click(1385, 700);
  await press('Reasons'); await page.waitForTimeout(150);
  out.reasonsOff = await page.evaluate(() => window.tol.state().doc.settings.showReasons);
  const e = await page.evaluate(() => { const el = document.querySelector('[data-kind="edge"][data-id="world-knowledge"]'); const pt = el.getPointAtLength(el.getTotalLength() * 0.45); const m = el.getScreenCTM(); return { x: pt.x * m.a + m.e, y: pt.y * m.d + m.f }; });
  await page.mouse.dblclick(e.x, e.y); await page.waitForTimeout(200);
  out.editing = await page.evaluate(() => window.tol.state().editing);
  out.textareaVisible = await page.evaluate(() => { const t = document.querySelector('.cp-card textarea'); if (!t) return 'none'; const r = t.getBoundingClientRect(); const cs = getComputedStyle(t.closest('.cp-card')); return { w: Math.round(r.width), h: Math.round(r.height), opacity: cs.opacity, display: cs.display, visibility: cs.visibility }; });
  await page.screenshot({ path: S + 'edit.png' });
  await page.keyboard.type('A new reason'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  out.saved = await page.evaluate(() => window.tol.state().doc.edges['world-knowledge'].card?.text);
  out.reasonsAfter = await page.evaluate(() => window.tol.state().doc.settings.showReasons);
  await page.screenshot({ path: S + 'after.png' });
  if (out.reasonsAfter === false) await press('Reasons');
  out.errors = errors; return JSON.stringify(out);
}
