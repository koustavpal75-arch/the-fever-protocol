# THE FEVER PROTOCOL — Free Asset and Visual Quality Policy

This project must remain buildable with free tools and assets. Any asset included in a distributed build must have a verified licence that permits commercial game use.

## Approved source libraries to investigate

- **Poly Haven** — HDRIs, scanned PBR textures, and selected 3D models. The library states that all published assets are CC0 and may be used commercially without attribution: https://polyhaven.com/license
- **Quaternius** — game-ready model packs. Packs use either CC0 or the Quaternius Asset License (QAL); both allow commercial games, but QAL does not allow redistribution/resale of the asset itself. Check the individual pack page and the included licence file before importing: https://quaternius.com/faq and https://quaternius.com/license
- **KayKit: Halloween Bits** — free CC0 pack with GLTF/GLB-compatible formats and mobile-oriented low-poly props. Useful for selected set dressing, not as the visual target for the whole game: https://kaylousberg.itch.io/halloween-bits

## Non-negotiable import checks

1. Record the exact asset name, creator, source URL, download version, file format, and licence in an asset register.
2. Keep the original licence/readme file alongside the asset in the repository.
3. Verify the licence of the exact pack; never infer it from the creator's other packs or from a third-party mirror.
4. Inspect geometry, UVs, textures, material count, rig, animation clips, scale, and mobile performance before accepting a model.
5. Reject assets with unclear rights, non-commercial terms, or a requirement to pay.
6. Do not redistribute raw asset packs as standalone downloads. Ship them only as integrated game content under the relevant licence.
7. Prefer GLB/glTF for the browser build. Compress textures and geometry only after visual and runtime checks.

## Visual target and asset priorities

The intended look is grounded, cinematic sci-fi horror—not generic low-poly or primitive-shape art. Asset priority:

1. A believable humanoid/creature model with a verified commercial-use licence, useful topology, and animation support.
2. A detailed, believable first-person pistol and hands/gloves with compatible scale and animation/rigging.
3. Photorealistic or carefully authored PBR materials for classroom, concrete, painted plaster, worn wood, metal, and glass.
4. Distinctive school props and hallway set dressing.
5. Lighting, fog, post-processing, and audio tuned for mobile performance.

Low-poly prop packs may fill background set dressing, but must not determine the hero creature, first-person weapon, or overall visual identity.

## Current implementation status

The current browser prototype still uses procedural placeholder geometry for its creature and first-person weapon. The recent environment pass adds generated grunge maps, shadow rendering, and classroom architectural details; it does not replace those placeholders with production assets. The next asset milestone must include an explicit licence and technical audit before any model is accepted.
