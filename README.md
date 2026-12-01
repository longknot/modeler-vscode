# Modeler v2 for VS Code

Edit `.mdg` procedural models beside a live 3D preview. This is a separate wrapper
for modeler-v2, inspired by the structure of the Mantra VS Code extension.

## Install and use

Install `modeler-vscode-0.1.0.vsix` with **Extensions: Install from VSIX…** or:

```sh
code --install-extension modeler-vscode-0.1.0.vsix
```

1. Open a `.mdg` file, or run **Modeler: New Model**.
2. Run **Modeler: Open Preview to the Side** (the editor-title preview icon).
3. Edit normally. The preview updates after a short delay. **Ctrl+Enter**
   (**Cmd+Enter** on macOS) explicitly compiles the current source.
4. Drag to orbit, scroll to zoom, or use **Reset view**.
5. Open the **⚙ Preview actions** menu for **Export STL**, **Export PNG**, or **Open font**.

The installed extension includes its engine. It needs no source checkout, npm,
external CLI, browser executable or local HTTP server. It supports desktop VS
Code and Remote/WSL extension hosts. Preview, fonts and export require workspace
trust; language editing remains available in restricted mode.

## Editing

- Syntax colors, comments, bracket pairs and snippets (`model`, `rule`, `profile`,
  `compound`, `glyphs`, `param`, `material`).
- Current-buffer parse/lower diagnostics with modeler error codes in Problems.
- Local declaration outline and Go to Definition, keyword/declaration completion
  and keyword hover. No separate language-server installation.
- Explicit backslash continuations chain named pieces and repeats using the
  preceding piece’s exit frame, including camera tracks (rollercoaster scenes).
- Existing `linerule`, `LINETO(PROFILE)`, `VERTEX`, `CLOSE` and `CAP` syntax works.

## Preview

The native VS Code editor remains the source of truth. The webview contains only
rendering and model controls. It uses WebGL2 by default, with an explicit WebGPU
raster option and **WebGPU · ray tracing** where the VS Code webview supports
WebGPU. There is no silent fallback.
The GPU adapter belongs to the VS Code/Electron environment; this extension does
not launch Chrome or force an NVIDIA adapter.

The preview tab tracks the bound filename. The compact toolbar keeps the renderer
dropdown and a `discard` Reset view icon visible (both retain labels/tooltips for accessibility). **⚙ Preview actions** contains Compile, Restart, STL/PNG
exports, Open Font, and a **Presets** submenu. Presets is disabled when the model
has no presets or the current preview is not compiled successfully. Playback appears directly below the scene for animated models;
**Parameters** (Codicon `settings` icon left of the `gear` cog) opens a stacked overlay at the right
of the scene. It starts hidden; use its close button or Escape to dismiss it.
The buttons use locally bundled official Codicons, including `play`/`debug-pause`
for playback, with accessible Play/Pause labels. No remote font download is needed.
Numeric parameters have sliders plus precise number fields; slider changes apply
on release. Boolean and enum parameters retain checkboxes/dropdowns. The panel
stays open while changing parameters or presets and closes on source compile. The actions menu supports keyboard
activation and Escape, and closes after an action or an outside click. Escape
closes an expanded Presets submenu first, then the cog menu. **Backend settings** (Codicon `symbol-color`, left of Parameters) opens ray-tracing
sample/depth controls and progress in the same right-side overlay space. It is
disabled for raster backends. Panels are mutually exclusive; the backend panel
stays open while changing its options or recompiling source, and closes when
switching renderer. Buttons/dropdowns blend into their panels with visible keyboard
focus outlines.

Mouse orbit matches the webapp’s direction and sensitivity, scaled to viewport size.
Ray tracing provides progressive shadows and material reflections. Its controls
select **16 / 64 / 256 samples** and **1 / 3 / 6 surface interactions** (defaults
64 and 3); changing them recompiles the preview. The progress indicator reports
completed samples. PNG uses the selected renderer and sample count; larger exports
can take longer. If WebGPU is unavailable, select WebGL2. Advanced photon mapping
and reflection/cache tuning remain webapp features.

Positive-duration models get play/pause and seek controls. Parameters and presets
come from the engine metadata; changes are temporary preview overrides and do not
edit your document. Source recompilation resets overrides. STL captures the
current pose. PNG exports only the scene, without controls, at a square resolution.

If source is invalid, the previous good image stays visible and export is disabled.
Costly compilation, fonts, parameter updates and seeking run in a worker with a
deadline. A stopped worker can be restarted without closing the editor. Hidden
previews pause playback. Closing or switching documents invalidates old exports.

## Local fonts

Use **Modeler: Open Local Font**, or **Open font** in the preview’s cog menu, and select a
TTF/OTF file. It binds `local-font` for a profile such as:

```mdg
rule LETTER {
  GLYPHS("local-font", "B", .002)
  CAP
}
```

See `examples/glyphs.mdg`. Font bytes remain local and are parsed in the preview
worker. Bindings last for that worker session; restart/reload requires selecting
the font again. Invalid font files retain the previous valid binding. Initial
engine limits are 16MiB/font, 128 Unicode scalars and 8192 outline points; complex
shaping, bidi, variable axes, WOFF/WOFF2 and collections are not included.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `modeler.livePreview` | `true` | Update after edits; disable for manual compilation. |
| `modeler.debounceMs` | `350` | Edit delay, 100–2000ms. |
| `modeler.compileTimeoutMs` | `10000` | Worker deadline, 1000–60000ms. |
| `modeler.pngResolution` | `1024` | Square export size, 64–2048 pixels. |

Sources are limited to 1MiB UTF-8. Text analysis has a separate 5-second deadline.

## Development

Requires Node.js 22+. Open this folder as a workspace and run:

```sh
npm ci
npm run check
npm run package
```

Press **F5** to launch the Extension Development Host. The launch configuration
builds first. `npm run watch` rebuilds during development. The VSIX is local only;
no publishing or repository remote is configured automatically.

The engine is a pinned npm tarball in `vendor/`, with lockfile integrity and
build SHA-256 recorded in `dist/build-info.json`. Ordinary builds are standalone.
To deliberately refresh from `../modeler-v2`, run `npm run sync-engine`, then
`npm install` and all checks. `MODELER_ROOT` can select a different engine checkout.
The sync script validates/builds the engine first. No engine source is copied into
this extension and no source changes are needed there.

Verification commands:

```sh
npm test
npm run traceability
npm run test:host
npm run test:browser
```

`test:host` uses `@vscode/test-electron` and downloads VS Code unless
`VSCODE_EXECUTABLE_PATH` names an installed test executable. On headless Linux:

```sh
xvfb-run -a npm run test:host
```

The host test explicitly uses SwiftShader for Electron under Xvfb; that is test
configuration, not an installed-extension GPU policy. Browser tests default to
Windows Chrome/NVIDIA under WSL, matching this workspace's native test harness.
For explicit software browser tests set `MODELER_BROWSER=swiftshader` and, if
needed, `CHROME_PATH`; install Playwright Chromium first. The browser harness is
test-only and never included in the VSIX.

See `spec/0001-extension.md`, `spec/TRACEABILITY.md` and `HANDOVER.md` for the
contract, coverage and verification evidence.

## Current scope

This release supports local declarations and standalone `.mdg` documents. Module
file resolution is deferred: `import` reports `MOD-E001`, rather than reading
ambient workspace files. Debugger/notebook integration, workspace-wide
symbol navigation and format-on-save are separate follow-ups. The editor follows
the engine's actual DSL, rather than importing Mantra's language semantics.

## License

MPL-2.0. See LICENSE and THIRD_PARTY_NOTICES.md for bundled engine/dependency notices.


Smooth clear glass uses `MATERIAL { transmission 1 ior 1.5 glossiness 1 metallicity 0 }`.
Choose WebGPU ray tracing and6 surface interactions (entry and exit each cost one).
Closed outward-wound objects in air and analytic BALLs are supported; glass IOR1..4.
Glass reflection follows IOR, overriding reflectivity. Rough/metallic glass and
photon/normal-map cache combinations reject RND-E006. The engine can combine
ordinary glass paths with targeted opaque mirror replacement; advanced sampling
controls remain available in the webapp. Shadow rays remain
opaque: nested media, absorption and refractive caustics are deferred. See the
workspace sample webapp/public/samples/trace-glass.mdg.


In the ray tracing settings overlay, **Suppress Fresnel** is off by default. Enable
it to remove glass Fresnel reflections and the grazing-angle reflection boost on
opaque materials. Authored mirror strength and total internal reflection remain.
The setting applies to preview and PNG export; changing it recompiles the view.
