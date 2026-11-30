# Handover — 2026-11-30

## Objective and completed work

Owner reported LANG-E014 Unexpected character backslash compiling rollercoaster-pov.
Root cause: extension vendored engine snapshot was from2026-11-29, predating Verified
SPEC-0350 explicit rule continuations. The sample syntax was correct.

- Refreshed engine only through scripts/sync-engine.mjs, which ran the full engine
  checks/build before packing. No engine or webapp sample source changes.
- Reinstalled refreshed local tarball offline with a fresh /tmp npm cache after
  discarding only old generated node_modules/modeler-v2 and its old lock entry.
  npm regenerated the entry: lockfile diff is only the archive's SHA512 integrity.
  Verified SHA512 against actual tarball and installed AST continuation field.
- Added approved VSC-R017, isolated continuation fixture and regression tests for
  analysis, LANG-E009 dangling-marker diagnostics, chained command/marked repeat
  target geometry extents, camera seek/reseek determinism and actual browser worker.
- README/changelog/plan/spec/traceability updated. Engine source and sample stay
  authoritative; backslashes must not be stripped or interpreted as text processing.

## Evidence

- Independent continuation_spec_review approved amendment under ADR-0009. Independent
  continuation_conformance_review found no code/spec/test blockers; final
  verification evidence is complete. Tests first reproduced exact old-lexer LANG-E014 in analysis and worker.
  /tmp/modeler-vscode-continuation-red.log.
- Full engine check:869tests pass/16optional skips,222passing files, specs/trace/build
  pass. /tmp/modeler-vscode-continuation-sync.log. Script completed and refreshed
  vendor/modeler-v2-0.1.0.tgz; vendor/ENGINE.md records snapshot SHA256.
- Extension npm run package:20/20unit tests, strict typecheck/lint,17/17requirements
  without orphan tags, build and standalone VSIX inspection20entries pass.
  /tmp/modeler-vscode-continuation-package.log.
- Actual webapp/public/samples/rollercoaster-pov.mdg analyzed and compiled by the
  extension Runtime against installed refreshed package:39168triangles,duration32s,
  finite geometry, seek0→8→0 changes then exactly reproduces view matrix, no errors.
  /tmp/modeler-vscode-coaster-smoke.log; verification script in /tmp, no sample edits.
- Native Chrome158.0.8127.88 NVIDIA/Pascal fallback=false browser passes bundled
  continuation compile/timeline seek plus all existing rendering/material/PNG/font/
  compact layout/error/race/recovery regressions; no page errors or network writes.
  /tmp/modeler-vscode-continuation-browser.log.
- Actual isolated VSCode1.148 host passes activation/language services/preview/tab
  tracking with no sibling engine or node_modules runtime dependency, Xvfb/SwiftShader.
  /tmp/modeler-vscode-continuation-packaged.log. This is software GPU host evidence;
  NVIDIA evidence is from the native browser, not VS Code.

## Next task and decisions

Install rebuilt modeler-vscode-0.1.0.vsix and reload VS Code; rollercoaster POV should
compile and Play/scrub. Extension builds remain standalone and never read sibling
sources at runtime. Packaged version remains0.1.0, snapshot identified by hashes.
No open syntax question; keep regression fixture so a future snapshot cannot silently
lose continuation support. Reuse public engine semantics instead of stripping syntax.

Prior features remain: current-file native tab titles without duplicate content filename,
compact toolbar/direct playback+metadata, default-collapsed ray settings, ray material
capability propagation, authored-light preservation and studio conversion, webapp-parity
mouse orbit and worker/backend/revision/export generation guards. Advanced photon/cache
controls remain webapp-only; module resolution deferred; fonts reselect after restart.

## Repo state and cautions

Separate modeler-vscode repository on main. Significant verified changes committed
locally after all verification; no push/publication. No unrelated sibling work staged.
Generated dist/media JS/VSIX/test editor are ignored. Archive and lockfile committed
together; ordinary npm builds do not resync engine. For same-version local archives,
verify installed contents as well as root lock integrity to avoid stale npm caches.

Integration checks use escalation for sandbox localhost/process/tsx IPC restrictions.
Unset ELECTRON_RUN_AS_NODE when launching downloaded VSCode1.148 under Xvfb. Host uses
SwiftShader; native browser must report NVIDIA/Pascal fallback=false separately. Run
host checks sequentially as they share profile. Host test explicitly restores source
group focus before closing its document and waits for actual native title state.

Engine archive SHA256: 2ec8afb16f21e85b6c41d84d5a3452463c7a430368c5669c83e3b3c4f7931a73
VSIX SHA256: 7ca45230c5f0ebae773e89f3c6f5eb88c12ed946043c774ff33b6b487465f138

SPEC-VSC-0001 is Verified. All required checks completed.
