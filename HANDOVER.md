# Handover — 2026-11-30

## Objective and completed work

Owner requested moving at least STL/PNG/Open Font into a native tab menu or a cog
menu, and moving playback below the scene or into a hover overlay. Implemented the
allowed cog-menu and always-visible-below-scene options in modeler-vscode.

- Toolbar keeps backend, Compile, Reset view, Restart; cog Preview actions at right
  contains the existing STL/PNG/Open Font buttons without duplicates.
- Native details disclosure starts closed. Enter/Space activate it; normal Tab
  navigation reaches buttons. Escape closes and focuses trigger; outside click
  closes without moving focus; invoking an enabled action closes/focuses trigger.
- Export disabled states, action IDs, IPC, revision/token/trust guards and native
  dialogs remain intact. No privilege-boundary or engine/API changes.
- Positive-duration playback row now directly below canvas and before status/errors;
  persistent without hover, hidden for static models. Existing playback/seek/pause
  logic unchanged. Parameters/presets stay above scene; ray settings still collapsed
  by default and retain open state through source/backend changes.
- Approved VSC-R018..019 and amended VSC-R016 toolbar inventory before implementation,
  independent actions_spec_review approved and actions_conformance_review passed.

## Evidence

- Browser regression first reproduced missing menu before implementation.
  /tmp/modeler-vscode-actions-red.log.
- npm run package:20/20unit tests, strict typecheck/lint,19/19requirements without
  orphan tags, build and standalone VSIX inspection20entries pass.
  /tmp/modeler-vscode-actions-package.log.
- Native Chrome158.0.8127.88 NVIDIA/Pascal fallback=false browser suite passes menu
  Enter/Space/Tab/Escape, outside/action close, font request and actual STL/PNG exports,
  failed-compile disabled export buttons,320px menu bounds/no overflow, playback
  below canvas/above status, static hide and existing seek/play/worker/material/
  continuation/race/recovery tests. No page errors or network writes.
  /tmp/modeler-vscode-actions-browser.log.
- Inspected /tmp/modeler-vscode-actions-playback.png:320px preview with cog at right
  and Play/slider/clock directly below the scene without overlap.
- Isolated VSCode1.148 host with built VSIX passes activation, language services,
  preview, native tab tracking/focus/close, without sibling sources/node_modules.
  /tmp/modeler-vscode-actions-packaged.log. Xvfb/Electron SwiftShader host evidence
  is distinct from native NVIDIA browser evidence.
- Engine source/tarball/lockfile unchanged in this task. Last full core check remains
  869tests passed/16optional skips, all spec/trace/build checks, recorded in
  /tmp/modeler-vscode-continuation-sync.log.

## Next action and decisions

Install rebuilt modeler-vscode-0.1.0.vsix and reload VS Code. Use the cog for exports
and Open Font; playback appears below scene. No unresolved task questions.

Prior features remain: explicit continuation-capable bundled engine (SPEC0350),
actual rollercoaster POV verified39168triangles/32seconds/seek0→8→0; native current-file
preview title, no duplicate filename; material capability bridge and ray defaults;
webapp-parity orbit and existing export-generation/revision guards. Advanced ray
photon/cache controls remain webapp-only; module resolution deferred. Fonts require
reselection after worker restart.

## Repo state and cautions

Separate modeler-vscode repository on main. Significant verified changes committed
locally; no push/publication. No unrelated sibling work staged or edited. Generated
VSIX/dist/media JS/test editor ignored. The engine archive and lock remain in sync.
SPEC-VSC-0001 is Verified.

Sandbox requires escalation for localhost/browser/host integration. Unset
ELECTRON_RUN_AS_NODE when launching downloaded VSCode under Xvfb. Run host tests
sequentially because they share profile; explicitly restore source group focus
before closing its editor. Do not treat native browser evidence as NVIDIA in VS Code.

VSIX SHA256: 745cc7d400d947ea861a8809d6007b4cb759efc592e221a3789b341dc5d9b31d
