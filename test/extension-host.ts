import assert from 'node:assert/strict';
import * as vscode from 'vscode';
async function waitFor(check: () => boolean | Promise<boolean>, message: string) {
  const until = Date.now() + 20000;
  while (Date.now() < until) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw Error(message);
}
export async function run() {
  const extension = vscode.extensions.getExtension<{
    getPreviewState: () => { open: boolean; ready: boolean; valid: boolean; uri: string | null };
  }>('longknot.modeler-vscode');
  assert.ok(extension);
  const api = await extension.activate();
  const example = await vscode.workspace.openTextDocument(
    vscode.Uri.joinPath(extension.extensionUri, 'examples/basic.mdg'),
  );
  assert.equal(example.languageId, 'modeler-mdg');
  const source = 'startshape MAIN\nrule MAIN { R 1 HELPER }\nrule HELPER { BALL }';
  const document = await vscode.workspace.openTextDocument({
    language: 'modeler-mdg',
    content: source,
  });
  await vscode.window.showTextDocument(document);
  await waitFor(async () => {
    const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
      'vscode.executeDocumentSymbolProvider',
      document.uri,
    );
    return (
      symbols?.some((symbol) => symbol.name === 'HELPER') === true &&
      !vscode.languages.getDiagnostics(document.uri).length
    );
  }, 'Initial language analysis did not provide HELPER without diagnostics');
  const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
    'vscode.executeDocumentSymbolProvider',
    document.uri,
  );
  assert.ok(symbols?.some((s) => s.name === 'HELPER'));
  const definitions = await vscode.commands.executeCommand<vscode.Location[]>(
    'vscode.executeDefinitionProvider',
    document.uri,
    document.positionAt(source.indexOf('HELPER')),
  );
  assert.ok(definitions?.length);
  const completions = await vscode.commands.executeCommand<vscode.CompletionList>(
    'vscode.executeCompletionItemProvider',
    document.uri,
    new vscode.Position(1, 12),
  );
  assert.ok(completions?.items.some((item) => item.label === 'GLYPHS'));
  await vscode.commands.executeCommand('modeler.preview');
  await waitFor(
    () => api.getPreviewState().open && api.getPreviewState().ready,
    'Preview did not become ready',
  );
  await waitFor(() => api.getPreviewState().valid, 'Preview compilation did not succeed');
  const edit = new vscode.WorkspaceEdit();
  edit.insert(document.uri, document.positionAt(document.getText().length), '\nrule BROKEN {');
  await vscode.workspace.applyEdit(edit);
  await waitFor(
    () =>
      vscode.languages.getDiagnostics(document.uri).some((d) => String(d.code).startsWith('LANG-')),
    'Syntax diagnostic missing',
  );
  assert.equal(api.getPreviewState().valid, false);
  await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
  await waitFor(
    () => api.getPreviewState().uri === null,
    'Closing the bound source did not invalidate preview',
  );
  await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  console.log(
    'PASS [VSC-R001] [VSC-R002] [VSC-R003] [VSC-R008] actual VS Code activation/language services/preview',
  );
}
