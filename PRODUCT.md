# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: the owner of the tool. It is a personal tool on the owner's own computer. No other person uses it, and it is not a public product.

The owner comes to the tool for regular, short visits. In each visit they look at their actions, mark the completed actions as done, and adjust the tree.

## Product Purpose

Tree of Life shows the owner's life goals as a graph that they can edit visually. A root is a primary cause (for example, "I want to help change the world"). Each root goes through more specific ideas to actions that the owner can do. The owner describes it as a Maslow-type hierarchy of needs in the form of a tree.

The tool exists so that the owner can see why each action is important, and which actions serve each goal.

Success: in a short visit, the owner can see their actions, mark the completed ones, and change the tree with little effort. Each action stays connected to the reason for it.

## Positioning

Three things make Tree of Life different from a mind-map tool or a diagram tool. The owner confirmed that each one must stay true.

1. **Reasons on edges.** Each connection can hold the reason why the lower item serves the higher goal (for example, "world hunger is the most important problem").
2. **Goals end in actions.** Each branch goes from a primary cause down to an action that the owner can do.
3. **The tree metaphor.** The graph looks like a living tree: roots, branches, leaves, and fruit.

Free visual editing (position, bend, colour, group, layer order) is a necessary capability. The owner did not select it as a thing that makes the product different.

## Operating Context

- The owner starts the tool with `npm start` in the project folder and opens http://localhost:5173. The port is fixed, because the browser keeps the saved tree for one address and one port.
- The tool has no server and no account. The tree is saved automatically in the browser.
- The owner uses a desktop browser with a mouse or trackpad and a keyboard.

## Capabilities and Constraints

Confirmed structure:

- A directed graph without cycles. One item can have many parents. Many roots are permitted.
- The tool calculates the role of each node: root (no parent), middle, or leaf (no child). A leaf is an action.
- An action can be marked as done.
- A node has a title and an optional description.
- An edge is stored as parent goal → child item. The node where an edge drag starts is the goal. The default arrowhead points from the action to the goal.
- The text of an edge is a card that the owner can move away from the edge.

Confirmed editing behaviour:

- The owner positions items manually. A "Tidy" command arranges the selection or the full graph.
- A drag moves one node only. "Select branch" selects a node and all items below it.
- The tool refuses a connection that makes a loop, and it shows the path of the loop.
- The owner can bend edges, set free colours, group items, change the layer order, turn a node, and scale a node. The box turns with its text, about its centre; the edges attach to the turned border. A "Turn 90°" button turns by a quarter turn, and the round handle at the bottom right gives any angle (Shift: steps of 15°; a double-click makes the node level). The four corner handles scale the box and its text together, from 50% to 300%, and keep the opposite corner fixed (a double-click gives the normal size). The side handles still set only the width. During a text edit the node stays turned and scaled. When the text of a turned node gets more or fewer lines, the border nearest to its parent stays where it is. In Tree mode the trunk stays upright under a turned root, and the root label paints over its top end. When one node is selected, the status bar names its handles. Trees saved with the old "turned text" change into turned boxes when they load.
- An item with many parents has one main branch. The owner can choose which edge is the main branch.

Confirmed modes:

- The tool has two modes for the same graph. The owner can change the mode at any time.
- **Tree:** the graph shows as a tree of life. From a distance it must look like a tree, not like boxes and arrows: a trunk, limbs, a crown of leaves, and fruit.
- **Minimal:** a blank canvas with only text and arrows. A node has no border, no outline, and no fill colour.
- The owner can show or hide the text of the edges (the reasons) in the two modes.

Confirmed storage:

- Automatic save in the browser.
- JSON file export and import, and PNG and SVG export, are planned and not built.

Built in the UI/UX polish pass of 2026-12-13, not yet reviewed by the owner:

- The selection toolbar is a strip at the top of the canvas. It does not cover nodes.
- A right-click opens a menu of the commands for the item, or for the canvas.
- A one-click control on each action, and the D key, mark the action as done. In Tree mode a faint empty circle shows this control on each open action at rest; in Minimal mode it shows on hover and selection only. On a done action, the check mark before the title is the control. These controls act on a click; a drag that starts on them moves the node. "Mark as done" is the first command in the toolbar of an action. The top bar shows "n of m actions done".
- Option (Alt) and the arrow keys move the selection between near nodes. A screen reader hears the selected item.
- A reason is put on a free part of its own edge, away from the other edges.
- File menu: "New empty tree" and "Load the example". Each one can be undone. An empty canvas shows a first-goal prompt, and Enter starts the first goal.
- "+ Goal" and a double-click on the canvas add a root. Escape in a new, empty node removes it.
- Tidy puts all roots on one line, and it takes an edge around a node that is not one of its ends. A bend that the owner made stays.
- Below 50% zoom the reasons and the empty done circles hide, so that the shape of the graph shows.
- Tidy keeps the left-to-right order of the nodes on each level when that order adds no crossings and does not make the edges much longer.
- In Minimal mode the arrows end near the text (less space above and below the text).
- The toolbar command and the handle that turn a node have a new icon: a letter T with a turn arrow. Below 50% zoom the turn handle hides. The node handles keep one size on the screen at each zoom, and they do not cover the text.
- "Bring to front" and "Send to back" use layer icons. The edge toolbar says "Add a reason", as the right-click menu does.
- The example (on the first visit, and from "Load the example") uses the Tidy layout in Minimal mode, and the tree layout in Tree mode.
- "Mark as done" in the toolbar has a check icon.
- The progress ring is light until all actions are done, so that it does not look like the done control of an action.
- Layout changes, undo, and view changes are animated. With the system setting for reduced motion, they are immediate.

Terms: root, middle node, leaf, action, goal, branch, main branch, vine, edge text card, Tidy, done.

Not decided:

- The default direction: roots at the top (the owner's first choice) or roots at the bottom.
- The default mode: Minimal or Tree.
- The optional diagnostic aids (debug overlay, inspector panel, action log, and so on).

The full interaction specification is in the approved plan: /Users/joshuayang/.claude/plans/so-i-m-thinking-about-sprightly-cat-of-20603f90-6a41-42d4-8e38-f0b50c64c1b3.md

## Brand Commitments

- The name is "Tree of Life".
- The owner made the tree metaphor binding: edges as branches and nodes as leaves, so that the graph looks like a tree of life and not a basic tree diagram.

## Evidence on Hand

- An example graph with 10 nodes and 10 edges: /Users/joshuayang/Documents/Tree of Life/src/graph/sample.ts
- There are no testimonials, customers, measurements, or press. Future work must not invent them.

## Product Principles

1. **The reason stays with the connection.** A connection without a visible reason is less useful. Keep the edge text easy to write, easy to read, and near its edge.
2. **Each branch goes to an action.** The tool must make it clear which items are actions, and which goals have no action below them.
3. **A short visit must be enough.** To look at the actions, mark one as done, and make a small change must be fast. Do not put these tasks behind menus or modes.
4. **The metaphor carries meaning.** Roots are causes, branches are reasons, leaves are actions, and fruit is completed work. A visual part of the tree must agree with the data.
5. **Personal and local.** One owner, no account, and the data stays on the owner's computer. The owner must be able to get a backup file.

## Art options of the Tree mode (temporary, for the owner to compare)

The owner said the Tree mode was "too cartoonish and kiddie" and asked for a mature art style. After a trial of 22 options, the owner kept five (2026-12-13): Hand-coloured plate, Herbarium, Ivory and bronze, Ink wash, and Classic. A temporary "Art" panel at the bottom right of the canvas (Tree mode only) has the list and previous / next buttons.

The owner found the first fonts too generic ("too AI coded"). Each art now has a font from its own craft: Old Standard TT (a 19th-century scientific book face) for the plate, Courier Prime (typed specimen labels) for the herbarium, Marcellus and Marcellus SC (letters cut in a bronze plaque) for ivory and bronze. Avoid EB Garamond, Cormorant and Playfair Display.

Each option is one data record in src/shared/arts.ts (canvas, label frame, type, wood, leaves, fruit). The style sheet reads it as --art-* variables. A unit test checks that all text in each option has a contrast of 4.5 or more.

## Examples

- "Load the example": the small example (10 goals). The tests use it.
- "Load Maslow’s hierarchy of needs (large)": 80 goals. One root ("I want to live a full life"), the six levels of Maslow's hierarchy (with self-transcendence), specific goals, and actions with a time, an amount or a place. Many actions serve more than one need.

## Goals as parts of the tree (Tree mode)

The owner said the goals "look like random boxes" and that this makes it hard to see what connects to what. In Tree mode now:

- A goal (a root or a middle goal) is a knot of wood: an irregular oval in the wood colour, where its branches meet. The branches end on the oval.
- An action is in a cluster of leaves: a pale oval with a scalloped edge, and leaves that grow out from its edge.
- Each goal has a small level number (1 is a root; an item with more parents is one level below its lowest parent). The wood also gets lighter for each level away from the root, up to level 4. Hue is not used for levels: hue has no order, and it clashes with the art and the owner's colours.

## Focus view

When one goal or edge is selected, the goals that are not related to it are dimmed (not hidden, not moved; still clickable, so a click moves the focus). The control is next to the zoom; F turns it on or off.

- Path from the root (default): all ancestors through each parent up to each root, plus the descendants to n levels (default 2).
- Ancestors (n levels up), Descendants (n levels down), Nearest (n steps in each direction).
- A selection of more items, or a drag to connect, shows everything. "Show in the window" fits the view to the focus.

## Pointer tools

Select (V, default) and Hand (H), at the left of the zoom bar. With Hand, a drag moves the view (also on a goal), a click selects, and nothing in the tree changes. Space and drag still moves the view in Select.
