async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/x-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const example = async () => { await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400); };
  const st = () => page.evaluate(() => { const s = window.tol.state(); return { nodes: Object.keys(s.doc.nodes).length, sel: s.selection, editing: s.editing, done: s.doc.nodes.foodbank?.done === true, past: s.past.length }; });
  const mid = async (id) => { const b = await page.locator(`[data-kind="node"][data-id="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const blank = () => page.mouse.click(1385, 700);
  const item = (name) => page.getByRole('menuitem', { name });
  await press('Tree'); await press('At bottom'); await example();
  // Node menu
  let p = await mid('foodbank'); await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(200);
  out.nodeMenu = await page.locator('.cp-menu [role="menuitem"]').allTextContents(); out.selAfterRight = (await st()).sel;
  await page.screenshot({ path: S + 'menu-node.png', clip: { x: 500, y: 44, width: 700, height: 520 } });
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); out.focusAfterArrows = await page.evaluate(() => document.activeElement?.textContent);
  await page.keyboard.press('Enter'); await page.waitForTimeout(200); out.doneFromMenu = (await st()).done; out.menuClosed = await page.locator('.cp-menu').count() === 0;
  // Escape closes the menu and keeps the selection
  await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(150); await page.keyboard.press('Escape'); await page.waitForTimeout(100); out.escape = { closed: await page.locator('.cp-menu').count() === 0, sel: (await st()).sel };
  // Goal menu has "Delete with the branch"
  p = await mid('hunger'); await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(150); out.goalMenu = await page.locator('.cp-menu [role="menuitem"]').allTextContents(); await page.keyboard.press('Escape');
  // Edge menu
  const e = await page.evaluate(() => { const el = document.querySelector('[data-kind="edge"][data-id="world-knowledge"]'); const pt = el.getPointAtLength(el.getTotalLength() * 0.45); const m = el.getScreenCTM(); return { x: pt.x * m.a + m.e, y: pt.y * m.d + m.f }; });
  await page.mouse.click(e.x, e.y, { button: 'right' }); await page.waitForTimeout(150); out.edgeMenu = await page.locator('.cp-menu [role="menuitem"]').allTextContents(); await page.screenshot({ path: S + 'menu-edge.png', clip: { x: Math.max(0, e.x - 200), y: Math.max(44, e.y - 150), width: 640, height: 400 } }); await page.keyboard.press('Escape');
  // Canvas menu at the bottom right corner stays in the window, and adds a goal
  await blank(); const n0 = (await st()).nodes; await page.mouse.click(1380, 820, { button: 'right' }); await page.waitForTimeout(150); const mb = await page.locator('.cp-menu').boundingBox(); out.canvasMenu = await page.locator('.cp-menu [role="menuitem"]').allTextContents(); out.inWindow = mb.x + mb.width <= 1400 && mb.y + mb.height <= 900;
  await page.screenshot({ path: S + 'menu-canvas.png', clip: { x: 900, y: 500, width: 500, height: 400 } });
  await item('Add a goal here').click(); await page.waitForTimeout(200); await page.keyboard.type('From the menu'); await page.keyboard.press('Enter'); out.addedRoot = (await st()).nodes - n0;
  await page.keyboard.press('Meta+z'); await page.keyboard.press('Meta+z'); await blank();
  // A button with keyboard focus gets Enter: Tab to Undo is disabled-safe, thus use the File button.
  await blank(); await page.locator('.cp-brand').click().catch(() => {});
  await page.getByRole('button', { name: 'File' }).focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
  out.focusBeforeEnter = await page.evaluate(() => document.activeElement?.textContent?.trim());
  await page.keyboard.press('Enter'); await page.waitForTimeout(150); out.fileMenuByEnter = await page.getByRole('menuitem', { name: 'Load the example' }).count();
  await page.keyboard.press('Escape'); await blank();
  out.finalNodes = (await st()).nodes;
  // Far view: the reasons hide below 50% zoom.
  await page.evaluate(() => { const v = window.tol.state().view; window.tol.setView({ x: v.x * 0.5 + 350, y: v.y * 0.5 + 250, k: v.k * 0.55 }); }); await page.waitForTimeout(400);
  out.farCardOpacity = await page.evaluate(() => getComputedStyle(document.querySelector('.cp-card')).opacity);
  await page.screenshot({ path: S + 'far.png' });
  await page.getByRole('button', { name: 'Fit', exact: true }).click(); await page.waitForTimeout(300);
  out.nearCardOpacity = await page.evaluate(() => getComputedStyle(document.querySelector('.cp-card')).opacity);
  // Narrow window
  await page.setViewportSize({ width: 880, height: 700 }); await page.getByRole('button', { name: 'Fit', exact: true }).click(); await page.waitForTimeout(300);
  out.narrowProgress = await page.locator('.cp-progress').innerText();
  await page.screenshot({ path: S + 'narrow.png' });
  await page.setViewportSize({ width: 1400, height: 900 }); await page.getByRole('button', { name: 'Fit', exact: true }).click(); await page.waitForTimeout(200);
  // Minimal mode after Tidy
  await press('Minimal'); await press('Tidy'); await page.waitForTimeout(400);
  out.rootTops = await page.evaluate(() => { const s = window.tol.state(); const kids = new Set(Object.values(s.doc.edges).map((e) => e.child)); return Object.values(s.doc.nodes).filter((n) => !kids.has(n.id)).map((n) => Math.round(n.y + n.h)); });
  await page.screenshot({ path: S + 'min-tidy.png' });
  await press('At top'); await page.waitForTimeout(300); await page.screenshot({ path: S + 'min-tidy-top.png' });
  await press('At bottom'); await page.waitForTimeout(300);
  await page.keyboard.press('Meta+z'); await page.keyboard.press('Meta+z'); await page.keyboard.press('Meta+z'); await press('Tree'); await blank();
  out.errors = errors; return JSON.stringify(out);
}
