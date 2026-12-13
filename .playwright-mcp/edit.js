async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/e-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const example = async () => { await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400); };
  const box = (id) => page.locator(`[data-kind="node"][data-id="${id}"]`).boundingBox();
  const mid = async (id) => { const b = await box(id); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const blank = () => page.mouse.click(1385, 700);
  const clipAt = (p, w = 640, h = 360) => ({ x: Math.max(0, Math.min(1400 - w, p.x - w / 2)), y: Math.max(0, Math.min(900 - h, p.y - h / 2)), width: w, height: h });
  for (const look of ['Tree', 'Minimal']) {
    await press(look); await press('At bottom'); await example(); await blank(); await page.keyboard.press('Meta+1'); await page.waitForTimeout(200);
    const tag = look === 'Tree' ? 't' : 'm';
    let p = await mid('impact'); await page.mouse.dblclick(p.x, p.y); await page.waitForTimeout(250); await page.screenshot({ path: S + tag + '-edit-goal.png', clip: clipAt(p) }); await page.keyboard.press('Escape');
    p = await mid('exercise'); await page.mouse.dblclick(p.x, p.y); await page.waitForTimeout(250); await page.keyboard.press('ArrowRight'); await page.screenshot({ path: S + tag + '-edit-leaf.png', clip: clipAt(p) }); await page.keyboard.press('Escape');
    const c = await page.locator('[data-kind="card"][data-id="world-impact"]').boundingBox(); const cp = { x: c.x + c.width / 2, y: c.y + c.height / 2 };
    await page.mouse.click(cp.x, cp.y); await page.waitForTimeout(250); await page.screenshot({ path: S + tag + '-card-selected.png', clip: clipAt(cp) });
    await page.mouse.dblclick(cp.x, cp.y); await page.waitForTimeout(250); await page.screenshot({ path: S + tag + '-card-edit.png', clip: clipAt(cp) }); await page.keyboard.press('Escape'); await blank();
    // a new child being typed
    p = await mid('exercise'); await page.mouse.click(p.x, p.y); await page.keyboard.press('Tab'); await page.waitForTimeout(300); const sel = await page.evaluate(() => window.tol.state().selection[0]); const nb = await box(sel); await page.screenshot({ path: S + tag + '-new-child.png', clip: clipAt({ x: nb.x + nb.width / 2, y: nb.y + nb.height / 2 + 60 }, 640, 420) }); await page.keyboard.press('Escape'); await blank();
    // multi-selection
    await page.keyboard.press('Meta+0'); await page.waitForTimeout(200); await page.mouse.move(60, 120); await page.mouse.down(); await page.mouse.move(500, 380, { steps: 5 }); await page.waitForTimeout(100); await page.screenshot({ path: S + tag + '-marquee.png' }); await page.mouse.up(); await page.waitForTimeout(200); await page.keyboard.press('Meta+g'); await page.waitForTimeout(200); await page.screenshot({ path: S + tag + '-group.png' }); await page.keyboard.press('Meta+z'); await blank();
  }
  await press('Tree'); await press('Fit');
  out.errors = errors; return JSON.stringify(out);
}
