# Handover — 2026-11-29

## Objective and result

Owner requested a VS Code extension similar in structure to ../mantra-vscode,
for modeler-v2, in a new Git-initialized modeler-vscode folder, with autonomous
implementation decisions. Complete first release at /projects/modeler.js/modeler-vscode.
SPEC-VSC-0001 is Verified after independent specification/conformance review.
Mantra and legacy modeler sources were read-only references; no engine API changes.

## Delivered

- Native .mdg editing: syntax/comments/brackets/snippets, parse/lower Problems,
  outline, local definitions, keyword/declaration completion and hover.
- One document-bound side preview, live or manual compilation, untitled support,
  stale-reply invalidation and previous-good image retention with export disabled
  after failures. Closing the document clears binding; preview closure disposes.
- Terminable5s Node analysis worker. Dedicated browser worker owns the public
  ModelerView with a backend bridge to WebGL2/default or explicit WebGPU raster.
  All costly operations/playback have a configurable10s deadline and restart.
- Camera orbit/zoom/reset, play/pause/seek, temporary parameters/presets, native local
  TTF/OTF picker bound as local-font, STL/current-pose and scene-only PNG/default1024.
- CSP/media-only resource roots, trusted-workspace guards, validated IPC, host-owned
  export tickets/dialogs and URI/version/revision rechecks before writing.
- Pinned modeler-v2@0.1.0 tarball in vendor, reproducible lockfile, fully bundled
  runtime, local VSIX, F5 config/tasks, examples, licenses and CI workflow. Build
  is independent of sibling checkout; explicit sync-engine refreshes the snapshot.

## Evidence

- npm run package:15/15 unit/worker tests, strict typecheck/lint,10/10 requirement
  coverage with no orphan tags, build and VSIX structural/content inspection pass.
  Log /tmp/modeler-vscode-package-final2.log. Bundle roughly127KB VSIX/20entries.
- Actual VSCode1.123.0 under Xvfb/Electron SwiftShader: activation, inferred .mdg
  language, diagnostics, symbols, completion, definition, actual preview readiness
  and source-close invalidation. Isolated packaged copy extracted into /tmp with
  no sibling sources/node_modules also passes. Log
  /tmp/modeler-vscode-packaged-host-final.log. This is explicitly a software GPU
  host test, not evidence of NVIDIA within VSCode.
- Native Chrome158.0.8127.88, NVIDIA/Pascal, fallback=false: actual WebGL2/WebGPU
  rendering, STL binary structure, scene PNG128x128 with colored pixels, params,
  seek/play, font glyph holes, error/recovery, GPU-upload-failure latch, old async
  capture across worker restart/idcollision, deliberately hung worker timeout and
  restart. No page errors or network writes. /tmp/modeler-vscode-browser-final.log.
  Inspected /tmp/modeler-vscode-glyph.png; scene/export screenshots in /tmp.
- Core engine npm run check passes828tests/12optional skips; allbuild/spec/trace
  checks pass. /tmp/modeler-vscode-engine-check.log. Bundled distribution hash in
  vendor/ENGINE.md and generated dist/build-info.json identifies the working-tree
  snapshot (sourceHEADalone does not include earlier verified uncommitted features).

## Decisions and next action

Install modeler-vscode-0.1.0.vsix and evaluate your own models. Read README for
commands/limits. This release explicitly defers ray tracing, module file resolution
(imports return MOD-E001), notebooks/debugger, workspace-wide symbols and formatting.
Font bindings are session-only; restart requires selecting the font again. VSCode
chooses its own GPU; native test Chrome does not set an installed extension policy.

Follow-up candidates: ray-tracing controls, sandboxed relative module resolution,
font-resource persistence with consent, richer navigation. No current blocker.

## State and cautions

New separate repository, main branch, initial verified local commit. No remote,
no pushes and no Marketplace publication. VSIX/dist/test profiles/node_modules are
ignored; packaged output remains locally available. Core unrelated uncommitted work
was retained. Build dependencies are local to this new repository.

Review fixed three races: GPU failure overwritten by Ready, old PNG pixels crossing
worker generations, and manual edits followed by font loads accepting old source.
Font/parameter operations now get new host revisions and cancel outstanding exports/
captures. Empty source after font selection reports engine EVAL-E001 instead of
claiming old geometry is current. Keep these regression witnesses.

VSIX SHA-256: fa05c482f3bc236d095a0a14b98effee8394fb18c77a042875df3062f08906e1
