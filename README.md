# Tree of Life

Tree of Life shows your life goals as a tree that you can edit visually.

Each root is a primary cause, for example "I want to help change the world". From each root, branches go to more specific goals, and then to the actions that you can do this week. Each branch can hold the reason why the lower goal serves the higher one. Thus each action stays connected to the reason for it.

The purpose: in a short visit, you can see your actions, mark the completed actions as done, and see why each action is important and which goals it serves.

## Demos

Click a preview to open the full video.

### 1. Build a tree

Start from an empty tree. Add a root goal, two goals and three actions with the keyboard, and write a reason on a branch. In the Tree mode, goals become knots of wood and actions grow in leaves. An action that is done bears fruit.

[![Build a tree](demo/01-build-a-tree.gif)](demo/01-build-a-tree.mp4)

### 2. Focus on one goal

A large example: Maslow's hierarchy of needs, with 80 goals and actions. Click an action, and its path to each root stays clear while the other goals become dim. Walk along the path with Option and the arrow keys. Change the focus to the descendants or to the nearest goals. Move the view with the Hand tool.

[![Focus on one goal](demo/02-focus-on-a-goal.gif)](demo/02-focus-on-a-goal.mp4)

### 3. Make it yours

Step through the five art styles. Turn a goal and scale it. Tidy arranges the tree again. The Minimal mode shows the same graph as a plain diagram, with the roots at the top or at the bottom.

[![Make it yours](demo/03-make-it-yours.gif)](demo/03-make-it-yours.mp4)

## Run it

```sh
npm install
npm start
```

Then open http://localhost:5173. The tool has no server and no account: your browser saves the tree automatically. The port is fixed, because the browser keeps the saved tree for one address and one port.

Other commands: `npm test` runs the tests, and `npm run build` checks the types and makes a production build.
