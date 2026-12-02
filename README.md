# Planner Hub

A cozy, ADHD-friendly personal hub, like a hand-made Notion page: to-do lists,
notes, a daily journal, sticky notes, and read-only calendars, arranged on a
drag-and-drop grid in a pastel scrapbook / bullet-journal style.

**Live demo:** _add your Netlify or Vercel link here_

## What it does

- **Grid you arrange by dragging.** Rows of columns (widths snap to twelfths),
  with widgets stacked in each. Drag rows and widgets, drag dividers to resize,
  pick column presets. Several pages (Home, School, Work), each with its own layout and theme.
- **To-do lists that are saved filters.** Priority, category, due date, and any
  number of tags. Each to-do widget keeps its own filter, so "School, due this
  week" and "Work, urgent" sit side by side. Quick-add shorthand:
  `Read ch. 4 #school !high`. Press **N** anywhere to jump to quick-add.
- **Writing:** rich-text notes, a daily journal (prompt, mood, month calendar
  of past entries), sticky notes you stick aside into a pile, and styled text
  blocks (quotes, callouts, cut-out labels).
- **Calendars:** Canvas (iCal feed), Google Calendar, and Outlook, read-only,
  in an agenda next to your tasks' due dates. Plus images and embeds (YouTube, Spotify, Maps).
- **Forgiving by design.** Everything autosaves, every action is undoable
  (Ctrl+Z, across pages), and a JSON backup can be downloaded and restored.
- **Two themes,** graph paper and a dot-grid bullet journal. Text contrast is
  checked by a test (WCAG AA, 4.5:1) against the real theme colors.

## How it works

- **The layout is data.** A page is JSON: rows → columns (width in twelfths) →
  widgets (`{ type, config }`). The UI only renders it. Every edit is a pure
  function from old layout to new (`src/layout/operations.ts`), which makes
  undo trivial: the previous layout _is_ the undo.
- **One storage interface.** All reads and writes go through `src/storage/`
  (Dexie on IndexedDB). Components never touch the database, so moving to a
  server database later means replacing that one folder. Every record has a
  UUID, a user id, and timestamps, ready for syncing.
- **Versioned data.** Each change to stored data bumps the Dexie schema version
  with an upgrade function, and tests check the upgrades against old data.
- **Widgets are plugins.** A widget type is one entry in `src/widgets/registry.ts`;
  the grid editor knows nothing about to-dos or notes. Heavy widgets (the rich-text
  editor, calendar parsing, Microsoft sign-in) are code-split and load only when used.
- **The one server piece.** Browsers can't read a Canvas feed from another site
  (CORS), so a small serverless function fetches it (`server/canvasFeed.ts`).
  It only fetches Canvas feed URLs, never IPs or local addresses, re-checks
  redirects, and caps time and size, so it can't be abused as an open proxy.
  The same code runs on Netlify, Vercel, and inside the Vite dev server.
- **Accessible drag and drop.** dnd-kit with keyboard dragging and spoken
  announcements that use real names ("Picked up School widget").

## Stack

React 19 + TypeScript + Vite · Tailwind CSS v4 (themes are CSS variables;
widgets use container queries) · dnd-kit · TipTap · Zustand · Dexie ·
date-fns · ical.js · Google Identity Services · MSAL.js · Vitest + Testing Library.
No backend and no paid services: it runs on free static hosting.

## Run it locally

```sh
npm install
npm run dev        # http://localhost:5173
npm run test:run   # the test suite
npm run build      # type-check and build to dist/
```

Canvas calendars work out of the box. Google and Outlook need free app IDs in
`.env.local`; see [docs/calendar-setup.md](docs/calendar-setup.md). Those IDs
are public by design: there are no secrets in this repo or the browser bundle.

## Your data

Everything is stored in your browser (IndexedDB). Use **Backup** in the toolbar
to download a JSON file of all of it, and to restore one. Canvas feed links are
left out of backups unless you choose to include them, since they work like passwords.
