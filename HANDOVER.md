# Handover — 2026-12-30

## Extension 0.2.0 with modeler.js 0.5.0

VSC-R001/002/009/014 cover the engine refresh, editor vocabulary, material
and expression navigation and raster material preview. WebGL2 remains the
default. Both raster factories request materialPreview. Renderer capability
checks, including rejection by an unsupported backend, remain in place.
The extension loads standalone MDG documents with its bundled engine.
Scene manifests and external resources remain outside this release.

- The engine check in sync-engine passed with 1,477 tests and 21 skips.
  The local archive matched npm byte for byte. All 368 installed files,
  the lockfile and VSIX build metadata agreed with the pin in vendor/ENGINE.md.
- Node 22.22.0 passed npm run package, including all 30 tests, 26/26
  requirements and 24 VSIX entries. A separate clean npm ci and package
  without sibling repositories produced identical entry contents.
- VS Code 1.148.0 loaded the isolated package under Xvfb with SwiftShader.
  Verified same-name material and rule navigation, expression outline,
  completions, diagnostics and a real webview preview.
- Native Chrome 159 on NVIDIA Pascal (fallback=false) passed the full browser
  suite. The WebGL2, WebGPU and ray-traced PNGs each show the gold sphere.
  The unsupported-renderer test uses a WebGL2 factory without materialPreview.
- Chromium 148 with SwiftShader timed out on ray-traced PNG capture at
  the test harness's one-second worker deadline, including an isolated run.
  Waiting for preview convergence did not solve this. The test keeps that
  deadline. A separate temporary SwiftShader timing run passed using the
  extension's 10-second default for ray tracing. The two 128 px ray captures
  took 0.74 and 3.36 seconds. The intentional hang still triggered the
  one-second deadline and recovered. No product timeout change.
- The unmodified rollercoaster POV sample from playground e547eaf^, Kustvind
  and Hidden Tide Pool passed analysis, compile, seek to one third duration
  and return to the initial view. Also checked the README and modern fixture.
- Independent specification and conformance reviews passed. No tag, release
  or publication. Include the new archive and test/fixtures/modern.mdg with
  the lockfile when committing. Release tag for this VSIX is v0.2.0.

## Previous work — 2026-12-20

## GitHub Releases

VSC-R026 adds a downloadable VSIX to successful Extension runs. Pushing
`v0.1.0` for extension 0.1.0 enables the separate release job. It downloads
the inspected package, verifies the tag exists and requests generated notes.
Only that job has contents write access. See README.md for the release steps.

An isolated index export passed npm ci, packaging with 28 tests, 26/26
requirements, 24 VSIX entries and the VS Code 1.148.0 host under Xvfb with
SwiftShader. The workflow shell step ran with a simulated GitHub CLI in a
directory containing only the tested VSIX. The command selected the correct
asset and tag, stopped on a missing file and propagated a CLI failure.
No tag was created or pushed. Hosted artifact transfer and publication
remain untested.

## Clean checkout CI fix

Job 156256390545 failed during `npm ci` because `*.tgz` excluded the pinned
engine from commit 2374acb. Git now tracks `vendor/longknot-modeler-0.2.3.tgz`
under an exception scoped to Modeler archives in `vendor/`. Its SHA-512 matches
the lockfile. Checkout and setup-node use v7 for their Node 24 runtime.
The extension build still targets Node 22.

Verified from an isolated Git index export with an empty npm cache and Node
22.22.0. `npm ci`, `npm run package` (26 tests, 25/25 requirements, 24 VSIX
entries), and `xvfb-run -a npm run test:host` passed. The host used the
cached VS Code 1.148.0 executable and SwiftShader. The hosted Actions run
remains to be verified after push.

## Published engine 0.2.3

The local VSIX remains version 0.1.0 and bundles `@longknot/modeler@0.2.3`.
The engine includes the attached-camera correction previously supplied by
a local 0.2.2 build. A fresh registry download matched the archive produced
by `npm run sync-engine` byte for byte. The lockfile changed only for the
engine. All 259 installed files matched the tarball. The VSC-R009 test now
checks the published SHA-256 alongside the lockfile integrity and version.

## Verification

- Engine check passed with 1,147 tests passing and 18 skipped.
- `npm run package` passed typecheck, lint, all 26 tests, 25/25 requirement
  coverage, build and inspection of all 24 VSIX entries.
- `npm run test:browser` passed on native Chrome 159 with NVIDIA Pascal.
- `npm run test:packaged` passed with VS Code 1.148.0, Xvfb and SwiftShader
  using the isolated VSIX. Unset ELECTRON_RUN_AS_NODE when launching this host.
- The unmodified rollercoaster POV sample from playground e547eaf^, Kustvind
  and Hidden Tide Pool passed analysis, compile, seek to one third duration
  and return to frame zero with a single mesh upload each. The rollercoaster
  camera moved and returned to its original pose. Independent review passed.
- Session logs are in `/tmp/modeler-vscode-023-*.log`.
- Engine SHA-256 `1746213458b4a1b59965b4904b17f581e00c601834ddf568c97f078bd412875c`
- VSIX SHA-256 `3a764653160dc0497d6149e1570e1e2ba6cc3709e43e257780e90a73379e97d4`

No extension installation, commit, push or publication. Existing editor and
preview changes remain in the working tree. This refresh adds no scene
resource loader. When replacing an existing 0.1.0 installation, use
`--force` and reload VS Code.

# Previous handover — 2026-12-19

## Extension engine refresh

The extension remains 0.1.0 and bundles a local build of
`@longknot/modeler@0.2.2`. Both workers and the renderers use the scoped
package. Editor help covers splines, connections and pose components.
The worker sends changed geometry parts on mixed raster seeks, preserving
rigid buffer identities. Ray tracing reports ANIM-E006 for mixed geometry.
The pre-existing debug-restart Reset view edit is preserved.

The first archive matched npm exactly and failed the existing VSC-R017
continuation camera seek test. The library now replays single-frame,
untargeted camera attachments under ANIM-R011. The local archive differs
from the registry version. Use a new version for a future npm release.

## Verification

- `npm run sync-engine` ran the complete library check with 1,142 tests
  passing and 18 skipped. Installed files matched the extracted snapshot.
  The lockfile and VSIX metadata match the archive. Independent spec and
  conformance reviews passed.
- `npm run package` passed typecheck, lint, 26 tests, 25/25 requirements,
  build and inspection of all 24 VSIX entries.
- `npm run test:browser` passed on Chrome 159 with a native NVIDIA Pascal
  adapter, including mixed playback, WebGL2/WebGPU switching, progressive
  tracing, exports and recovery.
- `npm run test:packaged` passed on VS Code 1.148.0 with Xvfb and SwiftShader
  using the isolated VSIX. Unset ELECTRON_RUN_AS_NODE when launching this host.
- The runtime smoke test used the historical rollercoaster-pov.mdg from
  playground e547eaf^, Kustvind and Hidden Tide Pool. Each passed analysis,
  compile, seek to one third duration and return to frame zero with one mesh
  upload. The smoke backend reported 4,096 bone slots. Session evidence is
  in `/tmp/modeler-vscode-022-{sync,package,browser,host,samples}.log`.

Install the local VSIX with `--force` when replacing the same extension version
and reload VS Code. No user installation, push or publication performed.

- Engine SHA-256 `9d6df802fba481aa82e5b26129a39191c813a6af8335050dfb93fb795a180679`
- VSIX SHA-256 `cb6d16e971c9bd6b417f3fb3ee1b1b5e7d1d706a777efa025f086960ebab133a`

# Previous handover — 2026-12-01

## Objective and result

Added default-off **Suppress Fresnel** checkbox in ray tracing settings overlay,
using new public engine suppressFresnel option (SPEC0370 RND-R104/VSC-R012).
Glass non-TIR reflection becomes zero; total internal reflection retained. Opaque
materials retain authored F0 without grazing-angle boost. Smooth/GGX/direct/target/
photon weights share the setting; Snell/eta²/branch PDFs stay consistent.
Checkbox recreates/recompiles backend for preview and PNG; selected renderer,
source, quality options and open backend overlay retained. Checkbox label uses
existing panel styling with flex row. No privilege/protocol changes.

## Evidence

- /tmp/fresnel-sync.log: approved sync-engine ran full core check before packing:
  875pass/19optional skips,224passing files, specs44/378IDs/trace/build pass.
- /tmp/fresnel-gpu-final.log: clean exit0 native Chrome158/NVIDIA/Pascal fallbackfalse
  glass/opaque/GGX/partial/TIR/IOR1 probes, deterministic default/false/true captures,
  changed glass image and actual photon bake pipeline flag forwarding pass.
  Initial successful assertions had Windows temporary-profile cleanup failure;
  exact owned profile guarded retry removed it and full clean rerun passed.
- Independent core spec and conformance reviews pass without findings. Core spec
  Verified; details/files in ../modeler-v2/IMPLEMENTATION_STATUS.md.
- Webapp build and actual checkbox/source/settings/image test pass1case/no skips;
  /tmp/fresnel-suppressed-web.png visually inspected, expected low-sample noise.
- /tmp/fresnel-install.log: snapshot installed offline with writable /tmp npm cache.
  Refreshed tar/lock SHA512 and installed suppressFresnel option verified.
- /tmp/fresnel-extension-package.log:24unit tests,25/25requirements, all checks/build,
  standalone VSIX24entry inspection pass.
- /tmp/fresnel-extension-browser.log: native NVIDIA actual checkbox false/true/false,
  backend recreation, retained quality/renderer/open overlay, parameter recompilation
  persistence and PNG export while suppression=true pass, plus previous GPU preview/
  material/glass/fonts/export/race/recovery/UI regressions; no writes.
- /tmp/fresnel-extension-host.log: actual isolated VSCode1.148/Xvfb/SwiftShader host
  activation/language/preview/package tests pass without sibling source/node_modules.
  Distinct software GPU host evidence, not native NVIDIA proof.

## Next action, state and cautions

Install/reload rebuilt modeler-vscode-0.1.0.vsix. Select ray tracing, click symbol-color
for backend settings, enable Suppress Fresnel. The checkbox also exists in webapp.
Default off retains normal Fresnel; authored mirror strength and TIR stay enabled.
Setting is an artistic override and applies to PNG export. Existing photon/BVH-map
incompatibility with glass, rough/nested glass, absorption and opaque shadows remain.

Extension source/tests/bundle/lock/spec/docs/handover committed locally; no push or
publication. Core pre-existing dirty/untracked tree retained without mixed staging.
No legacy/control-plane edits. Tests need localhost/socket access; unset
ELECTRON_RUN_AS_NODE for downloaded VSCode host and serialize host checks. Native
browser requires NVIDIA; owned temporary profiles must be cleaned without weakening
harness safeguards.

VSIX SHA256: 26d8b1ecab5707e413295c6e6f6ee1c5d680bd26f480a4fdce6de6826b5121da
