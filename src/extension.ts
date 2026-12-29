import { randomBytes } from 'node:crypto';
import { basename } from 'node:path';
import * as vscode from 'vscode';
import { AnalysisService } from './analysis-service.js';
import type { Analysis } from './analysis.js';
import { KEYWORDS, LANGUAGE, NEW_MODEL } from './catalog.js';
import { previewHtml } from './html.js';
import type { HostMessage, Issue } from './messages.js';
import {
  Binding,
  type ExportTicket,
  MAX_FONT_BYTES,
  MAX_SOURCE_BYTES,
  parseWebviewMessage,
  validateExport,
} from './protocol.js';
function range(doc: vscode.TextDocument, start: number, end: number) {
  const length = doc.getText().length;
  return new vscode.Range(
    doc.positionAt(Math.max(0, Math.min(length, start))),
    doc.positionAt(Math.max(0, Math.min(length, Math.max(start, end)))),
  );
}
function problems(doc: vscode.TextDocument, issues: readonly Issue[]) {
  return issues.map((issue) => {
    const d = new vscode.Diagnostic(
      range(doc, issue.start, issue.end),
      issue.message,
      vscode.DiagnosticSeverity.Error,
    );
    d.code = issue.code;
    d.source = 'modeler.js';
    return d;
  });
}
function numberSetting(name: string, fallback: number, min: number, max: number) {
  const value = vscode.workspace.getConfiguration('modeler').get<unknown>(name);
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(Math.max(min, Math.min(max, value)))
    : fallback;
}
export function activate(context: vscode.ExtensionContext) {
  const service = new AnalysisService(context.asAbsolutePath('dist/analysis-worker.cjs'));
  const diagnostics = vscode.languages.createDiagnosticCollection(LANGUAGE);
  const runtimeDiagnostics = vscode.languages.createDiagnosticCollection('modeler-preview');
  const binding = new Binding();
  const pendingExports = new Map<string, ExportTicket>();
  const cache = new Map<string, { version: number; analysis: Analysis }>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  let panel: vscode.WebviewPanel | undefined;
  let ready = false;
  let codiconsLoaded = false;
  let queuedFont: { uri: string; version: number; name: string; data: string } | undefined;
  let disposed = false;
  const boundDocument = () =>
    vscode.workspace.textDocuments.find((d) => d.uri.toString() === binding.uri && !d.isClosed);
  const currentDocument = () =>
    vscode.window.activeTextEditor?.document.languageId === LANGUAGE
      ? vscode.window.activeTextEditor.document
      : boundDocument();
  function trusted() {
    if (vscode.workspace.isTrusted) return true;
    void vscode.window.showWarningMessage(
      'Trust this workspace to use Modeler preview, local fonts and exports. Language editing remains available.',
    );
    return false;
  }
  function post(message: HostMessage) {
    if (panel && ready) void panel.webview.postMessage(message);
  }
  async function analyzeDocument(doc: vscode.TextDocument) {
    const uri = doc.uri.toString();
    const version = doc.version;
    const result = await service.run(uri, doc.getText());
    if (!result || disposed || doc.isClosed || doc.version !== version) return null;
    cache.set(uri, { version, analysis: result });
    diagnostics.set(doc.uri, problems(doc, result.issues));
    return result;
  }
  async function analysisFor(doc: vscode.TextDocument) {
    const found = cache.get(doc.uri.toString());
    return found?.version === doc.version ? found.analysis : await analyzeDocument(doc);
  }
  function compile(doc: vscode.TextDocument) {
    if (!trusted() || !panel) return;
    const source = doc.getText();
    binding.update(doc.uri.toString(), doc.version);
    panel.title = `Modeler · ${basename(doc.uri.path) || 'Untitled model'}`;
    pendingExports.clear();
    runtimeDiagnostics.delete(doc.uri);
    if (Buffer.byteLength(source, 'utf8') > MAX_SOURCE_BYTES) {
      runtimeDiagnostics.set(
        doc.uri,
        problems(doc, [
          { code: 'VSC-E001', message: 'Source exceeds the 1MiB limit.', start: 0, end: 0 },
        ]),
      );
      post({ type: 'invalidate', revision: binding.revision, closed: false });
      return;
    }
    post({
      type: 'source',
      revision: binding.revision,
      source,
      name: basename(doc.uri.path) || 'Untitled model',
      timeoutMs: numberSetting('compileTimeoutMs', 10000, 1000, 60000),
      resolution: numberSetting('pngResolution', 1024, 64, 2048),
    });
  }
  async function openFont() {
    if (!trusted()) return;
    if (!panel) await preview();
    const doc = boundDocument();
    if (!panel || !doc) return;
    const snapshot = { uri: binding.uri, version: binding.version, revision: binding.revision };
    const chosen = await vscode.window.showOpenDialog({
      canSelectMany: false,
      openLabel: 'Bind as local-font',
      filters: { 'Font outlines': ['ttf', 'otf'] },
    });
    const uri = chosen?.[0];
    if (!uri) return;
    const stat = await vscode.workspace.fs.stat(uri);
    if (stat.size > MAX_FONT_BYTES) throw Error('Fonts must not exceed16MiB.');
    const bytes = await vscode.workspace.fs.readFile(uri);
    if (bytes.length > MAX_FONT_BYTES) throw Error('Fonts must not exceed16MiB.');
    if (binding.uri !== snapshot.uri || binding.version !== snapshot.version) return;
    deliverFont({
      uri: doc.uri.toString(),
      version: doc.version,
      name: basename(uri.path),
      data: Buffer.from(bytes).toString('base64'),
    });
  }
  function deliverFont(font: { uri: string; version: number; name: string; data: string }) {
    const doc = boundDocument();
    if (!doc || doc.uri.toString() !== font.uri || doc.version !== font.version) return;
    if (!ready) {
      queuedFont = font;
      return;
    }
    binding.update(doc.uri.toString(), doc.version);
    pendingExports.clear();
    post({
      type: 'font',
      revision: binding.revision,
      name: font.name,
      data: font.data,
      source: doc.getText(),
    });
  }
  function exportModel(format: 'stl' | 'png') {
    if (!trusted()) return;
    const doc = boundDocument();
    if (!doc || doc.version !== binding.version) {
      void vscode.window.showWarningMessage(
        'Compile the current document successfully before exporting.',
      );
      return;
    }
    const ticket = binding.ticket(format);
    if (!ticket) {
      void vscode.window.showWarningMessage(
        'Compile the latest source successfully before exporting.',
      );
      return;
    }
    pendingExports.set(ticket.token, ticket);
    post({
      type: 'action',
      action: format,
      revision: binding.revision,
      token: ticket.token,
      resolution: numberSetting('pngResolution', 1024, 64, 2048),
    });
  }
  async function receive(raw: unknown) {
    const message = parseWebviewMessage(raw);
    if (!message) return;
    if (message.type === 'iconStatus') {
      codiconsLoaded = message.loaded;
      return;
    }
    if (message.type === 'ready') {
      ready = true;
      const doc = boundDocument() ?? currentDocument();
      if (doc) compile(doc);
      if (queuedFont) {
        const font = queuedFont;
        queuedFont = undefined;
        deliverFont(font);
      }
      return;
    }
    if (message.type === 'request') {
      if (!trusted()) return;
      if (message.action === 'compile') {
        const doc = currentDocument();
        if (doc) compile(doc);
      } else if (message.action === 'font') await openFont();
      else if (message.action === 'reset')
        post({ type: 'action', action: 'reset', revision: binding.revision });
      else exportModel(message.action);
      return;
    }
    if (message.revision !== binding.revision || !trusted()) return;
    const doc = boundDocument();
    if (!doc || doc.version !== binding.version) return;
    if (message.type === 'params') {
      if (!binding.valid) return;
      binding.update(doc.uri.toString(), doc.version);
      pendingExports.clear();
      post({ type: 'params', revision: binding.revision, params: message.params });
      return;
    }
    if (message.type === 'compiled') {
      if (message.ok) binding.accept(message.revision);
      else binding.reject();
      runtimeDiagnostics.set(doc.uri, problems(doc, message.issues));
      return;
    }
    if (message.type === 'runtimeError') {
      binding.reject();
      runtimeDiagnostics.set(
        doc.uri,
        problems(doc, [{ code: 'VSC-E003', message: message.message, start: 0, end: 0 }]),
      );
      return;
    }
    const ticket = pendingExports.get(message.token);
    pendingExports.delete(message.token);
    if (!ticket || ticket.format !== message.format || !binding.matches(ticket)) return;
    const bytes = Buffer.from(message.data, 'base64');
    if (!validateExport(message.format, bytes)) throw Error('Invalid or oversized export data.');
    const original =
      doc.uri.scheme === 'untitled'
        ? vscode.Uri.joinPath(
            vscode.workspace.workspaceFolders?.[0]?.uri ?? vscode.Uri.file(process.cwd()),
            'model.mdg',
          )
        : doc.uri;
    const defaultUri = original.with({
      path: original.path.replace(/(?:\.mdg)?$/i, `.${message.format}`),
    });
    const destination = await vscode.window.showSaveDialog({
      defaultUri,
      saveLabel: `Export ${message.format.toUpperCase()}`,
      filters: message.format === 'png' ? { 'PNG image': ['png'] } : { 'STL model': ['stl'] },
    });
    if (!destination) return;
    const latest = boundDocument();
    if (
      !vscode.workspace.isTrusted ||
      !binding.matches(ticket) ||
      !latest ||
      latest.version !== ticket.version
    )
      return;
    await vscode.workspace.fs.writeFile(destination, bytes);
    void vscode.window.showInformationMessage(`Exported ${basename(destination.path)}`);
  }
  async function preview() {
    if (!trusted()) return;
    const doc = currentDocument();
    if (!doc) {
      void vscode.window.showInformationMessage('Open a .mdg document or use Modeler: New Model.');
      return;
    }
    if (panel) {
      panel.reveal(panel.viewColumn ?? vscode.ViewColumn.Beside, true);
      compile(doc);
      return;
    }
    binding.update(doc.uri.toString(), doc.version);
    ready = false;
    codiconsLoaded = false;
    const media = vscode.Uri.joinPath(context.extensionUri, 'media');
    panel = vscode.window.createWebviewPanel(
      'modeler.preview',
      `Modeler · ${basename(doc.uri.path) || 'Untitled model'}`,
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media] },
    );
    const webview = panel.webview;
    panel.webview.html = previewHtml({
      script: webview.asWebviewUri(vscode.Uri.joinPath(media, 'preview.js')).toString(),
      worker: webview.asWebviewUri(vscode.Uri.joinPath(media, 'model-worker.js')).toString(),
      style: webview.asWebviewUri(vscode.Uri.joinPath(media, 'preview.css')).toString(),
      codicons: webview.asWebviewUri(vscode.Uri.joinPath(media, 'codicon.css')).toString(),
      cspSource: webview.cspSource,
      nonce: randomBytes(24).toString('base64'),
    });
    panel.webview.onDidReceiveMessage(
      (raw) => {
        void receive(raw).catch(
          (error) =>
            void vscode.window.showErrorMessage(
              `Modeler: ${error instanceof Error ? error.message : String(error)}`,
            ),
        );
      },
      undefined,
      context.subscriptions,
    );
    panel.onDidChangeViewState(
      (e) => post({ type: 'visibility', visible: e.webviewPanel.visible }),
      undefined,
      context.subscriptions,
    );
    panel.onDidDispose(
      () => {
        panel = undefined;
        ready = false;
        codiconsLoaded = false;
        queuedFont = undefined;
        binding.clear();
        pendingExports.clear();
        runtimeDiagnostics.clear();
      },
      undefined,
      context.subscriptions,
    );
  }
  function schedule(doc: vscode.TextDocument) {
    if (doc.languageId !== LANGUAGE) return;
    const key = doc.uri.toString();
    const old = timers.get(key);
    if (old) clearTimeout(old);
    service.cancel(key);
    cache.delete(key);
    if (binding.uri === key) {
      binding.update(key, doc.version);
      pendingExports.clear();
      runtimeDiagnostics.delete(doc.uri);
      post({ type: 'invalidate', revision: binding.revision, closed: false });
    }
    timers.set(
      key,
      setTimeout(
        () => {
          timers.delete(key);
          if (doc.isClosed) return;
          void analyzeDocument(doc);
          if (
            binding.uri === key &&
            vscode.workspace.getConfiguration('modeler').get('livePreview', true)
          )
            compile(doc);
        },
        numberSetting('debounceMs', 350, 100, 2000),
      ),
    );
  }
  const selector = { language: LANGUAGE };
  context.subscriptions.push(diagnostics, runtimeDiagnostics, {
    dispose() {
      disposed = true;
      service.dispose();
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
      panel?.dispose();
    },
  });
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((doc) => {
      if (doc.languageId === LANGUAGE) void analyzeDocument(doc);
    }),
    vscode.workspace.onDidChangeTextDocument((e) => schedule(e.document)),
    vscode.workspace.onDidCloseTextDocument((doc) => {
      const key = doc.uri.toString();
      service.cancel(key);
      const t = timers.get(key);
      if (t) clearTimeout(t);
      timers.delete(key);
      cache.delete(key);
      diagnostics.delete(doc.uri);
      runtimeDiagnostics.delete(doc.uri);
      if (binding.uri === key) {
        if (panel) panel.title = 'Modeler Preview';
        binding.clear();
        pendingExports.clear();
        post({ type: 'invalidate', revision: binding.revision, closed: true });
      }
    }),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      if (
        panel &&
        editor?.document.languageId === LANGUAGE &&
        editor.document.uri.toString() !== binding.uri
      )
        compile(editor.document);
    }),
  );
  context.subscriptions.push(
    vscode.languages.registerDocumentSymbolProvider(selector, {
      async provideDocumentSymbols(doc) {
        const result = await analysisFor(doc);
        return (
          result?.symbols.map(
            (s) =>
              new vscode.DocumentSymbol(
                s.name,
                s.kind,
                s.kind === 'param'
                  ? vscode.SymbolKind.Variable
                  : s.kind === 'materialDeclaration'
                    ? vscode.SymbolKind.Object
                    : vscode.SymbolKind.Function,
                range(doc, s.start, s.end),
                range(doc, s.selectionStart, s.selectionEnd),
              ),
          ) ?? []
        );
      },
    }),
  );
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(
      selector,
      {
        async provideCompletionItems(doc, position) {
          const result = await analysisFor(doc);
          const declarations =
            result?.symbols.map((s) => ({ name: s.name, description: s.kind })) ?? [];
          const afterDollar =
            doc.getText(
              new vscode.Range(position.translate(0, -Math.min(1, position.character)), position),
            ) === '$';
          return [
            ...Object.entries(KEYWORDS).map(([name, description]) => ({ name, description })),
            ...declarations,
          ]
            .filter(
              (item) =>
                !afterDollar ||
                declarations.some((s) => s.name === item.name && s.description === 'param'),
            )
            .map((item) => {
              const entry = new vscode.CompletionItem(item.name, vscode.CompletionItemKind.Keyword);
              entry.detail = item.description;
              return entry;
            });
        },
      },
      '$',
    ),
  );
  context.subscriptions.push(
    vscode.languages.registerHoverProvider(selector, {
      provideHover(doc, position) {
        const word = doc.getWordRangeAtPosition(position, /[A-Za-z_][A-Za-z0-9_]*/);
        const description = KEYWORDS[word ? doc.getText(word) : ''];
        return description
          ? new vscode.Hover(new vscode.MarkdownString().appendText(description))
          : null;
      },
    }),
  );
  context.subscriptions.push(
    vscode.languages.registerDefinitionProvider(selector, {
      async provideDefinition(doc, position) {
        const result = await analysisFor(doc);
        const word = doc.getWordRangeAtPosition(position, /\$?[A-Za-z_][A-Za-z0-9_]*/);
        if (!word) return [];
        const name = doc.getText(word).replace(/^\$/, '');
        const start = doc.offsetAt(word.start);
        const material =
          result?.references.some((r) => r.start === start && r.material) ||
          result?.symbols.some(
            (s) => s.selectionStart === start && s.kind === 'materialDeclaration',
          );
        return (
          result?.symbols
            .filter((s) => s.name === name && (s.kind === 'materialDeclaration') === material)
            .map(
              (s) => new vscode.Location(doc.uri, range(doc, s.selectionStart, s.selectionEnd)),
            ) ?? []
        );
      },
    }),
  );
  const register = (name: string, fn: () => unknown) =>
    context.subscriptions.push(
      vscode.commands.registerCommand(name, () =>
        Promise.resolve()
          .then(fn)
          .catch(
            (error) =>
              void vscode.window.showErrorMessage(
                `Modeler: ${error instanceof Error ? error.message : String(error)}`,
              ),
          ),
      ),
    );
  register('modeler.preview', preview);
  register('modeler.compile', preview);
  register('modeler.resetCamera', () => {
    if (trusted()) post({ type: 'action', action: 'reset', revision: binding.revision });
  });
  register('modeler.openFont', openFont);
  register('modeler.exportSTL', () => exportModel('stl'));
  register('modeler.exportPNG', () => exportModel('png'));
  register('modeler.newModel', async () => {
    const doc = await vscode.workspace.openTextDocument({ language: LANGUAGE, content: NEW_MODEL });
    await vscode.window.showTextDocument(doc);
  });
  for (const doc of vscode.workspace.textDocuments)
    if (doc.languageId === LANGUAGE) void analyzeDocument(doc);
  return {
    getPreviewState: () => ({
      uri: binding.uri,
      version: binding.version,
      revision: binding.revision,
      valid: binding.valid,
      open: !!panel,
      ready,
      codiconsLoaded,
    }),
  };
}
