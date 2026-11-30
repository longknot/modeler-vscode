# Implementation and verification plan

Approved SPEC-VSC-0001. This repository implements the wrapper; the engine is
unchanged. VSC IDs are local to this repository and checked by npm run traceability.

1. Tagged tests first for manifest/language (001,009), analysis (002), protocol,
   binding/export authorization/security (003,007,008), worker runtime (004..007).
2. Implement bundled host analysis worker and webview model worker with public APIs.
3. Implement host document lifecycle/language services and message validation.
4. Connect GPU webview preview, parameter/animation/font/export controls.
5. Run check, actual native browser and actual VS Code host tests (010).
6. Independent conformance review; package/inspect VSIX and record evidence.
7. Update handover, initialize first verified local commit; no remote/push.


## 2026-11-30 — orbit parity and ray tracing

Approved amendment VSC-R011..013 after independent spec_review.

| Requirement | Task | Verification |
| --- | --- | --- |
| VSC-R011 | Normalize pointer deltas to current CSS size and invert Y | orbit unit witness + browser IPC deltas |
| VSC-R012 | Add bundled tracer, sample/depth UI, progress and lifecycle | actual GPU sampling, injected startup/loss and stale creation recovery |
| VSC-R013 | Move defaults to renderer adapter, preserve authored lights | lighting unit witness + actual ray PNG dimensions/colored pixels |

Run extension and engine full checks, actual host, package inspection, independent
conformance review, and document evidence in HANDOVER.md.


## Material capability bridge repair — VSC-R014

Forward the selected renderer's descriptor with each source compile, expose it
from the worker bridge, and retain only for that ModelerView lifetime. Tests first:
runtime MATERIAL acceptance/params/font/replacement/clearing, actual browser material
compilation/restart/raster rejection/tracer recovery/colored PNG. Run full extension
check/package, browser and isolated VS Code host; record independent reviews.


## Compact preview and tab tracking — VSC-R015..016

Update native title before compile validation on every binding; clear on close.
Remove duplicate content filename, consolidate toolbar, expose playback/metadata,
and use native collapsed details for existing ray controls. Keep the details node
through renderer/source changes. Test native tab switching/focus/error/close and
browser default/keyboard/state/320px overflow; run package, GPU browser, isolated
VS Code host and independent conformance review.


## Bundled continuation syntax — VSC-R017

Reproduce old-lexer rejection with isolated analysis/runtime fixture tests first.
Use sync-engine (full core checks/build before pack) to refresh the pinned tarball,
reinstall from that archive and verify lockfile/installed archive integrity. Run
extension check/package, actual GPU worker regression with continuation/seek, actual
rollercoaster-pov compile/seek, isolated VSIX host, independent conformance review.
Do not edit engine or webapp sources to bypass the syntax.


## Cog actions and playback row — VSC-R018..019

Use native details disclosure at toolbar right for existing STL/PNG/font buttons,
retaining IDs, disabled states and host-token protocol. Close on enabled action,
Escape (focus trigger) and outside click. Move animation row directly below canvas
before status, preserve static hide and all playback handlers. Browser tests first
for menu keyboard/dismiss/action/disabled/narrow bounds and playback geometry/seek.
Run extension package, native GPU browser, isolated host and independent review.


## Compile/restart and presets in cog — VSC-R020

Amend016/018 to remove Compile/Restart and preset selector from primary toolbar.
Move buttons preserving IDs/commands; replace select with disabled-aware Presets
button and nested preset-name buttons. Preserve temporary override merging and
revision protocol; close/keyboard/refresh behavior explicit. Test keyboard nesting,
no-preset/invalid disable, existing compile/restart recovery, override merging and
reset, long-name320px bounds. Run package, GPU browser, isolated host, conformance.


## Parameter overlay and sliders — VSC-R021..022

Add accessible sliders-style toggle leftofcog and default-hidden scrollable right-scene
overlay without canvas resize. Preserve panel during params/presets; close on source.
Pair numeric fields with bounded sliders or deterministic finite fallback windows,
int step1/float any. Input syncs locally; change commits once using existing params
protocol. Preserve keyboard focus through rebuilds when still relevant. Keep bool/enum.
Pure range-boundary tests and actual browser overlay/focus/slider commit/sync/preset/
narrow/no-orbit tests first, then package, GPU browser, isolated host, independentreview.


## Official Codicons — VSC-R023

Pin official package; copy exact CSS/TTF/CC-BY/MIT licenses in build to packaged
media. Add local font-src and escaped CSS URI. Replace custom/Unicode icons,
centralize playing boolean/icon/accessible-label updates. Validated iconStatus
diagnostic exposes actual font readiness to test API without model authority.
Tests first for lock pin/CSP/diagnostics; inspect exact packaged bytes, real browser
font/glyph state and play/pause/seek/completion, isolated VS Code font-load witness.


## Borderless controls/backend overlay — VSC-R024..025

Amend016 to supersede ray disclosure. Reuse scene-panel positioning for new
symbol-color toggle/aside; preserve controls on source/settings rebuild but close
on actual technology changes/document close/parameter opening. Ensure mutual
exclusion, focus and retry when renderer fails. Buttons/selects/cog transparent and
borderless at rest, retain hover/focus/disabled states and themed native options.
Browser tests first: computed styles/focus/options, backend panel keyboard/bounds/
no-disposal/source-options persistence/renderer changes/exclusion/recovery. Run full
extension package, native GPU browser, isolated host and independent conformance.


## Compact renderer/reset labels — VSC-R016/023 amendment

Remove visible Renderer wrapper label, retain select aria-label/title. Replace
Reset view text with official bundled discard icon and accessible name/title.
Browser tests first for real glyph/style/name/no-visible-text and reset command,
then package, native GPU browser, isolated host, independent conformance review.
