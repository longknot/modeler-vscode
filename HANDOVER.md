# Handover — 2026-11-30

## Objective and completed work

Owner requested preview tab filename tracking, less duplicated UI, and ray-tracing
controls in a collapsed panel with primary controls remaining visible.

- Native preview tab now updates to Modeler · <basename> before compile validation
  whenever a document binds, including switches and failed/oversized compiles.
  Closing the bound document resets it to Modeler Preview. Focus retains the title.
- Removed duplicate filename from webview and consolidated actions/backend selector
  in a compact wrapping toolbar. Reduced padding/gaps. Playback and parameter/preset
  controls appear directly above the scene when applicable, without disclosures.
- Existing ray sample/depth controls and progress live in native keyboard-operable
  Ray tracing settings details, initially collapsed and hidden for raster. The node
  persists through source/backend changes, preserving open state and selected values.
  Disclosure toggles do not recreate or dispose the renderer.
- Added VSC-R015..016 with independent compact_spec_review approval under ADR-0009.
  Independent compact_conformance_review found no implementation blockers.

## Verification evidence

- Browser regression first reproduced duplicate filename in prior implementation.
- npm run package passes18/18unit tests, strict typecheck/lint,16/16 requirement
  traceability, build and VSIX inspection20entries. /tmp/modeler-vscode-compact-package.log.
- Native Chrome158.0.8127.88 NVIDIA/Pascal fallback=false browser verifies no duplicate
  filename, visible primary controls,320CSS-pixel overflow checks, initial ray collapse,
  keyboard activation, state/value retention and no renderer disposal on disclosure
  toggles, plus existing GPU/material/PNG/font/worker/error/race regression suite.
  /tmp/modeler-vscode-compact-browser.log. Inspected full preview screenshot
  /tmp/modeler-vscode-compact-collapsed.png.
- Actual isolated VSCode1.148 host verifies native tab labels through saved/untitled
  switches, focus, compile errors and document close, plus existing activation/
  diagnostics/symbol/navigation/preview checks. /tmp/modeler-vscode-compact-packaged.log.
  Host uses Xvfb/Electron SwiftShader, distinct from native NVIDIA browser evidence.
- Engine source/tarball/lockfile unchanged. Last engine full check remains869tests
  passed/16optional skips, all spec/trace/build checks; no engine work in this change.
  /tmp/modeler-vscode-engine-check-1130.log. Sibling modifications retained.

## Decisions and next task

Install rebuilt modeler-vscode-0.1.0.vsix and reload VS Code. Ray tracing settings
contains the existing ray controls; this change adds no algorithms or tuning modes.
Primary controls remain directly available. Disclosure state lasts for this webview
session; it is not persisted across preview recreation. No new open questions.

Prior material capability fix remains: actual backend descriptor travels with each
source compile and is exposed by worker bridge; params/font recompiles retain it,
source recompiles clear/replace it. Keep explicit MATERIAL regression and unsupported
raster rejection. Earlier orbit normalization/vertical parity and all export-generation
and revision guards remain intact. Advanced photon/cache controls are webapp-only;
module resolution remains deferred. Fonts need reselection after worker restart.

## State and cautions

Separate local repository on main. Significant verified changes committed locally;
no push/publication. Generated VSIX, dist/media bundles and test editor are ignored.
Do not confuse native NVIDIA browser evidence with Electron software GPU host tests.

Sandbox requires escalation for localhost/browser/host integration. Unset
ELECTRON_RUN_AS_NODE when launching downloaded test editor under Xvfb. Run host tests
sequentially because they share a profile. Native tab state propagates asynchronously:
host assertions wait for both binding and displayed title, including the close reset.
A focus-dependent close check initially closed the preview instead of its source.
The test now explicitly restores source-group focus and verifies the active text
tab before closing, then requires the preview remain open with cleared binding and
reset native title. All original assertions remain. Existing positive language-analysis readiness wait remains in place.

VSIX SHA-256: 60b6fe943b80ee67fe2f370f0b340d56ed086d686667286eb680dc2a7ec3519d

SPEC-VSC-0001 is Verified; all required checks completed.
