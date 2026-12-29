# Changelog

## 0.2.0

- Bundle the published @longknot/modeler 0.5.0 engine.
- Preview named and inline materials on WebGL2 and WebGPU raster.
- Add editor help for shared geometry, sampling, live parameters, field of
  view, Bézier profiles, Boolean operations and anchors. Add named material
  and anchor snippets.
- Include expression rules and materials in the outline, completions and
  Go to Definition. Distinguish materials from rules with the same name.
- Fix seeking for cameras attached to animated tracks. Add editor help for
  splines, connections and pose components. Reuse unchanged rigid parts during
  mixed rigid/dynamic playback on WebGL2 and WebGPU raster.

- Hide the visible Renderer label and use Codicon debug-restart for Reset view, retaining accessible labels and tooltips.

- Blend buttons and dropdowns into their panels with borderless transparent styling.
- Move ray-tracing controls into a symbol-color backend-settings overlay, shared
  with the parameter panel space.

- Use bundled official Codicons for Parameters, Preview actions, and Play/Pause,
  retaining accessible names and accurate playback state.

- Add a default-hidden parameter overlay, opened by the sliders icon beside the cog.
- Pair numeric parameters with sliders and precise number fields; apply slider edits on release.

- Move Compile and Restart into the cog menu; add a nested Presets list, disabled
  when the current model has no available presets.

- Move STL/PNG exports and Open Font into a cog actions menu.
- Place persistent playback controls directly below the scene.

- Refresh bundled engine to accept explicit backslash rule continuations used by
  the rollercoaster samples, including chained camera tracks.

- Keep preview tab title in sync when switching model documents.
- Compact preview toolbar; show playback/parameters directly and collapse ray settings.

- Forward renderer capabilities to the model worker so explicit MATERIAL scenes
  compile and export correctly with ray tracing.

- Match webapp mouse orbit direction and viewport-relative sensitivity.
- Add WebGPU ray tracing with sample/depth controls, progress and scene PNG export.
- Preserve authored light powers and convert studio lighting for ray tracing.

## 0.1.0

- Initial .mdg language support and coded diagnostics.
- Worker-isolated live WebGL2/WebGPU raster preview, camera and animation controls.
- Parameters/presets, local font profiles, STL and scene-only PNG export.
- Self-contained engine snapshot, local VSIX packaging and integration tests.
