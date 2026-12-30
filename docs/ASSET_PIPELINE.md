# THE FEVER PROTOCOL — Free Asset and Visual Quality Policy

This project must remain buildable with free tools and assets. Any asset included in a distributed build must have a verified licence that permits commercial game use.

## Approved source libraries to investigate

- **Poly Haven** — HDRIs, scanned PBR textures, and selected 3D models. The library states that all published assets are CC0 and may be used commercially without attribution: https://polyhaven.com/license
- **Quaternius** — game-ready model packs. Packs use either CC0 or the Quaternius Asset License (QAL); both allow commercial games, but QAL does not allow redistribution/resale of the asset itself. Check the individual pack page and the included licence file before importing: https://quaternius.com/faq and https://quaternius.com/license
- **KayKit: Halloween Bits** — free CC0 pack with GLTF/GLB-compatible formats and mobile-oriented low-poly props. Useful for selected set dressing, not as the visual target for the whole game: https://kaylousberg.itch.io/halloween-bits

## Imported environment materials — Poly Haven CC0

The build pipeline downloads and verifies 1K PBR texture maps from the official Poly Haven API for:
- [Concrete Floor](https://polyhaven.com/a/concrete_floor) — classroom and hallway floor base colour, OpenGL normal, and roughness maps.
- [Concrete Wall 001](https://polyhaven.com/a/concrete_wall_001) — painted, chipped plaster wall base colour, OpenGL normal, and roughness maps.

Both assets are CC0. `scripts/prepare_polyhaven_materials.py` downloads only the selected 1K JPG maps during GitHub Actions, checks the API licence metadata and MD5 hashes, and writes them under `public/assets/materials/`. The browser uses these local files; there is no runtime API/CDN dependency. This gives the classroom real scanned surface detail rather than relying only on procedural canvas grunge. The asset maps are deliberately 1K to control mobile memory and transfer cost.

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

The BLACKSITE arms use a custom commercial-use licence, not CC0. The exact licence is preserved in `assets/BLACKSITE_OPERATORS_LICENSE.txt`. Its raw GLB is intentionally not committed to the public repository; CI downloads it, checks the licence and structure, and embeds it into the game build. Do not publish the original archive or extracted raw model.

- **Creature:** the CC0 animated GLB is bundled locally at `src/assets/scary-monster-animated.glb`. Three.js GLTFLoader loads it when the player starts the game. The game uses the included idle-subtle, zombie-walk, punch-cross and death-d clips. The old procedural creature remains as a fallback if loading fails.
- **Creature technical audit:** 2,255,172 bytes; 19,214 triangles; one mesh/material; three textures; one 17-joint skin; 16 animation clips. The GitHub Actions asset audit and production build passed.
- **Weapon:** the CC0 Poly Haven Service Pistol is now bundled locally and loaded in the viewmodel. It contains two grip variants; the wooden-grip variant is selected. The mesh is static and recoil remains code-driven.
- **Hands and gloves:** the BLACKSITE first-person arms pack is now loaded through a CI-generated embedded module. It includes camo sleeves and dark gloves, 5,420 triangles, 7 arm/hand joints, 5 materials and 9 embedded PBR textures. Its pre-posed grip has the right hand on a pistol grip and the left hand under a handguard. It has no finger bones or animation clips, so the pistol fit and hand pose still need visual review.
- **Visual validation:** creature, pistol and gloved arms have passed structural, licence, dependency and browser-bundle checks. Their in-game appearance, pistol grip alignment, arm framing and performance have not yet been checked on a physical Android or iPad device.
- **Environment:** the procedural grunge maps, shadow rendering, and classroom architectural details remain an initial art pass, not final production environments.

Do not mark the creature visually approved until it has been reviewed in the live game. The next asset milestone must retain this same licence and technical audit gate.

## Research shortlist — 30 December 2026

These are candidates, not yet imported assets. Their pages provide useful licence and technical facts, but the actual downloaded files still need an in-project visual, rig, and mobile audit.

| Role | Candidate | Licence and technical facts | Decision |
|---|---|---|---|
| First creature | [Scary Monster Creature — Mint](https://mint.gg/free-3d-models/scary-monster-creature) | CC0 1.0; static GLB 1.8 MB, 19,214 triangles, 3 embedded textures, 1.9 m tall. A separate free animated GLB is advertised with a 17-bone rig and 16 motion clips. | **Imported and technically accepted.** The free animated GLB was downloaded and inspected in GitHub Actions. It contains one 17-joint skin, 16 clips, one mesh, three textures, and 19,214 triangles. The rigged model is now integrated into the first encounter. Its visual quality and animation fit still require real-device review. |
| Pistol | [Service Pistol — Poly Haven, via ModelsXi](https://modelsxi.com/service-pistol) | CC0; realistic worn pistol, 9 MB GLB, 27,548 triangles, 2K textures, static. A free ModelsXi account is required. | **Imported and technically accepted.** The 1K glTF, geometry buffer and three JPG PBR textures were downloaded, MD5-verified against the Poly Haven API, and committed under `public/assets/weapons/service-pistol/`. The 27,548-triangle wooden-grip variant is loaded into the first-person viewmodel. It is static, so recoil remains code-driven. |
| FPS arms | [BLACKSITE OPERATORS](https://fatbiscuit66.itch.io/blacksite-operators) | Free for personal and commercial projects; GLB/FBX, embedded 2K PBR textures, rigged A-pose FPS arms included in a 59 MB pack. No animations. AI-assisted disclosure. Raw files may not be redistributed. | **Conditional candidate only.** Inspect the exact arms, glove/sleeve appearance, skeleton and weights first. It may not match the desired cinematic art direction or existing pistol grip. |
| Gloves | [Realistic Gloves collection — Mint](https://mint.gg/free-3d-models/collection/gloves/realistic) | Collection page lists 10 free CC0 GLBs, mostly 6.8k–20k triangles. Individual gloves are static props, not a ready-made weighted FPS hand rig. | **Not a drop-in solution.** Only consider if a compatible glove mesh can be fitted and weighted to the selected arms rig. |

### Rejected or unsuitable shortcuts

- [PSX First Person Arms](https://drillimpact.itch.io/psx-first-person-arms-free) is CC0 and includes black glove variants and 17 animation clips, but its explicit PS1/PS2 style conflicts with the game's cinematic visual target. Do not use it as the final viewmodel.
- [WRAD ARMS](https://wriks.itch.io/wrad-arms) is CC0 and rigged, but only 1,200 triangles with 512px texture and a deliberate GoldSource/retro aesthetic. It is suitable for prototyping, not this project's final visual target.
- Paid first-person animation packs are excluded, even if their animation sets are attractive. In particular, do not purchase or depend on paid P50/other weapon animation bundles.

### Acceptance gate

No candidate above is marked approved yet. The exact file must be downloaded, its included licence/readme retained, and its mesh, materials, skeleton, skin weights, animation clips, orientation, scale and browser/mobile cost inspected. The current enemy and weapon placeholders remain in place until a candidate passes this gate. Never add a third-party asset as a runtime dependency from an external CDN.


Poly Haven asset library credit: https://polyhaven.com — CC0 assets; free for commercial use. The game downloads selected assets during its build pipeline and does not depend on their API at runtime.
