# Outpost

[Open the game planner](https://ibbaoo.github.io/outpost/)

Outpost is a personal workspace for planning a game. The first visit opens a fictional survival game with example tasks, zones and milestones. Select the project title and choose **Start a blank project** to start your own. Use the title menu to switch games.

## Working with a game

- Type in a column and press Enter for a quick task. Use **New task** to add more detail. Drag a card to a new column or use its three-dot menu. On a phone, swipe between columns or tap a status.
- Switch to the list to scan tasks. Filter by zone, type, priority, milestone, or due date.
- Open **Zones**, choose a zone, and select **Content** to track locations, enemies, loot, characters, quests, resources, and mechanics. Change an entry's zone to move it.
- Add release milestones in **Roadmap** and attach them to tasks. Check the bell for overdue work and tasks due in the next seven days.
- Use **Notebook** for longer notes. Pin a note or link it to a specific zone.
- Press **N** for a new task, **/** to search, **Ctrl/⌘ + Enter** to save a form, or **?** for help.

## Share and sync

Projects start locally. Choose **Share → Enable sync & create links** once per project to sync it across devices.

- Send the **View link** to people who should see the full project. It includes images, notes, zone contents and archived work. The live view needs an internet connection.
- Use **My devices → Private edit link** only on your own devices. Anyone with this link can make changes and revoke both links. Keep a separate copy somewhere safe. There is no account or password reset.
- **Stop sharing** removes the cloud copy and disables both links. Local copies already held by editors remain on those devices.
- On an editing device, the app saves changes in IndexedDB. After the initial online load, you can reopen the app offline. Open it again when connected to finish uploading queued edits. Concurrent changes to different records merge. If the same item was edited twice, the app preserves a local conflict copy in the project menu.

The client encrypts each snapshot with AES-GCM before uploading it to a dedicated Firebase Realtime Database. The view key is in the link fragment. Firebase receives a derived address, an encrypted snapshot, and separate write authorization data. The app limits a cloud snapshot to 6,000,000 encoded characters, about 4.5 MB after compression. For large projects, keep an eye on uploaded image sizes and the sync indicator.

Choose **More options → Backups** to download an independent JSON copy. Backups include the project contents in plain text and omit sync keys. Importing creates a new local copy. Clearing site data removes local projects and saved edit access, so keep backups and private links safe.

## Development

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check the source, generate the static site under `docs/`, and create the offline cache manifest. Use `npm run preview` to test the production build. The service worker runs in production builds on HTTPS or localhost.

GitHub Pages serves `/docs` from `main`. Commit the rebuilt site alongside source changes. Do not commit personal backup files.

Firebase rules for this project live in `database.rules.json`. The root and board list are private. Only individual encrypted snapshots can be read by address. Changing an existing board requires its unchanged private write value, a matching proof for a new revision, and the current revision as the previous version. Only projects marked closed can be removed. The app uses the REST API and server-sent events. The rules are deployed separately from Pages.

The interface uses React, TypeScript, Lucide, Inter and Space Grotesk. Font license files ship with the site. The example environments are original AI-generated illustrations.
