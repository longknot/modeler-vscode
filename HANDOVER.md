# Handover — 2026-11-30

## Objective and completed work

Owner reported "Backend does not support surface-v1 materials" with ray tracing.
The worker bridge omitted getCapabilities, so the engine rejected MATERIAL scenes
before GPU upload. Fixed by including the actual renderer descriptor on each source
compile and exposing that snapshot from the worker bridge. Parameter/font recompiles
retain it; source recompiles replace it or clear it if absent. Worker restarts get
the current descriptor. No hardcoded material support or engine changes.

Added VSC-R014 with independent spec review/ADR-0009 approval. New runtime regression
reproduced the exact error before implementation, then passed acceptance, parameter/
font retention, and removal/replacement of capability support. Browser now compiles
an explicit MATERIAL scene, updates parameters, restarts worker, verifies raster
rejection/tracer recovery and exports a colored ray-traced PNG.

Prior work remains: webapp-parity mouse orbit; WebGPU progressive tracer with sample/
depth controls, progress and current-camera scene PNG; lighting adapter preserving
authored powers; backend generation/disposal/error recovery. Advanced photon/cache
controls remain webapp-only; module filesystem resolution remains deferred.

## Evidence

- Independent material_spec_review approved VSC-R014. Independent
  material_conformance_review passed implementation and test synchronization review.
- npm run package:18/18unit tests, strict typecheck/lint,14/14 requirements without
  orphan tags, build and VSIX inspection. /tmp/modeler-vscode-material-package.log.
- Actual native Chrome158.0.8127.88 NVIDIA/Pascal fallback=false browser suite passes
  VSC-R014 and all existing preview/export/control/font/race/recovery scenarios.
  /tmp/modeler-vscode-material-browser.log. Colored material-scene128x128 PNG:
  /tmp/modeler-vscode-ray-material.png.
- Actual isolated VSCode1.148.0 host activation/language services/preview passes
  with the rebuilt VSIX and no sibling sources/node_modules, under Xvfb/SwiftShader.
  /tmp/modeler-vscode-material-packaged.log. This is software GPU host evidence,
  distinct from native NVIDIA browser evidence.
- Sibling engine unchanged; last full check for this session passed869tests with
  16optional skips, all spec/trace/build checks. /tmp/modeler-vscode-engine-check-1130.log.
  Existing sibling modifications retained, no engine resync or lockfile change.

## Decisions and next task

Install rebuilt modeler-vscode-0.1.0.vsix and reload VS Code. Ray tracing requires
WebGPU in the installed Electron runtime. No unresolved material capability question.
Do not replace public descriptors with unconditional surface-v1 advertising: unsupported
backends must retain rejection. Keep legacy-color and explicit MATERIAL witnesses.

## Repo state and cautions

Separate local repository on main. Significant verified fix committed locally; no push or publication. Engine tarball/lockfile
unchanged. Generated VSIX, dist/media bundles and test editor are ignored.

Two isolated-host attempts failed at pre-preview HELPER symbol assertion because
old test readiness checked only empty diagnostics (true before analysis). Corrected
harness to await positive expected-symbol evidence plus no diagnostics; all original
assertions and bounded deadline retained. No language-service production edits.

Integration checks use escalation for sandbox localhost/process limits. Unset
ELECTRON_RUN_AS_NODE when launching the downloaded VSCode1.148.0 under Xvfb.
Host tests use SwiftShader and do not prove native NVIDIA in VS Code. Run host tests
sequentially because they share the test profile. Fonts need reselection on restart.

SPEC-VSC-0001 is Verified.
VSIX SHA-256: 4a391c9667770a6dce0c1631760b15d2c666ddbe035fc98b4b0a9bc531617e3b
