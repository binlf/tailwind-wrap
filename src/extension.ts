import * as vscode from "vscode";

export function activate(context: vscode.ExtensionContext) {
  console.log('Extension "class-wrapper" is now active!');

  const disposable = vscode.commands.registerCommand(
    "class-wrapper.helloWorld",
    () => {
      vscode.window.showInformationMessage("Hello World from Class Wrapper!");
    },
  );

  context.subscriptions.push(disposable);
}

export function deactivate() {}
