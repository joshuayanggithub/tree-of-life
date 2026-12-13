async (page) => {
  // Runs the three interaction scripts and compares each result with the expected value.
  const out = {};
  for (const name of ['custom-test', 'custom-test2', 'tree-test']) {
    try {
      const r = await page.request.get('http://localhost:5173/.playwright-mcp/' + name + '.js?raw&t=' + Date.now());
      const src = JSON.parse((await r.text()).replace(/^export default /, '').replace(/;?\s*$/, ''));
      out[name] = JSON.parse(await eval('(' + src + ')')(page));
    } catch (e) { return JSON.stringify({ failed: [name + ' did not run: ' + String(e).slice(0, 400)] }); }
  }
  const a = out['custom-test'], b = out['custom-test2'], c = out['tree-test'];
  const bad = []; const ok = (n, v) => { if (!v) bad.push(n); };
  ok('t2', a.t2_title === 'I want to change the world'); ok('t3', a.t3_nodes === 11 && a.t3_edges === 11);
  ok('kb', a.kb_nodes === 13 && a.kb_overlaps.length === 0);
  ok('t4', a.t4_card.text === 'Knowledge compounds' && a.t4_leader === 1 && a.t4_card_moved.dx !== 0);
  ok('t5', a.t5_handle && a.t5_bend && a.t5_bend_same_after_move);
  ok('t6', a.t6_group_same && a.t6_click_selects.length === 2 && a.t6_group_moved_together > 0 && a.t6_back);
  ok('t7', a.t7_target_marked_bad === 1 && a.t7_toast === 'This connection makes a loop' && a.t7_edges_same && a.t7_valid_added);
  ok('t8', a.t8_toolbar === 1 && a.t8_node_fill === '#ff7a59'); ok('undo', a.undo.before - a.undo.after === 1 && a.undo.edgeColor === null);
  ok('pan', a.pan.dx === -40 && a.pan.dy === -60); ok('zoom', a.zoom[1] > a.zoom[0]); ok('reload', a.reload_keeps); ok('a.errors', a.errors.length === 0);
  ok('b.group', b.sel_two === 2 && b.group_same && b.click_selects.length === 2 && b.group_moved_together > 0 && b.back && b.front);
  ok('b.enter', b.entered.entered && b.second_dbl_edits && b.ungrouped); ok('b.color', b.edge_color === '#8a2be2' && b.undo_color.color === null);
  ok('b.delete', b.delete.nodes === 9 && b.delete.edges === 7 && b.delete_undone.nodes === 10 && b.delete_undone.edges === 10);
  ok('b.branch', b.branch.join() === 'career,give,impact'); ok('b.tidy', b.tidy_overlaps.length === 0 && b.tidy_parent_below_child); ok('b.errors', b.errors.length === 0);
  ok('c.undo', c.moved && c.undo_keeps_tree.look === 'tree' && c.undo_keeps_tree.nodeBack && c.redo_keeps_tree.nodeMovedAgain);
  ok('c.reset', c.reset_one_step.steps === 1 && c.reset_one_step.rootBelow); ok('c.turn', c.round_trip_same && c.turned.bend.perp === -0.25);
  ok('c.overflow', c.overflow.every(o => o.id === 'world' || o.id === 'health')); ok('c.errors', c.errors.length === 0);
  return JSON.stringify({ checks: 25, failed: bad, detail: bad.length ? out : undefined });
}
