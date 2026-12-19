# X Themes

Set your own picture as the VS Code background.

## Commands
- **X Themes: Set Background Image** picks an image.
- **X Themes: Apply Background** patches VS Code with it.
- **X Themes: Remove Background** takes the patch out again.

## Important
VS Code has no official API for background images, so this extension edits
VS Code's own CSS file (`workbench.desktop.main.css`). Because of that:
- VS Code may show an "installation appears to be corrupt" warning. You can dismiss it.
- A VS Code update restores the original file, so you must run Apply again.
- You need to restart VS Code after Apply or Remove.
- Use at your own risk. A backup is saved next to the CSS file as `.xthemes.bak`.

## Install
Download the `.vsix` from Releases, then run **Extensions: Install from VSIX...**.

## Uninstall
- Before uninstalling the extension, run **X Themes: Remove Background**. Uninstalling alone leaves the patch in VS Code.