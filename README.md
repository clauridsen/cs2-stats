# CS2 Stats

A Windows desktop application that displays your CS2 statistics in a tabbed interface (Stats, Graphs, Weapons, Maps, Matches, Played With, Compare).

Data is retrieved from the Leetify Public API and, optionally, the Steam Web API.

## Installation

Run `CS2-Stats-Setup-1.6.1.exe`. The default installation location depends on your user permissions:

- **Administrator:** Windows prompts for permission, and the application is installed for all users in `C:\Program Files\CS2 Stats`.
- **Standard user:** The application is installed for your user account only in `C:\CS2Stats`, without requiring administrator privileges.

You can always choose a different installation folder during the setup process. The installer creates:

- A desktop shortcut.
- A Start menu folder containing "CS2 Stats" and "Uninstall CS2 Stats".
- An entry under _Settings → Apps_, allowing the application to be uninstalled like any other Windows application.

Your settings (API keys and friends list) are stored in `%APPDATA%\cs2-stats\settings.json`.

These settings are preserved during updates and uninstallation.

## Development

Requires Node.js 20 or newer.

```bash
npm ci
npm start        # run the app
npm run demo     # run with generated demo data, no API access needed
npm run lint     # ESLint
npm run format   # Prettier
npm run pack     # package the app into dist/win-unpacked
```

Project layout:

- `main.js` – Electron main process: window and IPC handlers
- `preload.js` – the `window.api` bridge exposed to the UI
- `lib/` – data loading (Leetify, Steam), settings, updater and demo data
- `renderer/` – the UI; `renderer/js/tabs/` has one module per tab
- `build/` – installer script (NSIS) and packaging helpers

### Releasing

Bump `version` in `package.json`, add notes in `release-notes/<version>.md` and push to `main`.
The release workflow builds the installer on Windows and publishes a GitHub release, which the
app picks up through its update check.
