---
id: SPEC-VSC-0001
title: modeler.js VS Code Extension
status: Verified
owners: [core]
created: 2026-11-29
updated: 2026-12-30
---

# modeler.js VS Code Extension

## Summary

A separate installable VS Code desktop/Remote extension for .mdg editing and
side-by-side modeler.js preview. Inspired by ../mantra-vscode's editor/command/
diagnostics/build separation. This extension has its own repository and VSC
requirement area; no engine API changes or legacy edits.

## Motivation

Make the current modeler-v2 engine usable from VS Code without a development
web server, external CLI, browser installation, or runtime sibling checkout.

## Goals and Non-goals

Language support, live diagnostics, worker-isolated preview, parameters/presets,
animation, local TTF/OTF fonts, STL and scene-only PNG export. WebGL2 default with
explicit WebGPU raster and ray tracing choices with availability errors. No automatic WebGPU
fallback, debugger, notebook, formatting,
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
  snippets, commands, menus and documented settings. Highlight spline,
  connect, inverse (~), pose component operands and rigid/dynamic controls. Old profiles remain valid.
  Display modeler.js as the product name. Highlight live parameters, fov,
  cyclic, sample, reverse, resample, shared, BEZIERTO, ANCHOR, profile, solid,
  union, intersect, difference and xor. Include named material and anchor snippets.
- **VSC-R002** (MUST) Language services MUST provide current-buffer parse/lower
  diagnostics with engine codes and source spans when available, declaration
  outline, definitions for local named declarations, keyword/declaration
  completion and keyword hover including spline, connect and the five pose components.
  Include hover and completion for the additional VSC-R001 vocabulary.
  Include named materials and track, profile, solid and Boolean expression
  bindings in the outline, declaration completions and local definitions.
  Resolve material uses and inheritance separately from same-named rules. Parsing/lowering MUST run in a terminable Node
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
  geometry/frames to the webview's WebGL2, explicitly selected WebGPU raster, or
  WebGPU ray tracing backend.
  For mixed rigid/dynamic geometry the bridge MUST expose uploadParts only
  when the selected renderer implements it, preserve ordered part identities
  across seeks on the renderer side. An unchanged slot refers to the previous
  part at that index in the same revision. A new compile MUST
  start with complete parts. Unsupported renderers report ANIM-E006.
  Single uploads and renderer changes MUST NOT replay stale mixed parts.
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
- **VSC-R009** (MUST) Build/package MUST bundle the pinned `@longknot/modeler` distribution
  and runtime dependencies into an installable VSIX, runnable without sibling
  sources/node_modules. Source remains strict TypeScript ESM; only compiled host
  bundles use CJS required by the chosen VS Code loader. Include licenses,
  developer F5 launch/tasks, reproducible lockfile, README and example .mdg files.
  A documented explicit sync-engine script may refresh the vendored engine.
  Extension 0.2.0 MUST pin the published 0.5.0 distribution, byte-identical to
  the verified npm tarball. Its installed engine version,
  lockfile SHA-512 and packaged build-info SHA-256 MUST match the vendor archive.
- **VSC-R010** (MUST) Verification MUST include tagged unit/worker tests for
  stale/error/limits/protocol/export behavior, actual browser rendering and
  worker compilation/export recovery, actual VS Code extension-host activation/
  language services/commands, exact requirement traceability and VSIX inspection.
  Platform-specific GPU tests MUST report their actual environment; unavailable
  capabilities MUST not be silently presented as passing. The engine full check
  MUST pass; runtime behavior must reuse its public API.

- **VSC-R011** (MUST) Drag orbit MUST match the webapp: dx / canvas clientWidth
  and -dy / canvas clientHeight passed to engine orbit, with dimensions at least1.
  Only the primary left pointer controls orbit; release/cancel/lost capture ends
  dragging. Resizing MUST use current CSS dimensions, independent of DPR.
- **VSC-R012** (MUST) Renderer selection MUST offer WebGPU ray tracing using the
  bundled public createWebGPUPathTracerBackend, shadows and progressive sampling.
  Ray-only controls MUST offer samples16/64/256 (default64) and surface
  interactions1/3/6 (default3), plus an unchecked Suppress Fresnel checkbox using
  public suppressFresnel (SPEC0370 RND-R104), applied to preview and PNG capture by recreating
  the backend and recompiling. Progress MUST show completed/target samples and
  stop monitoring disposed backends. Missing WebGPU, device loss and startup
  failure MUST disable exports and show actionable errors without fallback.
  Superseded asynchronous backend creations MUST be disposed and MUST NOT
  replace the selected backend or report stale failures.
- **VSC-R013** (MUST) Ray tracing MUST retain authored lights unchanged, taking precedence over
  all studio conversion. The worker MUST forward original engine lights;
  only the renderer adapter injects defaults when no authored lights exist. For
  geometry without explicit materials, raster preview lights MUST be converted
  to inverse-square power by multiplying color by pi * squared distance from
  geometry bounds center, capped to keep absolute color components at most1e6.
  Material scenes without lights MUST use studio lights with positions/powers
  [2,3,2]/[50,50,50], [-2.5,-1,1.5]/[30,18,15], [0,-2,-2.5]/[12,15,27].
  The selected renderer MUST serve scene-only PNG capture with current camera
  and samples through the existing host authorization and generation guards.

- **VSC-R014** (MUST) Every source compile sent to the model worker MUST carry
  the selected renderer's public capability descriptor when available. The worker
  backend bridge MUST expose that descriptor through getCapabilities for that
  compilation and subsequent parameter/font recompiles. Source compile after a
  renderer switch or worker restart MUST replace it with the current descriptor;
  absence MUST clear any earlier descriptor. The bridge MUST NOT advertise
  capabilities that the selected backend did not report. Surface-v1 MATERIAL
  scenes MUST compile, render and export PNG with the ray tracer selected, while
  unsupported backends MUST retain the engine's material rejection behavior.
  Enable materialPreview on both raster factories for named and anonymous
  surface-v1 materials. Retain the default WebGL2 selection and offline
  single-document scope. No external textures or scene manifest loading.

- **VSC-R015** (MUST) The native preview tab title MUST be `Modeler · <basename>`
  for its currently bound document, updating on each binding/compile including
  switching saved or untitled documents and failed/oversized compilations.
  Closing the bound document MUST reset the title to `Modeler Preview` until a
  new document binds. Focusing the preview or an unrelated editor MUST retain
  the bound title. The webview MUST NOT repeat the bound filename in its content.
- **VSC-R016** (MUST) The webview MUST use a compact wrapping toolbar with the
  backend selector without a visible Renderer label (accessible name/title Renderer),
  and an icon-only Codicon debug-restart reset action (accessible name/title Reset view);
  compile/restart/export/font actions
  are accessible through VSC-R018. Playback controls for positive-duration models
  MUST remain visible without opening any disclosure. Parameter inputs are
  accessed through VSC-R021 and Presets through VSC-R020. Ray-specific controls and progress MUST be accessed
  through the backend settings overlay in VSC-R024, replacing the disclosure.
  Source/settings recompiles MUST preserve its open state; actual renderer changes
  MUST close it. Opening/closing overlays MUST NOT recreate the renderer.
  The layout MUST avoid horizontal overflow at320CSS pixels. Existing action IDs,
  authorization and renderer/sample/depth behavior MUST remain intact.

- **VSC-R017** (MUST) The bundled engine MUST support approved SPEC-0350
  explicit backslash command/repeat continuations in both language analysis and
  the preview worker. Chained calls and marked repeat targets MUST retain their
  predecessor's exit frame, including FRAME camera tracks sampled through seek.
  Invalid dangling markers MUST retain coded diagnostics. Engine refresh MUST
  use scripts/sync-engine.mjs after the sibling full check, update tarball/lockfile
  integrity together and retain standalone build/VSIX behavior. Verification MUST
  include an isolated continuation fixture and actual rollercoaster-pov.mdg compile
  and seek evidence; samples and engine source MUST NOT be rewritten to avoid syntax.

- **VSC-R018** (MUST) Compile, Restart, Export STL, Export PNG and Open Font MUST be grouped in a
  cog-triggered `Preview actions` disclosure at the right of the webview toolbar,
  initially closed, without duplicate action buttons outside it. Opening it MUST
  expose normally tabbable buttons; Enter/Space on its trigger MUST toggle it.
  Escape MUST close it and focus its trigger when no submenu is open; clicking outside MUST close it;
  invoking an enabled action MUST close it and use the existing action protocol.
  Export buttons MUST retain their compiled-state disabled behavior and host token/
  revision/trust guards. The menu MUST remain within the320CSS-pixel viewport.
- **VSC-R019** (MUST) The positive-duration playback row (Play/Pause, time slider,
  time display) MUST appear directly below the scene canvas and before status/error
  text, remain visible without hover, and retain its existing play/pause/seek and
  hidden-preview pause behavior. Static models MUST hide the row. At320CSS pixels
  the row MUST remain within the viewport, with no overlap on the scene or actions.

- **VSC-R020** (MUST) The cog menu MUST offer a `Presets` button controlling an
  indented submenu of current model preset names, without a duplicate preset
  selector outside the menu. It MUST be disabled when no presets exist or the
  latest preview is not successfully compiled. Enter/Space or click MUST toggle
  it; preset buttons MUST be keyboard tabbable. Escape in an open submenu MUST
  close only that submenu and focus its button; the next Escape closes the cog.
  Closing the cog by any route or recompiling metadata MUST collapse the submenu.
  Selecting a preset MUST merge its values with current temporary parameter
  overrides, use the existing params/revision protocol without editing source,
  close both menu levels and focus the cog. Source compile or document switch
  MUST refresh names and reset overrides. Preset labels MUST be treated as text;
  long names/many entries MUST not overflow the320CSS-pixel viewport.

- **VSC-R021** (MUST) A settings/sliders-style `Parameters` icon button MUST
  appear immediately left of the cog. Parameters MUST start hidden and open/close
  through that button as a vertically stacked, scrollable overlay anchored inside
  the right edge of the scene viewport, without resizing the canvas or moving
  playback. The button MUST expose aria-controls/aria-expanded and be disabled
  when no parameter metadata exists (it remains usable to inspect disabled controls
  while a model is stale/busy/failed). A close button and
  Escape (after any open cog menu is dismissed) MUST close the panel and return
  focus to its toggle. Opening MUST focus the first enabled parameter control, or its Close button
  when all controls are disabled. The panel MUST
  remain open through parameter/preset recompiles, but close on source compile or
  document closure. Controls MUST disable while stale/busy/failed. Overlay interaction
  MUST NOT orbit the camera. It MUST fit the320CSS-pixel viewport; long names and
  many controls MUST wrap/scroll within the scene.
- **VSC-R022** (MUST) Each int/float parameter MUST offer an associated range
  slider plus its exact number field, reflecting the same value after compile,
  presets and edits. Explicit bounds MUST be honored. For missing bounds, let
  d=max(1,abs(current)); use min=min(0,current-d) and max=max(1,current+d), clamped
  to finite +/-Number.MAX_VALUE, replacing only absent bounds. Integer slider
  bounds MUST round inward (ceil min/floor max) and step1; float sliders MUST use
  step any. Equal-bound sliders MUST be disabled. Slider input MUST update the
  number field without compiling; change (release/keyboard commit) MUST send one
  existing temporary params request. Number-field edits MUST update the slider
  and use the same request path. Boolean/enum controls MUST remain checkbox/select.
  All controls MUST be individually labelled; source and existing revision/parameter
  validation behavior MUST remain unchanged. Keyboard slider commits MUST restore
  focus to the same logical control after a successful metadata rebuild when the
  user has not moved focus elsewhere.

- **VSC-R023** (MUST) Preview parameter/actions toggles MUST use official Codicon
  `settings` and `gear` glyphs; Reset view MUST use Codicon `debug-restart`. Playback MUST use Codicon `play` while paused and
  `debug-pause` while playing, with its accessible name/title `Play`/`Pause` and
  aria-pressed reflecting that state across all existing playback state transitions.
  Decorative glyphs MUST be aria-hidden; toggle labels/expanded state MUST remain.
  The exact @vscode/codicons package version MUST be pinned in dev dependencies
  and lockfile. Build MUST copy its official CSS/font and license into media,
  packaged in the VSIX with attribution. Webview URIs MUST load the local CSS/font
  under a media-only font-src CSP, without remote font/network dependencies or
  access to VS Code private font paths. Verification MUST prove the actual font
  loads and glyph CSS is active in browser and isolated packaged VS Code preview.
  A validated iconStatus {loaded:boolean} message MAY report font readiness to the
  host test API; it MUST NOT authorize model actions or block compilation on failure.

- **VSC-R024** (MUST) A Codicon `symbol-color` button labelled `Backend settings`
  MUST appear left of the Parameters/cog pair. It MUST be disabled when the selected
  backend has no additional settings (currently all raster backends). For WebGPU
  ray tracing it MUST toggle a default-hidden, scrollable right-side scene overlay
  titled `Ray tracing settings`, containing the existing samples/interactions/
  progress controls. It MUST expose aria-controls/aria-expanded, focus the first
  settings control on opening, and offer Close/Escape returning focus to its toggle
  after any open cog menu is dismissed. Parameter and backend overlays MUST be
  mutually exclusive. Source compile and sample/depth changes MUST preserve the
  backend panel's open state and values; actual renderer selection changes and
  document closure MUST close it. Failed ray-tracer startup MUST leave the toggle
  usable for changing settings/retrying. Opening/closing MUST NOT resize the canvas,
  move playback, orbit the camera or recreate the renderer. Panel MUST fit/scroll
  inside the scene at320CSS pixels, with no horizontal overflow.
- **VSC-R025** (MUST) Buttons, comboboxes and the cog trigger MUST have no visible
  border and transparent rest-state backgrounds so their surrounding toolbar/menu/
  overlay panel background shows through. Hover/disabled affordances and visible
  keyboard focus outlines MUST remain. Native select option popups MUST retain
  readable themed foreground/background colors. Numeric input fields and overlay
  container borders MAY retain existing styling. All prior control behavior and
  accessible labels MUST remain unchanged.
- **VSC-R026** (MUST) The Extension workflow MUST offer the inspected VSIX
  as a run artifact after packaging and host tests succeed. Only a push
  of a tag matching `v` plus the extension's package.json version may publish
  that file as a GitHub Release. A mismatched `v` tag MUST fail validation.
  Branches, pull requests, manual runs, deleted tags and other tags MUST
  never publish. Only the separate release job may request contents write
  access. It MUST use the existing tag and tested artifact without rebuilding
  or replacing an existing release.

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

No new IR. Use pinned `@longknot/modeler` public root/language/render/fonts entry points.
All extension requirements/tests live here; the engine traceability remains intact.

## Errors and Edge Cases

Document close, untitled sources, canceled dialogs, font parse failure, malformed
messages, stale worker replies, GL context/backend failure, timeout, worker restart,
untrusted workspace and missing WebGPU must be explicit and recoverable. Initial
imports return MOD-E001 rather than attempting ambient filesystem access.

## Acceptance Criteria

Given local material and rule declarations with the same name, when navigating
from a material reference or its parent, then only the material is selected.
A procedural call selects only the rule. Given one-line expression rules,
then each appears in the outline with its declared name.

Given a named material on a sphere, when switching between WebGL2 and WebGPU
raster, then both advertise surface-v1 and preview and PNG capture succeed.

Given the published `@longknot/modeler@0.5.0` archive, when the engine
is refreshed, then the vendored tarball must match its SHA-256
`aae1dd9a26489b5c689938d06749250913fb1a3edc2ff1c0bafcbfb01bf2f994`.

Given the vendored 0.5.0 distribution, when a spline-driven connected model
is analyzed and compiled in the worker, then diagnostics are empty and
seeking changes its pose. Given mixed geometry, when seeking with a raster
renderer, then unchanged parts retain identity and changed parts update.
When the backend lacks uploadParts the same source reports ANIM-E006.
When the standalone VSIX is inspected, the recorded version and archive
hash must agree with the installed engine and vendor pin.

Given extension version 0.2.0, when a push of v0.2.0 passes the checks,
then the release command attaches modeler-vscode-0.2.0.vsix to v0.2.0.
Given a push of v0.5.0, validation fails even if the engine is 0.5.0.
Given a manual run on v0.2.0 or a branch push, only the artifact is produced.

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

Given equal fractional drags in the webapp and extension
When the primary pointer moves vertically or horizontally
Then both pass equal orbit deltas with the same vertical sign

Given WebGPU ray tracing is selected
When a model compiles and sampling completes
Then progress reaches the selected target and scene PNG export contains the model

Given ray tracing cannot start
When its startup rejects
Then exports remain disabled and another renderer can be selected

Given a scene with an explicit MATERIAL
When WebGPU ray tracing is selected and the worker compiles or restarts
Then it accepts the material and scene-only PNG contains the model

Given a backend without surface-v1 support
When the same material scene is compiled
Then the engine reports unsupported materials and export remains disabled

Given a bound preview and a second .mdg editor
When the second editor becomes active and then the first becomes active again
Then the native preview tab tracks each bound filename without a duplicate in its content

Given ray tracing and an animated parameterized model
When the preview loads
Then ray settings are collapsed while backend, playback and parameter/preset controls remain usable
When ray settings are expanded or collapsed
Then the existing renderer remains active and the controls retain their values

Given a model chaining named pieces with explicit backslashes
When language analysis and preview compilation run against the bundled engine
Then there is no unexpected-backslash diagnostic and subsequent pieces use prior exits
When a camera track using those pieces seeks forward
Then its sampled view changes reproducibly

Given a successfully compiled preview
When Preview actions is expanded with keyboard or pointer
Then Compile, Restart, STL, PNG and Open Font are accessible inside the menu
When Escape with no submenu open, an outside click or an enabled action is used
Then the menu closes and existing action guards remain effective

Given a model with positive duration
When the preview is rendered
Then playback controls are visible directly below the canvas without covering it

Given a parameterized model with named presets
When the cog Presets submenu is opened and a preset is selected
Then its values apply through temporary parameter overrides and both menus close
When a model without presets or an unsuccessful current preview is shown
Then the Presets entry is disabled

Given a model with numeric, boolean and enum parameters
When Parameters is toggled
Then the stacked panel overlays the right of the unchanged canvas and focuses its first input
When a numeric slider is dragged then released
Then its number updates during the drag and one temporary parameter update applies on release
When a preset is selected
Then the open panel stays open and both numeric controls show the preset values

Given a standalone packaged preview
When icons are displayed
Then the bundled Codicon font loads locally for settings, gear and playback glyphs
When playback starts, pauses, seeks or completes
Then the glyph and accessible Play/Pause name reflect its state

Given WebGPU ray tracing is selected
When Backend settings is toggled
Then its existing controls overlay the right of the unchanged scene
When a parameter panel is opened or a raster renderer is selected
Then the backend panel closes

Given a themed preview
When controls are at rest and then keyboard-focused
Then buttons and comboboxes blend into their panels and the focus outline remains visible

Given the compact toolbar
When the preview is displayed
Then the renderer dropdown has no visible Renderer label and Reset view shows a debug-restart glyph
And both controls retain their accessible names and tooltips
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
| VSC-R011 | test/orbit.test.ts + test/browser.mjs |
| VSC-R012 | test/browser.mjs (GPU progress, controls, failure and switch recovery) |
| VSC-R013 | test/lighting.test.ts + test/browser.mjs (ray PNG) |
| VSC-R014 | test/runtime.test.ts (capability forwarding/retention/reset) + test/browser.mjs (MATERIAL compile/restart/PNG/backend switching) |
| VSC-R015 | test/extension-host.ts (native tab switching/close/focus) + test/browser.mjs (no duplicate filename) |
| VSC-R016 | test/browser.mjs (default-hidden overlay, keyboard access, primary controls, narrow layout and state preservation) |
| VSC-R017 | test/analysis.test.ts + test/runtime.test.ts + test/browser.mjs + actual rollercoaster compile/seek smoke log |
| VSC-R018 | test/browser.mjs (menu keyboard/pointer/outside/Escape/actions/disabled exports/narrow viewport) |
| VSC-R019 | test/browser.mjs (playback placement/static hide/play/pause/seek/narrow viewport) |
| VSC-R020 | test/browser.mjs (preset submenu keyboard/disable/selection/refresh/override merge/narrow bounds) |
| VSC-R021 | test/browser.mjs (default/toggle/focus/close/persistence/canvas bounds/narrow overlay/no-orbit) |
| VSC-R022 | test/parameter-ranges.test.ts + test/browser.mjs (bounds/types/sync/commit/preset/source preservation) |
| VSC-R023 | test/protocol.test.ts + test/language.test.ts + test/browser.mjs + scripts/inspect-package.mjs + isolated VSIX host |
| VSC-R024 | test/browser.mjs (backend overlay glyph/default/toggle/keyboard/bounds/persistence/exclusion/recovery) |
| VSC-R025 | test/browser.mjs (computed border/background/focus/theme and existing control regressions) |
| VSC-R026 | test/release.test.ts (tag and asset selection), isolated workflow run with simulated GitHub CLI |

## Parity Notes

Mantra's extension is read-only architectural reference. Modeler uses bundled
engine workers and a 3D preview instead of Mantra's CLI/debugger/notebook features.

## Open Questions

None for this change. Module resolution remains deferred.

## Changelog

- 2026-12-30 — Implemented and verified VSC-R001/002/009/014 after independent
  conformance review. The published engine matched the local build. The clean
  VSIX, 30 tests, all 26 requirements, native Chrome suite and isolated VS Code
  host passed. See HANDOVER.md for software rendering timings.

- 2026-12-30 — Approved after independent and self-review. The pinned engine
  supports named materials on both raster paths with explicit opt-in.
  Keep capability rejection coverage for renderers without surface-v1.

- 2026-12-30 — Proposed VSC-R001/002/009/014 updates for extension 0.2.0
  with the published modeler.js 0.5.0 engine, editor support and raster materials.

- 2026-12-20 — Implemented and locally verified VSC-R026 with tag selection
  tests, a clean package and host run, and the release step against a simulated
  GitHub CLI. Live publication remains untested.

- 2026-12-20 — Approved VSC-R026 under ADR-0009 after self-review. An
  explicit extension version tag identifies a release and allows the build
  and tests to keep read-only permissions. GitHub Releases are independent
  of Marketplace publication.

- 2026-12-20 — Implemented and verified the VSC-R009 pin. The archive matches
  npm byte for byte. All 26 extension tests, the VSC-R017 rollercoaster
  seek check, native Chrome, VSIX inspection, isolated VS Code activation
  and independent conformance review passed. See HANDOVER.md for hashes.

- 2026-12-20 — Approved the VSC-R009 amendment under ADR-0009 after
  independent review and self-review. The npm release contains the camera
  fix and its digest was confirmed against a fresh registry download.

- 2026-12-20 — Proposed VSC-R009 refresh to the published 0.2.3 engine,
  which includes the attached-camera correction. Check the registry archive
  digest in the tagged packaging test and retain VSC-R017 seek coverage.
  Keep the VSIX version and editor behavior unchanged.

- 2026-12-19 — Implemented and verified the engine refresh. The checked
  local 0.2.2 distribution passed 26 extension tests, 25/25 requirement
  coverage, VSIX inspection, Chrome 159 on NVIDIA and an isolated VS Code
  1.148 host on SwiftShader. Historical rollercoaster seek and independent
  conformance review passed. See HANDOVER.md for archive fingerprints.

- 2026-12-19 — Amendment Approved under ADR-0009 after independent vscode_review
  approval and self-review. Preserve renderer identity by index within a revision.
  Validate against the 0.2.2 local distribution and both installed workers.
  Retain the local reset icon choice and all accessibility assertions.

- 2026-12-19 — VSC-R009/017 require the checked local 0.2.2 snapshot
  with the ANIM-R011 camera correction. The registry archive failed the
  existing continuation seek regression. Record the snapshot hash separately.

- 2026-12-19 — Proposed scoped engine refresh under VSC-R001/002/004/009/014/017.
  Test language coverage, worker seek and mixed part support, integrity and the
  standalone package. VSC-R016/023 follow the existing local debug-restart
  glyph edit, keeping the exact glyph check, label, tooltip and reset action.
  No change to public commands, host privileges or export formats.

- 2026-12-01 — VSC-R012 Fresnel checkbox Verified: core full875pass/19optional skips
  before sync; clean native GPU math/captures/photon forwarding and actual webapp
  toggle pass. Extension24unit/25requirements/package/native checkbox+recreation+
  settings/overlay retention+PNG while true and isolated host pass. False default,
  tooltip and consistent public engine option retain existing lifecycle guards.

- 2026-12-01 — Approved after independent fresnel_spec_review: VSC-R012 Suppress Fresnel backend-overlay checkbox using
  SPEC0370 RND-R104 public option. Recreate/recompile, retain overlay/other settings,
  false default, explain artistic effect and retained TIR; no privilege changes.

- 2026-12-01 — Verified RND-R103 engine refresh: core873pass/18optional skips before
  pack; native mixed-glass and existing target regressions, actual webapp sample,
  archive/lock SHA512, extension24unit/25requirements/package/native browser and
  isolated VSCode host all pass. No wrapper UI/API changes.

- 2026-12-01 — Approved bundled engine refresh under existing VSC-R009/014/017
  and SPEC0370 RND-R103 after independent core spec review. Permit ordinary glass
  beside opaque targeted mirror replacement; no new extension controls/API. Refresh
  through sync-engine only after core checks, then package/browser/host verification.

- 2026-12-01 — Verified SPEC0370 engine refresh: core871pass/17optional skips before
  pack, matching archive/lock integrity; extension24unit/25requirements, native GPU
  glass compile and all regressions, isolated VSCode host and actual sample compile
  pass. No wrapper API/authorization changes.


- 2026-12-01 — Approved engine refresh under existing VSC-R009/014/017 and
  SPEC-0370 after independent core spec review. Bundle smooth dielectric transport
  only through sync-engine after full check; add actual glass fixture browser compile
  witness while preserving all material/renderer/export regression tests.


- 2026-11-30 — Implemented and Verified VSC-R016/023 toolbar-label amendment
  after independent toolbar_label_conformance_review (pass). Package/check passes
  24unit tests and25/25requirements; native NVIDIA browser verifies official
  discard glyph, no visible Renderer/Reset view text, accessible names/tooltips and
  actual reset command. Isolated VSCode1.148/SwiftShader host passes. Inspected
  updated full preview screenshot. No renderer/protocol/dependency changes.


- 2026-11-30 — Approved VSC-R016/023 toolbar-label amendment under ADR-0009
  after independent toolbar_label_spec_review and spec-authoring self-review.
  Codicon discard exists in the pinned font; accessible names/tooltips retain
  control meaning and existing reset/renderer actions are unchanged.


- 2026-11-30 — Proposed owner-requested compact toolbar amendment to VSC-R016/023:
  remove visible Renderer label while retaining accessible name/title; replace Reset
  view text with official discard glyph (owner corrected initial discord spelling).
  Keep reset protocol and themed/focus styles intact; browser glyph/name/reset checks.


- 2026-11-30 — Implemented and Verified VSC-R024..025/amended016 after
  independent backend_panel_conformance_review (pass). Package/check passes24unit
  tests and25/25requirements. Native NVIDIA browser verifies border/background/
  themed option/focus styles, symbol-color overlay geometry/default/keyboard,
  source/settings persistence, renderer-change close, mutual exclusion and recovery.
  Isolated VSCode1.148/SwiftShader host passes; inspected narrow overlay screenshot.
  Existing renderer/API/authorization behavior and numeric field styling retained.


- 2026-11-30 — Approved VSC-R024..025/amended016 under ADR-0009 after
  independent backend_panel_spec_review and spec-authoring self-review. Existing
  ray controls/authorization remain; preserve keyboard focus and test source/
  settings rebuild persistence separately from actual renderer selection changes.


- 2026-11-30 — Proposed owner-requested panel-blended borderless controls and
  symbol-color backend settings overlay (VSC-R024..025), superseding VSC-R016 ray
  disclosure. Preserve ray controls/state on source/settings recompiles, close on
  actual renderer changes, and use one right-side overlay at a time.


- 2026-11-30 — Implemented and Verified VSC-R023 after independent
  codicons_conformance_review (pass). Package/check passes24unit tests and23/23
  requirements; VSIX includes exact upstream font/CSS and both license files.
  Native NVIDIA browser verifies real font loading/glyph CSS and playback icon/
  accessible state through play/pause/seek/completion. Isolated VSCode1.148 host
  explicitly confirms local Codicon font load. Inspected full preview screenshot.


- 2026-11-30 — Approved VSC-R023 under ADR-0009 after independent
  codicons_spec_review and spec-authoring self-review. Added explicit packaged-host
  font-load diagnostic to satisfy review suggestion without coupling model readiness
  or authorization to cosmetic font load. Exact official package pin required.


- 2026-11-30 — Spec review approved VSC-R023. Clarified before implementation:
  webview reports validated iconStatus {loaded:boolean} diagnostics so isolated
  host tests can prove font load; it grants no compile/export authority and font
  failure does not block the model worker. Expose status only in existing test API.


- 2026-11-30 — Proposed owner-requested official Codicons for parameter/actions
  and playback controls (VSC-R023). Bundle pinned CSS/font/license in media, allow
  fonts only from existing webview local source, preserve accessible labels/state.
  Plan package/CSP/unit witnesses and actual font-load/playback GPU browser checks.


- 2026-11-30 — Implemented and Verified VSC-R021..022/amended016 after
  independent parameter_panel_conformance_review (pass). Package/check passes22unit
  tests and22/22requirements. Native NVIDIA browser verifies overlay bounds/default/
  toggles/scroll/no orbit, slider preview/single commit/precise fields, repeated
  keyboard focus, background-focus guard, stale-control Close fallback, preset
  synchronization and existing regressions. Isolated VSCode1.148/SwiftShader host
  passes. Inspected320px overlay screenshot. No engine/API/protocol changes.


- 2026-11-30 — Clarified and approved VSC-R021 focus fallback under ADR-0009
  after conformance review: stale/busy/failed metadata is inspectable but controls
  are disabled, so opening focuses Close when no enabled parameter control exists.
  This preserves keyboard navigation without enabling edits on invalid state.


- 2026-11-30 — Approved VSC-R021..022/amended016 under ADR-0009 after
  independent parameter_panel_spec_review. Resolved focus conflict by retaining
  the toggle when metadata exists while disabling edits; first-control focus
  includes enums and keyboard slider commits restore logical focus after rebuild.


- 2026-11-30 — Proposed owner-requested parameter overlay and associated numeric
  sliders (VSC-R021..022), superseding always-visible parameter fields in VSC-R016.
  Keep precise numeric, bool and enum editing; use finite deterministic fallback
  ranges when unbounded. Commit expensive changes on release, not every drag pixel.


- 2026-11-30 — Implemented and Verified VSC-R020 and VSC-R016/018 amendments
  after independent presets_conformance_review (pass). Package/check passes20unit
  tests and20/20requirements. Native NVIDIA browser verifies moved Compile/Restart,
  nested Presets keyboard/dismiss/focus behavior, disabled empty/stale states,
  temporary override merging/source preservation/reset and long-name320px bounds.
  Standalone VSIX inspection and actual isolated VSCode1.148/SwiftShader host pass.


- 2026-11-30 — Approved VSC-R020 and VSC-R016/018 amendments under ADR-0009
  after independent presets_spec_review and spec-authoring self-review. Preserve
  parameter override/revision semantics, explicitly test disabled empty/stale menus
  and nested Escape. Compile/Restart retain their existing command behavior.


- 2026-11-30 — Proposed owner-requested Compile/Restart relocation into cog,
  plus Presets submenu (VSC-R020); amended VSC-R016/018 inventories and preset
  placement. Use an indented submenu to fit narrow previews, native button keyboard
  activation, two-level Escape handling and unchanged temporary parameter protocol.


- 2026-11-30 — Implemented and Verified VSC-R018..019 and VSC-R016 amendment
  after independent actions_conformance_review (pass). Package/check passes20unit
  tests and19/19requirements; native NVIDIA browser verifies menu keyboard/dismissal,
  action protocol/disabled guards and playback below canvas at320px. Standalone
  VSIX inspection and actual isolated VSCode1.148/SwiftShader host pass. Inspected
  screenshot of narrow preview with playback below scene. No engine/API changes.


- 2026-11-30 — Approved VSC-R018..019 and VSC-R016 amendment under ADR-0009
  after independent actions_spec_review and spec-authoring self-review. Existing
  export authorization is unchanged; browser tests cover actual menu invocation,
  disabled actions, both keyboard toggles and playback geometry at narrow width.


- 2026-11-30 — Proposed owner-requested actions menu and playback below scene
  (VSC-R018..019); amended VSC-R016 toolbar inventory. Use a cog disclosure within
  the webview, an owner-approved alternative to native tab actions, preserving
  existing buttons/guards/protocol. Playback stays persistently visible below the
  canvas rather than requiring hover. Plan browser action/keyboard/geometry tests.


- 2026-11-30 — Implemented and Verified VSC-R017. Sync-engine full core check
  passes869tests/16optional skips before packaging; refreshed tarball SHA512 matches
  lockfile and installed continuation API. Extension check/package passes20tests,
  17/17requirements and VSIX inspection. Native NVIDIA browser and isolated
  VSCode1.148/SwiftShader host pass. Actual rollercoaster POV analyzes/compiles to
  39168triangles over32seconds and seek0→8→0 reproduces view exactly. Independent
  conformance review found no implementation/test blockers; all evidence complete.


- 2026-11-30 — Approved VSC-R017 under ADR-0009 after independent
  continuation_spec_review and spec-authoring self-review. Isolated tests cover
  chained extents, camera seek/reseek equality and dangling-marker LANG-E009.


- 2026-11-30 — Proposed VSC-R017 after rollercoaster source exposed the older
  vendored lexer rejecting approved backslash continuations. Plan tagged tests
  first, approved sync-engine refresh, lockfile/cache integrity verification,
  extension/package/browser/host checks and actual POV compile/seek smoke.


- 2026-11-30 — Implemented and Verified VSC-R015..016 after independent
  conformance review (pass). Package/check passes18unit tests and16/16 requirement
  coverage. Native Chrome158 NVIDIA/Pascal verifies compact layout,320px overflow,
  primary control visibility, collapsed ray disclosure/keyboard/state retention
  and all previous rendering/material/export regressions. Isolated VSCode1.148
  under Xvfb/SwiftShader verifies tab switching/focus/error/source-close reset.
  The host test explicitly restores source focus before closing its editor.


- 2026-11-30 — Approved VSC-R015..016 under ADR-0009 after independent
  compact_spec_review and spec-authoring self-review. Native tab state and browser
  disclosure/overflow assertions provide direct evidence for each behavior.


- 2026-11-30 — Proposed owner-requested tab-title tracking and compact preview
  layout (VSC-R015..016). Move existing ray controls into a collapsed native
  disclosure; keep model controls directly accessible. No new tracer algorithms
  or controls are introduced. Plan tagged host/browser regressions before changes.


- 2026-11-30 — Implemented and Verified VSC-R014 after independent conformance
  review. The new runtime regression reproduced the exact surface-v1 error before
  the fix;18unit tests and14/14 traceability now pass. Native NVIDIA browser tests
  cover MATERIAL compilation, params, restart, raster rejection/tracer recovery
  and colored ray PNG. Rebuilt VSIX inspection and actual isolated VSCode1.148
  host pass under Xvfb/SwiftShader. Host harness now waits for positive analysis
  readiness; original symbol/navigation/completion/preview assertions remain.


- 2026-11-30 — Approved VSC-R014 under ADR-0009 after independent
  material_spec_review (approve) and spec-authoring self-review. Descriptor
  provenance, replacement/clearing and material rejection remain explicit;
  runtime witnesses cover removal of previously advertised material support.


- 2026-11-30 — Proposed VSC-R014 to repair missing capability propagation in
  the worker bridge. Existing tests used legacy colors, missing explicit MATERIAL
  compilation. Plan: tagged runtime tests first, pass public descriptors on compile,
  retain through parameter/font updates, GPU MATERIAL/PNG/restart/switch regression.


- 2026-11-30 — Implemented and Verified VSC-R011..013 after independent
  conformance_review (pass). Extension check/package passes17tests and13/13
  requirement coverage, VSIX inspection passes. Native Chrome158 NVIDIA/Pascal
  (fallback=false) verifies pointer deltas, progressive samples/depth, ray PNG,
  device-loss/startup recovery, superseded success/disposal and stale rejection.
  Actual VSCode1.148 host passes under Xvfb/SwiftShader; engine full check passes
  869tests with16optional skips. No engine changes or snapshot refresh needed.


- 2026-11-30 — Approved under ADR-0009 after independent spec_review and
  spec-authoring self-review. Authored-light provenance/precedence clarified;
  all added behavior has observable acceptance criteria and mapped tests.


- 2026-11-30 — Proposed owner-requested orbit parity and WebGPU ray tracing.
  Added VSC-R011..013; reuse the bundled engine without engine API changes.
  Test plan: pure orbit/lighting witnesses, actual GPU sampling/capture/control
  recovery and existing privilege/lifecycle regression suite. Advanced webapp
  photon/cache/reflection controls are outside this change; ordinary engine
  material reflections remain enabled.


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
