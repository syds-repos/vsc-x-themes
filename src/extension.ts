// // The module 'vscode' contains the VS Code extensibility API
// // Import the module and reference it with the alias vscode in your code below
// import * as vscode from 'vscode';

// // This method is called when your extension is activated
// // Your extension is activated the very first time the command is executed
// export function activate(context: vscode.ExtensionContext) {

// 	// Use the console to output diagnostic information (console.log) and errors (console.error)
// 	// This line of code will only be executed once when your extension is activated
// 	console.log('Congratulations, your extension "x-themes" is now active!');

// 	// The command has been defined in the package.json file
// 	// Now provide the implementation of the command with registerCommand
// 	// The commandId parameter must match the command field in package.json
// 	const disposable = vscode.commands.registerCommand('x-themes.helloWorld', () => {
// 		// The code you place here will be executed every time your command is executed
// 		// Display a message box to the user
// 		vscode.window.showInformationMessage('Hello World from x-themes!');
// 	});

// 	context.subscriptions.push(disposable);
// }

// // This method is called when your extension is deactivated
// export function deactivate() {}


import * as vscode from 'vscode';

import * as path from 'path';
import * as fs from 'fs';

const START = '/* X-THEMES-START */';
const END = '/* X-THEMES-END */';

function getCssPath(): string {
  return path.join(
    vscode.env.appRoot,
    'out', 'vs', 'workbench', 'workbench.desktop.main.css'
  );
}

// Remove our block from the CSS text, if it is there
function stripPatch(css: string): string {
  const s = css.indexOf(START);
  const e = css.indexOf(END);

  if (s === -1 || e === -1) { return css; }
  return css.slice(0, s) + css.slice(e + END.length);
}

async function promptRestart(message: string) {
  const closeLabel = 'Save All and Close VS Code';
  const choice = await vscode.window.showInformationMessage(
    message,
    {
      modal: true,
      detail: 'VS Code will close all its windows now. Plz open it again to see the change.',
    },
    closeLabel
  );

  if(choice !== closeLabel) { return; }

  await vscode.workspace.saveAll(false);
  await vscode.commands.executeCommand('workbench.action.quit');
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

// Main Function
export function activate(context: vscode.ExtensionContext) {
  const setBg = vscode.commands.registerCommand('xthemes.setBackground', async () => {
    const chosen = await pickImage();
    if (chosen) {
      vscode.window.showInformationMessage(`Background set to ${chosen}`);
    }
  });

  context.subscriptions.push(setBg);

  const findCss = vscode.commands.registerCommand('xthemes.findCss', async () => {
    const cssPath = path.join(
      vscode.env.appRoot,
      'out', 'vs', 'workbench', 'workbench.desktop.main.css'
    );

    if (fs.existsSync(cssPath)) {
      const size = fs.statSync(cssPath).size;
      vscode.window.showInformationMessage(`Found CSS (${size} bytes) at : ${cssPath}`);
    } else {
      vscode.window.showErrorMessage(`CSS file not found at : ${cssPath}`);
    }
  });

  context.subscriptions.push(findCss);

  const apply = vscode.commands.registerCommand('xthemes.applyBackground', async () => {
    try {
      const config = vscode.workspace.getConfiguration('xthemes');
      const imagePath = config.get<string>('imagePath', '');
      const opacity = config.get<number>('opacity', 0.15);

      if (!imagePath || !fs.existsSync(imagePath)) {
        const choice = await vscode.window.showWarningMessage(
          'Set an Image First', 'Set Background Image'
        );
        if (choice) {
          vscode.commands.executeCommand('xthemes.setBackground');
        }

        return;
      }

      // Turn the image into a Data URI so on file access is needed at runtime
      const ext = path.extname(imagePath).slice(1).toLowerCase();
      const mime = ext === 'jpg' ? 'jpeg' : ext;
      const data = fs.readFileSync(imagePath).toString('base64');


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
        `  opacity: ${opacity};`,
        '}',
        END,
        ''
      ].join('\n');

      fs.writeFileSync(cssPath, clean + patch);

      await promptRestart('Background applied.');
    } catch (err) {
      vscode.window.showErrorMessage(`Could not apply Background: ${err}`);
    }
  });

  const remove = vscode.commands.registerCommand('xthemes.removeBackground', async () => {
    try {
      const cssPath = getCssPath();
      const clean = stripPatch(fs.readFileSync(cssPath, 'utf-8'));
      fs.writeFileSync(cssPath, clean);
      await vscode.workspace
        .getConfiguration('xthemes')
        .update('imagePath', '', vscode.ConfigurationTarget.Global);
      
      await promptRestart('Background Removed.');
    } catch (err) {
      vscode.window.showErrorMessage(`Could not remove background: ${err}`);
    }
  });

  context.subscriptions.push(apply, remove);
}

export function deactivate() { }