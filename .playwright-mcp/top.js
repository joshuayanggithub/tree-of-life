async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/tp-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Tree'); await press('At top');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(500);
  await page.mouse.click(1385, 860);
  await page.screenshot({ path: S + 'tree.png' });
  await press('Minimal'); await page.waitForTimeout(300); await page.screenshot({ path: S + 'min.png' });
  await press('Tree'); await press('At bottom');
  await page.setViewportSize({ width: 720, height: 700 }); await press('Fit'); await page.waitForTimeout(200);
  await page.evaluate(() => { const v = window.tol.state().view; window.tol.setView({ ...v, k: 0.4 }); }); await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(200);
  await page.evaluate(() => { const v = window.tol.state().view; window.tol.setView({ ...v, k: 0.4 }); }); await page.waitForTimeout(250);
  await page.screenshot({ path: S + 'narrow-hint.png' });
  await page.setViewportSize({ width: 1400, height: 900 }); await press('Fit');
  return JSON.stringify({ errors });
}
