# Handover — 2026-11-30

## Objective and completed work

Owner requested Compile and Restart in the cog menu, and Presets as a submenu,
possibly disabled if none. Completed in modeler-vscode with approved VSC-R020 and
VSC-R016/018 amendments before behavior changes.

- Primary toolbar now Renderer, Reset view, cog only. Compile and Restart moved
  inside existing Preview actions menu; their IDs/protocol/recovery behavior retained.
- Replaced standalone preset select with Presets button and indented nested list of
  current model names inside cog. Disabled when no presets or current preview invalid.
  Parameter fields remain above scene; playback remains below it.
- Preset selection merges with current temporary overrides through existing params/
  revision protocol, closes both levels and focuses cog, without editing source.
  Source compile/document switches reset overrides and refresh available names.
- Enter/Space toggle submenu, Tab reaches entries, Escape closes submenu/focuses its
  button then a second Escape closes cog. Outside/main/action close and metadata
  rebuild collapse submenu; disabled-state transitions disable entries and close it.
- Names assigned as textContent. Indented scrollable list with wrapping labels fits
  narrow panes; no duplicate preset selector or Compile/Restart outside cog.
- Independent presets_spec_review approved and presets_conformance_review passed.
  No engine/API/protocol/privilege-boundary changes. Export guards remain intact.

## Evidence

- Browser test first reproduced Compile outside cog before implementation:
  /tmp/modeler-vscode-presets-red.log.
- npm run package:20/20unit tests, strict typecheck/lint,20/20requirements without
  orphan tags, build and standalone VSIX inspection20entries pass.
  /tmp/modeler-vscode-presets-package.log.
- Native Chrome158.0.8127.88 NVIDIA/Pascal fallback=false browser passes keyboard
  navigation through moved Compile/Restart, actual compile/restart recovery, Presets
  Enter/Space/Tab/Escape, outside/selection closure, enabled/no-preset/invalid disable,
  preset application preserving a different parameter override, source unchanged,
  source-compile default reset and stale-name removal, long-name320px bounds, plus
  existing rendering/material/continuation/export/font/playback/race/recovery suite.
  No page errors or network writes. /tmp/modeler-vscode-presets-browser.log.
- Inspected /tmp/modeler-vscode-presets-submenu.png showing narrow expanded submenu,
  wrapped long name, compact toolbar and playback below scene.
- Actual isolated VSCode1.148/Xvfb/SwiftShader host passes activation/language services/
  preview/native tab tracking/close without sibling sources or runtime node_modules.
  /tmp/modeler-vscode-presets-packaged.log. This is software GPU host evidence;
  NVIDIA evidence is from the native browser, not VS Code.
- Engine source/tarball/lockfile unchanged. Last core full check remains869tests
  passed/16optional skips, all spec/trace/build checks, recorded in
  /tmp/modeler-vscode-continuation-sync.log.

## Next action, decisions and open questions

Install rebuilt modeler-vscode-0.1.0.vsix and reload VS Code. Use cog for Compile,
Restart, exports, Open Font and Presets. Nested list uses click/keyboard expansion
inside menu to fit narrow panes. No open task questions. Restart still clears fonts.

Prior features retained: explicit-continuation-capable engine and actual rollercoaster
POV compile/seek evidence39168triangles/32seconds; source-bound native tab title,
no duplicate filename; material capability forwarding, ray tracing and lighting;
webapp-parity orbit and all source/revision/worker/backend/export-generation guards.
Advanced photon/cache controls remain webapp-only; module resolution deferred.

## Repo state and cautions

Separate modeler-vscode repository on main. Significant verified change committed
locally; no push/publication. No unrelated sibling work staged or edited. Generated
VSIX/dist/media JS/test editor ignored. Engine tarball/lock remain in sync.
SPEC-VSC-0001 is Verified.

Sandbox requires escalation for localhost/browser/host integration. Unset
ELECTRON_RUN_AS_NODE when launching downloaded VSCode under Xvfb. Host tests run
sequentially as they share profile; explicitly restore source group focus before
closing its editor. Do not equate native browser adapter with installed VS Code GPU.

VSIX SHA256: 21c77674d78278daf9c7c0b05654df665301c49d52768300e045c4eec7cb8320
