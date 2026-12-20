# X Themes

Set your own picture as the VS Code background.

## Screenshots

![Space background](images/screenshot.png)
*Space background*

![Castle background](images/screenshot2.png)
*Castle background*

> The background pictures in these screenshots and in almost all other endpoints are not mine. They belong to their original creators and are shown only to demonstrate the extension. They are not included in this repository or licensed under the MIT license. If you are the owner and want one removed, please open an issue.

## Install

1. Download `x-themes-0.0.5.vsix` from the [Releases](../../releases) page.
2. In VS Code, press `Ctrl+Shift+P` and run **Extensions: Install from VSIX...**.
3. Choose the downloaded file.
4. Restart VS Code.

## How to use

1. **Set an image.** Press `Ctrl+Shift+P`, run **X Themes: Set Background Image**, and pick a picture (PNG, JPG, WEBP or GIF).
2. **Apply it.** Run **X Themes: Apply Background**.
3. **Restart VS Code.** Click **Save All and Close VS Code** in the popup, then open VS Code again. Your picture is now behind the editor.
4. **Change the strength (optional).** Run **X Themes: Change Opacity and Blur** and enter the two values. You can also open Settings (`Ctrl+,`), search for `X Themes`, and change **Opacity** or **Blur** there. Restart VS Code again to see the change.
5. **Remove it.** Run **X Themes: Remove Background**, then restart VS Code. This also clears the saved image.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `xthemes.imagePath` | empty | The image to use. Set by the command above. |
| `xthemes.opacity` | `0.15` | From 0 (invisible) to 1 (solid). Values from 0.15 to 0.4 keep code readable. |
| `xthemes.blur` | `0` | From 0 (sharp picture) to 20 (very blurry picture). |

When the background is on, changing a setting updates it automatically. Restart VS Code to see the change.

## Tips

- Use a picture close to your screen size, [for example 1920×1200, saved as a JPG]. Very large files (over about 5 MB) can slow down VS Code's start-up.
- Dark, low-detail pictures keep your code easiest to read.
- After you change a setting, wait for the **Save All and Close VS Code** button to appear before you restart.

## Important

VS Code has no official API for background images, so this extension edits VS Code's own stylesheet (`workbench.desktop.main.css`). That means:

- **A warning may appear:** "Your installation appears to be corrupt." This is expected. Click the gear icon on the notification and choose **Don't Show Again**.
- **VS Code updates** restore the original file. The extension notices on startup and applies your background again, then asks you to restart.
- **A restart is needed** after Apply, Remove and setting changes.
- **Permissions:** if VS Code is installed for all users, you may need to start it once as administrator.
- **Before uninstalling,** run **X Themes: Remove Background**. Uninstalling alone leaves the picture in VS Code.
- A backup of the original stylesheet is saved next to it as `workbench.desktop.main.css.xthemes.bak`.

Use at your own risk.

## License

MIT