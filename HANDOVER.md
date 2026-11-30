# Handover — 2026-11-30

## Objective and completed work

Owner requested correcting inverted/sensitive mouse rotation and adding ray tracing
in modeler-vscode. Both are implemented; SPEC-VSC-0001 is Verified. All code changes
are confined to this wrapper. Legacy modeler, sibling webapp and engine were read-only.

- Orbit now passes dx/clientWidth and -dy/clientHeight, matching webapp controls,
  using current CSS dimensions independent of DPR. Only primary left drags apply;
  release, cancellation and lost capture end dragging.
- Renderer offers WebGPU · ray tracing via the existing pinned engine API, shadows
  and progressive sampling, samples16/64/256 (default64), surface interactions1/3/6
  (default3), progress and scene-only PNG using the selected samples/current camera.
- Worker forwards original lights. Renderer adapter preserves authored light powers,
  converts legacy default studio lights to inverse-square powers around bounds center,
  and uses the webapp studio powers for material scenes without authored lights.
- Backend switching disposes superseded creations and ignores stale startup errors.
  Startup/device-loss errors disable exports with explicit recovery. Progress stops
  on disposal/pagehide. Existing worker/backend/revision capture guards remain.
- README, changelog, plan, spec and traceability updated. No engine resync required.

## Evidence

- Independent spec_review approved the amendment after clarifying authored-light
  precedence/provenance; independent conformance_review passed without blockers.
- npm run package passes strict typecheck, lint,17/17unit tests,13/13 requirement
  coverage without orphan tags, build and VSIX inspection20entries. Log:
  /tmp/modeler-vscode-package-1130.log. Artifact modeler-vscode-0.1.0.vsix.
- Native Chrome158.0.8127.88 NVIDIA/Pascal fallback=false GPU browser suite passes
  including actual pointer IPC deltas, ray sample/depth controls, progressive
  completion,128x128 PNG with colored model pixels, device loss, startup failure,
  superseded backend disposal and late startup rejection, plus existing export/
  fonts/parameters/worker timeout/recovery cases. No page errors or network writes.
  /tmp/modeler-vscode-browser-1130.log; /tmp/modeler-vscode-ray.png inspected.
- Actual VSCode1.148.0 activation/language services/preview passes under Xvfb with
  Electron SwiftShader. /tmp/modeler-vscode-host-1130.log. This is software GPU host
  evidence; NVIDIA evidence is from the native browser, not VS Code.
- Isolated VSIX actual host test passes with no sibling sources/node_modules.
  /tmp/modeler-vscode-packaged-1130.log.
- Sibling engine npm run check passes869tests/16optional skips, all spec/trace/build
  checks. /tmp/modeler-vscode-engine-check-1130.log. No engine edits were made.

## Decisions, next task, open questions

Install the rebuilt local VSIX and select Renderer → WebGPU · ray tracing. The
installed VS Code/Electron runtime must expose WebGPU; the extension does not force
an adapter. Advanced photon mapping/reflection/cache tuning remains webapp-only.
Higher sample counts and large PNG captures can take longer; worker deadline remains
configurable through modeler.compileTimeoutMs. No open blocker for this change.

## Repository state and cautions

Separate local repository on main; this significant verified change is committed locally.
No push or publication. Bundled engine tarball and lockfile unchanged. Existing
sibling engine work was retained. dist/media JS/VSIX/test editor are ignored.

Test harness notes: sandbox prevents localhost/tsx IPC, so integration/engine checks
ran with escalation. Electron host requires ELECTRON_RUN_AS_NODE unset in this
session. Downloaded test editor1.148 into .vscode-test. Run host tests sequentially
because they share the test profile. Fonts still require reselection after restart;
module resolution remains deferred. Never weaken existing export-race regressions.

VSIX SHA-256: 352be32b119f086375efb91fced4fe90fda3fb4ad5115f66ff9f83c703dd0f77
