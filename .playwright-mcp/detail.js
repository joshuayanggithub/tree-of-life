async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/d-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const example = async () => { await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400); };
  const mid = async (id) => { const b = await page.locator(`[data-kind="node"][data-id="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const blank = () => page.mouse.click(1385, 700);
  const zoomTo = async (id, k) => { await page.evaluate(([id, k]) => { const s = window.tol.state(); const n = s.doc.nodes[id]; const el = document.querySelector('[data-testid="canvas"]'); const view = { k, x: el.clientWidth / 2 - (n.x + n.w / 2) * k, y: el.clientHeight / 2 - (n.y + n.h / 2) * k }; window.tol.setView(view); }, [id, k]); await page.waitForTimeout(250); };
  await press('Tree'); await press('At bottom'); await example();
  let p = await mid('foodbank'); await page.mouse.click(p.x, p.y); await press('Mark as done'); await blank(); await page.waitForTimeout(3000);
  await zoomTo('hunger', 1.5); await page.screenshot({ path: S + 'tree-hunger.png' });
  await zoomTo('world', 1.5); await page.screenshot({ path: S + 'tree-world.png' });
  await zoomTo('research', 1.5); await page.screenshot({ path: S + 'tree-research.png' });
  await press('Minimal'); await page.waitForTimeout(300);
  await zoomTo('research', 1.5); await page.screenshot({ path: S + 'min-research.png' });
  await zoomTo('hunger', 1.5); await page.screenshot({ path: S + 'min-hunger.png' });
  await press('Tree'); await press('Fit');
  return JSON.stringify({ errors });
}
