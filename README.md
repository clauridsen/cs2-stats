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
- An entry under *Settings → Apps*, allowing the application to be uninstalled like any other Windows application.

Your settings (API keys and friends list) are stored in `%APPDATA%\cs2-stats\settings.json`.

These settings are preserved during updates and uninstallation.
