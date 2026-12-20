import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

const START = '/* X-THEMES-START */';
const END = '/* X-THEMES-END */';
const ENABLED_KEY = 'xthemes.enabled';

function getCssPath(): string {
  return path.join(vscode.env.appRoot, 'out', 'vs', 'workbench', 'workbench.desktop.main.css');
}

// Remove our block from the CSS text, if it is there
function stripPatch(css: string): string {
  const s = css.indexOf(START);
  const e = css.indexOf(END);
  if (s === -1 || e === -1) { return css; }
  return css.slice(0, s) + css.slice(e + END.length);
}

function isPatched(): boolean {
  try {
    return fs.readFileSync(getCssPath(), 'utf-8').includes(START);
  } catch {
    return false;
  }
}

function readSettings() {
  const config = vscode.workspace.getConfiguration('xthemes');
  return {
    imagePath: config.get<string>('imagePath', ''),
    opacity: config.get<number>('opacity', 0.15),
    blur: config.get<number>('blur', 0)
  };
}

// Turns a file-system error into a message the user can act on
function explainError(err: unknown, action: string): string {
  const code = (err as NodeJS.ErrnoException)?.code;
  if (code === 'EPERM' || code === 'EACCES') {
    return `Could not ${action}: no permission to edit VS Code's files. ` +
      'Close VS Code, start it once as administrator, and try again.';
  }
  return `Could not ${action}: ${err}`;
}

// Writes our CSS block into VS Code's stylesheet (throws on failure)
function applyPatch(imagePath: string, opacity: number, blur: number): void {
  const ext = path.extname(imagePath).slice(1).toLowerCase();
  const mime = ext === 'jpg' ? 'jpeg' : ext;
  const data = fs.readFileSync(imagePath).toString('base64');
  const safeOpacity = Math.min(1, Math.max(0, opacity));
  const safeBlur = Math.min(20, Math.max(0, blur));

  const cssPath = getCssPath();
  const backup = cssPath + '.xthemes.bak';
  if (!fs.existsSync(backup)) { fs.copyFileSync(cssPath, backup); }

  const clean = stripPatch(fs.readFileSync(cssPath, 'utf-8'));
  const patch = [
    '',
    START,
    'body::before {',
    "  content: '';",
    '  position: fixed;',
    '  inset: 0;',
    '  z-index: 99999;',
    '  pointer-events: none;',
    `  background-image: url("data:image/${mime};base64,${data}");`,
    '  background-size: cover;',
    '  background-position: center;',
    '  background-repeat: no-repeat;',
    // scale(1.05) hides the soft, see-through edges that blur creates
    ...(safeBlur > 0 ? [`  filter: blur(${safeBlur}px);`, '  transform: scale(1.05);'] : []),
    `  opacity: ${safeOpacity};`,
    '}',
    END,
    ''
  ].join('\n');

  fs.writeFileSync(cssPath, clean + patch);
}

async function pickImage(): Promise<string | undefined> {
  const picked = await vscode.window.showOpenDialog({
    canSelectMany: false,
    filters: { Images: ['png', 'jpg', 'jpeg', 'webp', 'gif'] },
    openLabel: 'Use as background'
  });
  if (!picked) { return undefined; }

  const fsPath = picked[0].fsPath;
  await vscode.workspace
    .getConfiguration('xthemes')
    .update('imagePath', fsPath, vscode.ConfigurationTarget.Global);
  return fsPath;
}

// modal = big centered popup; otherwise a small corner notification
async function promptRestart(message: string, modal = true) {
  const closeLabel = 'Save All and Close VS Code';
  const choice = modal
    ? await vscode.window.showInformationMessage(
        message,
        { modal: true, detail: 'VS Code will close all its windows now. Please open it again to see the change.' },
        closeLabel
      )
    : await vscode.window.showInformationMessage(message, closeLabel);

  if (choice !== closeLabel) { return; }
  await vscode.workspace.saveAll(false);
  await vscode.commands.executeCommand('workbench.action.quit');
}

// Asks for one number in the input box at the top of the window
async function askNumber(
  title: string, prompt: string, current: number, min: number, max: number
): Promise<number | undefined> {
  const text = await vscode.window.showInputBox({
    title,
    prompt,
    value: String(current),
    validateInput: v => {
      const n = Number(v);
      if (v.trim() === '' || Number.isNaN(n)) { return 'Enter a Number'; }
      if (n < min || n > max) { return `Enter a number from ${min} to ${max}`; }
      return undefined;  // valid
    }
  });

  return text === undefined ? undefined : Number(text); // undefined = user pressed Esc
}


// --------------------------------------------------  Main Function -----------------------------------------------------
export function activate(context: vscode.ExtensionContext) {
  // "Does the user want the background on?" survives restarts and updates
  const setEnabled = (v: boolean) => context.globalState.update(ENABLED_KEY, v);
  const isEnabled = () => context.globalState.get<boolean>(ENABLED_KEY, false);

  // --- Commands ---------------------------------------------------------

  // 1
  const setBg = vscode.commands.registerCommand('xthemes.setBackground', async () => {
    const chosen = await pickImage();
    if (chosen) {
      vscode.window.showInformationMessage(`Background set to ${chosen}`);
    }
  });

  // 2
  const findCss = vscode.commands.registerCommand('xthemes.findCss', () => {
    const cssPath = getCssPath();
    if (fs.existsSync(cssPath)) {
      vscode.window.showInformationMessage(`Found CSS (${fs.statSync(cssPath).size} bytes) at : ${cssPath}`);
    } else {
      vscode.window.showErrorMessage(`CSS file not found at : ${cssPath}`);
    }
  });

  // 3
  const apply = vscode.commands.registerCommand('xthemes.applyBackground', async () => {
    try {
      const { imagePath, opacity, blur } = readSettings();

      if (!imagePath || !fs.existsSync(imagePath)) {
        const choice = await vscode.window.showWarningMessage('Set an image first.', 'Set Background Image');
        if (choice) { vscode.commands.executeCommand('xthemes.setBackground'); }
        return;
      }

      applyPatch(imagePath, opacity, blur);
      await setEnabled(true);
      await promptRestart('Background applied.');
    } catch (err) {
      vscode.window.showErrorMessage(explainError(err, 'apply the background'));
    }
  });

  // 4
  const remove = vscode.commands.registerCommand('xthemes.removeBackground', async () => {
    try {
      const cssPath = getCssPath();
      fs.writeFileSync(cssPath, stripPatch(fs.readFileSync(cssPath, 'utf-8')));

      // Order matters: switch "enabled" off BEFORE clearing the path,
      // so the settings listener below does not try to re-apply.
      await setEnabled(false);
      await vscode.workspace
        .getConfiguration('xthemes')
        .update('imagePath', '', vscode.ConfigurationTarget.Global);

      await promptRestart('Background removed.');
    } catch (err) {
      vscode.window.showErrorMessage(explainError(err, 'remove the background'));
    }
  });

  // 5
  const openChanges = vscode.commands.registerCommand('xthemes.openChangesDialog', async () => {
    const { opacity, blur } = readSettings();

    const newOpacity = await askNumber('X Themes (1 of 2)', 'Opacity: 0 = invisible, 1 = solid', opacity, 0, 1);
    if (newOpacity === undefined) { return; }

    const newBlur = await askNumber('X Themes (2 of 2)', 'Blur in pixels: 0 = sharp pic, 20 = blurry pic', blur, 0, 20);
    if (newBlur === undefined) { return; }

    const config = vscode.workspace.getConfiguration('xthemes');
    await config.update('opacity', newOpacity, vscode.ConfigurationTarget.Global);
    await config.update('blur', newBlur, vscode.ConfigurationTarget.Global);

    // If the Background is on, the settings listener re-patches the CSS
    // and shows the restart button. If it is Off, we only saved the values.

    if(!isEnabled()) {
      vscode.window.showInformationMessage('Saved. Run "X Themes: Apply Background" to use these values');
    }
  });

  // --- Re-apply when settings change ---------------------------------------

  let timer: NodeJS.Timeout | undefined;
  const onConfig = vscode.workspace.onDidChangeConfiguration(e => {
    if (!isEnabled()) { return; }
    if (
      !e.affectsConfiguration('xthemes.imagePath') &&
      !e.affectsConfiguration('xthemes.opacity') &&
      !e.affectsConfiguration('xthemes.blur')
    ) { return; }

    // Wait a second so typing "0.35" does not patch the file three times
    if (timer) { clearTimeout(timer); }
    timer = setTimeout(async () => {
      const { imagePath, opacity, blur } = readSettings();
      if (!imagePath || !fs.existsSync(imagePath)) { return; }
      try {
        applyPatch(imagePath, opacity, blur);
        await promptRestart('Background updated. Restart VS Code to see it.', false);
      } catch (err) {
        vscode.window.showErrorMessage(explainError(err, 'update the background'));
      }
    }, 1000);
  });

  // --- On startup: re-apply after a VS Code update ---------------------------

  if (isEnabled() && !isPatched()) {
    const { imagePath, opacity, blur } = readSettings();
    if (imagePath && fs.existsSync(imagePath)) {
      try {
        applyPatch(imagePath, opacity, blur);
        void promptRestart('VS Code was updated, so X Themes applied your background again. Restart to see it.', false);
      } catch (err) {
        vscode.window.showErrorMessage(explainError(err, 'apply the background again'));
      }
    }
  }

  context.subscriptions.push(setBg, findCss, apply, remove, onConfig, openChanges);
}

export function deactivate() { }