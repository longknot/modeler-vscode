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
    getPreviewState: () => {
      open: boolean;
      ready: boolean;
      codiconsLoaded: boolean;
      valid: boolean;
      uri: string | null;
    };
  }>('longknot.modeler-vscode');
  assert.ok(extension);
  const api = await extension.activate();
  const example = await vscode.workspace.openTextDocument(
    vscode.Uri.joinPath(extension.extensionUri, 'examples/basic.mdg'),
  );
  assert.equal(example.languageId, 'modeler-mdg');
  const source = `startshape MAIN
rule MAIN { R 1 HELPER["gem"] ANCHOR["spawn"] }
MATERIAL HELPER { basecolor .95 .4 .1 }
MATERIAL GOLD : HELPER { metallicity .25 }
rule HELPER shared { MATERIAL GOLD BALL }
rule PATH { FRAME {} FRAME { y 1 } }
rule FOLLOW = rotation(resample(PATH, 8))`;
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
  assert.deepEqual(
    definitions?.map((d) => d.range.start.line),
    [4],
  );
  const parent = await vscode.commands.executeCommand<vscode.Location[]>(
    'vscode.executeDefinitionProvider',
    document.uri,
    document.positionAt(source.indexOf('HELPER { metallicity')),
  );
  assert.deepEqual(
    parent?.map((d) => d.range.start.line),
    [2],
  );
  assert.ok(symbols?.some((s) => s.name === 'FOLLOW'));
  const completions = await vscode.commands.executeCommand<vscode.CompletionList>(
    'vscode.executeCompletionItemProvider',
    document.uri,
    new vscode.Position(1, 12),
  );
  assert.ok(completions?.items.some((item) => item.label === 'GLYPHS'));
  for (const name of ['BEZIERTO', 'ANCHOR', 'FOLLOW', 'GOLD'])
    assert.ok(
      completions?.items.some((item) => item.label === name),
      name,
    );
  await vscode.commands.executeCommand('modeler.preview');
  await waitFor(
    () => api.getPreviewState().open && api.getPreviewState().ready,
    'Preview did not become ready',
  );
  await waitFor(() => api.getPreviewState().valid, 'Preview compilation did not succeed');
  await waitFor(
    () => api.getPreviewState().codiconsLoaded,
    'Bundled Codicon font did not load in VS Code webview',
  );
  // [VSC-R015] Read actual native tabs as the preview follows editor changes.
  const previewTab = () =>
    vscode.window.tabGroups.all
      .flatMap((group) => group.tabs)
      .find(
        (tab) => tab.input instanceof vscode.TabInputWebview && tab.label.startsWith('Modeler'),
      );
  const title = (doc: vscode.TextDocument) => `Modeler · ${doc.uri.path.split('/').at(-1)}`;
  assert.equal(previewTab()?.label, title(document));
  await vscode.window.showTextDocument(example, vscode.ViewColumn.One);
  await waitFor(
    () =>
      api.getPreviewState().uri === example.uri.toString() &&
      api.getPreviewState().valid &&
      previewTab()?.label === title(example),
    'Preview tab did not follow second document',
  );
  await vscode.window.showTextDocument(document, vscode.ViewColumn.One);
  await waitFor(
    () =>
      api.getPreviewState().uri === document.uri.toString() &&
      api.getPreviewState().valid &&
      previewTab()?.label === title(document),
    'Preview tab did not follow original document',
  );
  const exampleTab = vscode.window.tabGroups.all
    .flatMap((group) => group.tabs)
    .find(
      (tab) =>
        tab.input instanceof vscode.TabInputText &&
        tab.input.uri.toString() === example.uri.toString(),
    );
  if (exampleTab) await vscode.window.tabGroups.close(exampleTab);
  await vscode.commands.executeCommand('workbench.action.focusSecondEditorGroup');
  assert.equal(previewTab()?.label, title(document));
  await vscode.window.showTextDocument(document, vscode.ViewColumn.One);
  await vscode.commands.executeCommand('workbench.action.focusFirstEditorGroup');
  await waitFor(() => {
    const active = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
    return (
      active instanceof vscode.TabInputText && active.uri.toString() === document.uri.toString()
    );
  }, 'Source editor did not regain focus after preview focus');
  const edit = new vscode.WorkspaceEdit();
  edit.insert(document.uri, document.positionAt(document.getText().length), '\nrule BROKEN {');
  await vscode.workspace.applyEdit(edit);
  await waitFor(
    () =>
      vscode.languages.getDiagnostics(document.uri).some((d) => String(d.code).startsWith('LANG-')),
    'Syntax diagnostic missing',
  );
  assert.equal(api.getPreviewState().valid, false);
  assert.equal(previewTab()?.label, title(document));
  await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
  await waitFor(
    () =>
      api.getPreviewState().open &&
      api.getPreviewState().uri === null &&
      previewTab()?.label === 'Modeler Preview',
    `Closing the bound source did not invalidate preview and reset its tab title: ${JSON.stringify({ state: api.getPreviewState(), tabs: vscode.window.tabGroups.all.flatMap((group) => group.tabs).map((tab) => ({ label: tab.label, webview: tab.input instanceof vscode.TabInputWebview })) })}`,
  );
  assert.equal(previewTab()?.label, 'Modeler Preview');
  await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  console.log(
    'PASS [VSC-R001] [VSC-R002] [VSC-R003] [VSC-R008] [VSC-R015] [VSC-R023] actual VS Code activation/language services/preview',
  );
}
