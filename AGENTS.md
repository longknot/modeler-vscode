# modeler-vscode

Separate wrapper repository for modeler-v2. Do not edit ../modeler/ or the Mantra
reference. Source is strict TypeScript ESM; bundled VS Code host entry is CJS.

Follow approved spec/0001-extension.md; amend/review before changing behavior.
VSC requirement IDs belong to this repository. Tag tests and run npm run check;
traceability rejects uncovered/orphan IDs. Run relevant actual host/browser tests
for preview, lifecycle or privilege-boundary changes. Record evidence/limitations
in HANDOVER.md. Never present SwiftShader tests as NVIDIA tests.

Engine is vendored as an npm distribution in vendor, not copied source. Refresh
only through scripts/sync-engine.mjs and verify the full engine first. Keep lockfile
integrity in sync. Do not push/publish without explicit owner authorization.
