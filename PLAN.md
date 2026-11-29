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
