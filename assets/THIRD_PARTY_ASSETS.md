# Third-party game assets

## Scary Monster Creature — animated GLB

- Source: https://mint.gg/free-3d-models/scary-monster-creature
- Download: https://mint.gg/api/moving-packs/free/scary-monster-creature
- Licence: CC0 1.0 Universal (public domain dedication); commercial use and modification permitted without attribution.
- Licence deed: https://creativecommons.org/publicdomain/zero/1.0/
- Imported file: `src/assets/scary-monster-animated.glb`
- Verified technical facts: 2,255,172 bytes; 19,214 triangles; 1 mesh; 1 material; 3 textures; 1 skin with 17 joints; 16 animation clips.
- Animation clips: walk, idle-subtle, jog, sprint, jump-2, roll, punch-cross, kick-roundhouse, sword-regular-combo, dance-charleston, dance-body-roll, moonwalk, backflip, greeting, zombie-walk, death-d.
- Download and GLB structure audit: GitHub Actions asset-audit workflow, 30 December 2026.

The model is a candidate game enemy, not an endorsement of every included animation. Only the suitable idle, walk/zombie-walk, attack and death clips should be used. Retain this notice with the integrated asset. Do not sell or distribute the raw model as a standalone asset.

## Service Pistol — Poly Haven

- Creator: Mateusz Sadek.
- Source: https://polyhaven.com/a/service_pistol
- Licence: CC0 1.0 Universal; commercial use and modification permitted without attribution.
- Licence deed: https://creativecommons.org/publicdomain/zero/1.0/
- Imported format: glTF 2.0 with external binary and three 1K JPG PBR textures.
- Imported folder: `public/assets/weapons/service-pistol/`
- Verified structure: 11 nodes/meshes, 27,548 triangles, one material, three textures; 1K texture dependencies and binary file MD5 hashes checked against the Poly Haven API.
- The model is static and has no rig or animations. Recoil remains code-driven. The file contains two grip variants and separate magazine/bullet props; runtime integration selects the wooden-grip pistol components only.
- API access was used only during this one-time import. The game does not fetch assets from Poly Haven at runtime.
- Download and dependency audit: GitHub Actions, 30 December 2026.

Do not redistribute the raw model as a standalone asset.

## BLACKSITE OPERATORS — first-person arms (CI-embedded only)

- Creator: Fatbiscuit66.
- Source: https://fatbiscuit66.itch.io/blacksite-operators
- Download: free first-person arms file from the 62 MB pack; retrieved in CI using the public itch.io file endpoint.
- Licence: creator's included custom licence. Unlimited commercial and non-commercial game use, no attribution required. It prohibits sharing the raw model/texture files as standalone files or asset packs. Exact original text is preserved in `assets/BLACKSITE_OPERATORS_LICENSE.txt`.
- Selected file: `Blacksite-Operators/models_glb/player_arms_firstperson.glb` (2,546,124 bytes).
- The source README describes camo sleeves and gloved hands in a two-handed rifle grip; right hand on the pistol grip, left under the handguard; forward axis +X; origin at pistol grip.
- Technical audit: 5,420 triangles; one 7-joint skin (chest, upper arms, forearms, hands); 5 materials including `GloveDark` and `CamoFabric`; 9 embedded textures; no animation clips.
- Import policy: the raw GLB is **not committed to the public repository**. A CI preparation script downloads it, verifies the included licence and GLB structure, then embeds it in the compiled game bundle for in-game use. Do not publish the raw archive or extracted GLB.
- Limitation: fingers are part of the pre-posed glove mesh and have no individual bones; the arm/forearm/hand joints are poseable. The pack's hand pose is designed for a rifle, so its fit to the current pistol must be checked and may need adjustment.


## Environment PBR materials — Poly Haven

- [Concrete Floor](https://polyhaven.com/a/concrete_floor), CC0; 1K base-colour, OpenGL normal and roughness JPG maps.
- [Concrete Wall 001](https://polyhaven.com/a/concrete_wall_001), CC0; 1K base-colour, OpenGL normal and roughness JPG maps.
- Build script: `scripts/prepare_polyhaven_materials.py`.
- Download method: official Poly Haven API; exact CC0 metadata checked and every downloaded map MD5-verified against API metadata.
- Runtime: local files under `public/assets/materials/floor/` and `public/assets/materials/wall/`; no external CDN request from the game.
