import { resolve } from 'node:path';
import { runTests } from '@vscode/test-electron';
await runTests({
  extensionDevelopmentPath: resolve(process.env.MODELER_PACKAGED_EXTENSION ?? '.'),
  extensionTestsPath: resolve('dist/test-host.cjs'),
  ...(process.env.VSCODE_EXECUTABLE_PATH
    ? { vscodeExecutablePath: process.env.VSCODE_EXECUTABLE_PATH }
    : {}),
  launchArgs: [
    '--disable-workspace-trust',
    '--skip-welcome',
    '--skip-release-notes',
    '--no-sandbox',
    '--disable-gpu-sandbox',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-extensions',
  ],
});
