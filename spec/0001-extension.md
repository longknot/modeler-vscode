---
id: SPEC-VSC-0001
title: Modeler v2 VS Code Extension
status: Verified
owners: [core]
created: 2026-11-29
updated: 2026-11-29
---

# Modeler v2 VS Code Extension

## Summary

A separate installable VS Code desktop/Remote extension for .mdg editing and
side-by-side Modeler v2 preview. Inspired by ../mantra-vscode's editor/command/
diagnostics/build separation. This extension has its own repository and VSC
requirement area; no engine API changes or legacy edits.

## Motivation

Make the current modeler-v2 engine usable from VS Code without a development
web server, external CLI, browser installation, or runtime sibling checkout.

## Goals and Non-goals

Language support, live diagnostics, worker-isolated preview, parameters/presets,
animation, local TTF/OTF fonts, STL and scene-only PNG export. WebGL2 default with
explicit WebGPU raster choice and availability errors. No automatic WebGPU
fallback, ray tracing in this first release, debugger, notebook, formatting,
module file resolution, Marketplace publication, or font persistence. Import
statements report the engine's unresolved-module diagnostic. Desktop/Remote VS
Code only (not vscode.dev extension-host support). VS Code chooses its renderer
adapter; this extension cannot force the Windows Chrome/NVIDIA test setup.

## Terminology

Snapshot = document URI, version and source. Revision = monotonic preview request
number. A bundled engine = pinned npm tarball in vendor plus built-in bundles.

## Requirements

- **VSC-R001** (MUST) The manifest MUST contribute language modeler-mdg for .mdg,
  TextMate grammar for actual v2 comments/strings/numbers/parameters/declarations/
  commands (including CONTOUR/GLYPHS/MATERIAL), brackets/comments configuration,
  snippets, commands, menus and documented settings. Old profiles remain valid.
- **VSC-R002** (MUST) Language services MUST provide current-buffer parse/lower
  diagnostics with engine codes and source spans when available, declaration
  outline, definitions for local named declarations, keyword/declaration
  completion and keyword hover. Parsing/lowering MUST run in a terminable Node
  worker with a5s deadline, never execute arbitrary user code or shell commands, and reject sources
  exceeding 1MiB UTF-8. Close/edit/dispose MUST cancel obsolete analysis; diagnostics
  MUST match the document version. Spanless diagnostics anchor at document start.
- **VSC-R003** (MUST) Preview/Compile commands MUST accept saved or untitled .mdg
  documents and open one bound side-by-side webview, update on explicit compile
  or debounced edits when livePreview=true, follow newly active .mdg documents,
  and retain its binding while the webview or unrelated editors have focus.
  Revision checks MUST reject late replies. Failed compilation MUST preserve the
  last successful image but disable export. Closing its document MUST clear the
  binding and disable actions. Closing a preview MUST dispose owned resources.
- **VSC-R004** (MUST) A dedicated browser worker MUST own createModeler and all
  parsing/evaluation/geometry/font operations. A render-backend bridge MUST send
  geometry/frames to the webview's WebGL2 or explicitly selected WebGPU backend.
  Timeout for compilation/font/parameter/seek work and stalled playback
  (default10s, configurable1..60s) or worker failure MUST
  terminate it, disable export and offer restart/recompile. Renderer failures
  MUST display an actionable error without silently changing backend.
- **VSC-R005** (MUST) Preview MUST provide drag orbit, wheel zoom, reset camera,
  square viewport sizing with DPR capped2, play/pause/seek for positive duration,
  parameter inputs and preset selection using engine metadata. Temporary parameter
  overrides MUST not edit source and MUST reset on document switch/source compile.
  Hidden previews MUST pause playback. Recompile MUST refresh controls/state.
- **VSC-R006** (MUST) Open Font MUST use a native explicit file picker for TTF/OTF,
  enforce16MiB before reading/sending bytes, bind local-font through the engine
  loader in the worker, retain an earlier valid font after a load error and
  recompile after success. No installed-font enumeration, URL fetch, or persistence.
  A worker restart clears fonts and communicates that they need reselecting.
- **VSC-R007** (MUST) STL/PNG exports MUST use the bound latest successful engine
  state, a user-invoked command/button, an extension-owned request token and native
  Save dialog. PNG MUST contain only the scene at configured square resolution
  (default1024,64..2048). Host MUST reject unsolicited/stale/oversize/malformed
  export replies, verify PNG signature or binary STL structure (84+50*triangleCount bytes), and
  recheck URI/version/revision after Save dialog and immediately before writing,
  including edits with livePreview=false. Host MUST never accept a webview-supplied
  output path. Cancellation MUST not write. Capture MUST redraw after idle.
- **VSC-R008** (MUST) Webview HTML MUST contain no source interpolation, use a
  restrictive CSP (no remote scripts, inline script, eval or remote connections),
  extension-media-only localResourceRoots, private acquireVsCodeApi and validated
  host message shapes. Workers MUST be single-file blob workers with no runtime
  imports. Preview/font/export require trusted workspaces; grammar/language
  services remain available in restricted mode. No telemetry, shell or server.
- **VSC-R009** (MUST) Build/package MUST bundle the pinned modeler-v2 distribution
  and runtime dependencies into an installable VSIX, runnable without sibling
  sources/node_modules. Source remains strict TypeScript ESM; only compiled host
  bundles use CJS required by the chosen VS Code loader. Include licenses,
  developer F5 launch/tasks, reproducible lockfile, README and example .mdg files.
  A documented explicit sync-engine script may refresh the vendored engine.
- **VSC-R010** (MUST) Verification MUST include tagged unit/worker tests for
  stale/error/limits/protocol/export behavior, actual browser rendering and
  worker compilation/export recovery, actual VS Code extension-host activation/
  language services/commands, exact requirement traceability and VSIX inspection.
  Platform-specific GPU tests MUST report their actual environment; unavailable
  capabilities MUST not be silently presented as passing. The engine full check
  MUST pass; runtime behavior must reuse its public API.

## Grammar and Interface

No DSL changes. Extension id longknot.modeler-vscode, language id modeler-mdg.
Commands modeler.preview, modeler.compile, modeler.resetCamera, modeler.exportSTL,
modeler.exportPNG, modeler.openFont, modeler.newModel. Node and browser protocols
are discriminated unions with runtime validation at privilege boundaries.

## Semantics

Native text document stays authoritative; webview contains controls and preview
only. No source text is executed as JS or included in HTML. Runtime errors without
source spans are presented in preview/status and Problems at document start.
Parameters/presets recompile in worker; fonts live only as worker-local resources.
A shared current revision covers UI actions; changing documents invalidates exports.
Only the latest snapshot can enable export. Unexpected worker termination requires
recompile; a configured deadline bounds expensive code independently of engine
limits. Export pixel capture returns to the worker for existing engine PNG encoding.

## IR Mapping

No new IR. Use pinned modeler-v2 public root/language/render/fonts entry points.
All extension requirements/tests live here; the engine traceability remains intact.

## Errors and Edge Cases

Document close, untitled sources, canceled dialogs, font parse failure, malformed
messages, stale worker replies, GL context/backend failure, timeout, worker restart,
untrusted workspace and missing WebGPU must be explicit and recoverable. Initial
imports return MOD-E001 rather than attempting ambient filesystem access.

## Acceptance Criteria

```gherkin
Given a .mdg document with a colored model
When Preview is invoked
Then a separate native editor and a rendered scene remain usable side by side

Given an edit with a syntax error
When analysis completes
Then a coded Problem identifies its span and the previous image remains visible

Given a valid latest preview
When STL or PNG export is invoked and a destination selected
Then a valid model or scene-only square image is written there

Given pathological compilation
When its deadline expires
Then editing remains responsive and restart can compile a small scene
```

## Test Plan

| Requirement | Evidence |
| --- | --- |
| VSC-R001 | test/language.test.ts + test/extension-host.ts |
| VSC-R002 | test/analysis.test.ts + test/extension-host.ts |
| VSC-R003 | test/protocol.test.ts + test/extension-host.ts + test/browser.mjs |
| VSC-R004 | test/runtime.test.ts + test/browser.mjs |
| VSC-R005 | test/runtime.test.ts + test/browser.mjs |
| VSC-R006 | test/runtime.test.ts + test/extension-host.ts + test/browser.mjs |
| VSC-R007 | test/protocol.test.ts + test/runtime.test.ts + test/browser.mjs |
| VSC-R008 | test/protocol.test.ts + test/extension-host.ts |
| VSC-R009 | test/language.test.ts + scripts/inspect-package.mjs |
| VSC-R010 | scripts/traceability.mjs + actual verification logs |

## Parity Notes

Mantra's extension is read-only architectural reference. Modeler uses bundled
engine workers and a 3D preview instead of Mantra's CLI/debugger/notebook features.

## Open Questions

None for this release. Ray tracing and module resolution are follow-up features.

## Changelog

- 2026-11-29 — Drafted bounded first release using owner authorization to make
  implementation decisions. Separate wrapper location follows explicit request.

- 2026-11-29 — Approved under ADR-0009 after independent vscode_spec_review
  and self-review. Clarified all expensive worker deadlines, binary STL structure
  and export invalidation across Save dialogs. Wrapper-only public API reuse.

- 2026-11-29 — Clarified conformance details before fixes: a successful worker
  compile requires GPU upload/render acceptance before Ready; capture replies
  retain worker/backend generation and revision; font binding always carries
  current source, queues until ready, and parameter/font recompiles advance the
  host revision and cancel pending captures/exports. No feature scope change.

- 2026-11-29 — Implemented and Verified after independent conformance review.
  Fifteen unit/worker tests pass; all10requirements have tagged coverage.
  Actual VS Code1.123 activation/services/preview and isolated VSIX tests pass
  under Xvfb/Electron SwiftShader. Native Chrome158/NVIDIA raster suite passes
  WebGL2/WebGPU, PNG/STL, controls/fonts, GPU rejection, stale capture and timeout
  recovery. Engine fullcheck828pass/12optional skips; VSIX inspection passes.
