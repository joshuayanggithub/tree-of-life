async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/c-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const example = async () => { await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400); };
  const st = () => page.evaluate(() => { const s = window.tol.state(); return { nodes: Object.keys(s.doc.nodes).length, edges: Object.keys(s.doc.edges).length, past: s.past.length, future: s.future.length, sel: s.selection, editing: s.editing }; });
  const mid = async (id) => { const b = await page.locator(`[data-kind="node"][data-id="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const blank = () => page.mouse.click(1385, 700);
  const zoomTo = async (id, k) => { await page.evaluate(([id, k]) => { const s = window.tol.state(); const n = s.doc.nodes[id]; const el = document.querySelector('[data-testid="canvas"]'); window.tol.setView({ k, x: el.clientWidth / 2 - (n.x + n.w / 2) * k, y: el.clientHeight / 2 - (n.y + n.h / 2) * k }); }, [id, k]); await page.waitForTimeout(250); };
  await press('Tree'); await press('At bottom'); await example();
  // Escape cancels a new empty child; the parent is selected again.
  const s0 = await st(); let p = await mid('career'); await page.mouse.click(p.x, p.y); await page.keyboard.press('Tab'); await page.waitForTimeout(150); const s1 = await st(); await page.keyboard.press('Escape'); await page.waitForTimeout(150); const s2 = await st();
  out.cancelChild = { added: s1.nodes - s0.nodes, afterNodes: s2.nodes - s0.nodes, afterEdges: s2.edges - s0.edges, past: s2.past - s0.past, future: s2.future, sel: s2.sel, editing: s2.editing };
  // Escape keeps a new child that has text.
  await page.keyboard.press('Tab'); await page.keyboard.type('Keep me'); await page.keyboard.press('Escape'); await page.waitForTimeout(150); const s3 = await st(); out.keepWithText = s3.nodes - s0.nodes; await page.keyboard.press('Meta+z');
  // Escape on an old node with the text removed keeps the node.
  await blank(); p = await mid('exercise'); await page.mouse.dblclick(p.x, p.y); await page.keyboard.press('Backspace'); await page.keyboard.press('Escape'); await page.waitForTimeout(150); out.oldNodeStays = (await st()).nodes - s0.nodes; await page.keyboard.press('Meta+z');
  // Double-click the canvas then Escape leaves no node.
  await blank(); await page.mouse.dblclick(1200, 300); await page.waitForTimeout(150); const s4 = await st(); await page.keyboard.press('Escape'); await page.waitForTimeout(150); const s5 = await st(); out.cancelRoot = { added: s4.nodes - s0.nodes, after: s5.nodes - s0.nodes };
  // Progress
  out.progress = await page.locator('.cp-progress').textContent();
  p = await mid('foodbank'); await page.mouse.click(p.x, p.y); await page.keyboard.press('d'); await page.waitForTimeout(400); out.progressAfter = await page.locator('.cp-progress').textContent(); await blank();
  await page.screenshot({ path: S + 'top.png', clip: { x: 0, y: 0, width: 1400, height: 110 } });
  await press('Minimal'); await page.waitForTimeout(300); await press('Tidy'); await page.waitForTimeout(400); await blank(); await page.screenshot({ path: S + 'min-tidy.png' });
  await zoomTo('research', 1.5); await page.screenshot({ path: S + 'min-research.png' });
  p = await mid('research'); await page.mouse.move(p.x, p.y); await page.waitForTimeout(200); await page.screenshot({ path: S + 'min-hover.png', clip: { x: p.x - 300, y: p.y - 160, width: 600, height: 320 } });
  await page.keyboard.press('Meta+z'); await press('Tree'); await press('Fit');
  out.errors = errors; return JSON.stringify(out);
}
