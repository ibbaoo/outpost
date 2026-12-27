# Outpost

[Open the game planner](https://ibbaoo.github.io/outpost/)

Outpost is a personal workspace for planning a game. The first visit opens a fictional survival game with example tasks, zones and milestones. Choose **Start a blank project** in the sidebar to start your own. Use **Current project** on the task board to switch games.

## Working with a game

- Capture ideas, bugs, and features on the board. Drag a card to a new column or use its three-dot menu. On a phone, swipe between columns or tap a status.
- Switch to the list to scan tasks. Filter by zone, type, priority, milestone, or due date.
- Open **World zones**, choose a zone, and select **Content** to track locations, enemies, loot, characters, quests, resources, and mechanics. Change an entry's zone to move it.
- Add release milestones in **Roadmap** and attach them to tasks. Check the bell for overdue work and tasks due in the next seven days.
- Use **Notebook** for longer notes. Pin a note or link it to a specific zone.
- Press **N** for a new task, **/** to search, **Ctrl/⌘ + Enter** to save a form, or **?** for help.

## Storage and backups

Each browser profile keeps its own projects in IndexedDB. The app runs without an account and does not upload project data. After the initial online load and service worker installation, the app can also open offline.

Download a JSON copy of the current game from **Backups** before clearing site data or moving to another browser. Back up each project separately. Importing creates a separate project and preserves the existing copy. There is no automatic sync between devices. Private browsing may remove local data when the session ends.

## Development

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check the source, generate the static site under `docs/`, and create the offline cache manifest. Use `npm run preview` to test the production build. The service worker runs in production builds on HTTPS or localhost.

GitHub Pages serves `/docs` from `main`. Commit the rebuilt site alongside source changes. Do not commit personal backup files.

The interface uses React, TypeScript, Lucide, Inter and Space Grotesk. Font license files ship with the site. The example environments are original AI-generated illustrations.
