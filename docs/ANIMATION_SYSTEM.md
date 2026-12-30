# THE FEVER PROTOCOL — Character Animation and Motion Standard

Status: implementation specification; not a claim that these systems are already implemented.

This is the required animation standard for the first-person player viewmodel and the first creature encounter. Keep the game free to build and mobile-conscious. Do not replace the existing locked weapon/asset choices without a verified reason and user approval.

## Required techniques and where they apply

| # | Technique | Creature locomotion / reactions | First-person arms and weapon |
|---|---|---|---|
| 1 | Gait | Walk/run cycles selected by actual ground speed and movement state; phase advances from travelled distance, not an unrelated timer. | Subtle body/weapon movement tied to player movement speed. |
| 2 | Foot locking | Detect stance contacts, store each planted foot's world-space target, and solve the leg chain to keep it fixed until toe-off. | Not applicable to the visible weapon hands. |
| 3 | Counter-rotation | Pelvis, chest, shoulders, arms and head counter-rotate to preserve balance during turns and acceleration. | Wrist/forearm compensation keeps the muzzle and sight picture stable during sway and recoil. |
| 4 | Overlapping action | Head, chest, pelvis, arms and legs respond with staggered delays; no rigid whole-body rotation. | Weapon, wrists, forearms and sleeves settle at different rates. |
| 5 | Additive lean | Layer directional lean, acceleration lean, breathing and impact offsets over the base gait. | Additive weapon/arm lean for strafing and acceleration without breaking the grip. |
| 6 | Stride warping | Adjust stride length and/or playback rate to match actual horizontal velocity; avoid foot skating at variable speeds. | Use measured movement speed to scale viewmodel sway, not to distort the pistol mesh. |
| 7 | Anticipation | Wind-up before attacks, turns, jumps, lunges and heavy impacts. | Small trigger/arm anticipation before firing and reload transitions. |
| 8 | Hangtime | Distinct airborne phase with gravity-driven body pose; no fake ground gait while airborne. | Weapon lag and arm response while airborne. |
| 9 | Landing recovery | Impact compression, stagger, balance recovery and return to locomotion after landing. | Brief weapon dip and damped recovery after a landing. |
| 10 | Motion warping | Adapt attack/lunge/interact root trajectory to the actual target and collision-safe destination. | Align hands to reload/interact targets where those animations are added. |
| 11 | Surface normal | Sample ground contact normal; orient feet and lower body to slopes/uneven surfaces within safe limits. | Use collision/surface normal for contextual weapon bracing only if a future cover system is added. |
| 12 | Hand IK | Two-bone arm IK for contact targets, with a stable elbow pole vector. | Primary hand anchored to the pistol grip; support hand anchored to a measured pistol support point. Maintain anchors through recoil, reload and sway. |
| 13 | Inertialization | Smoothly preserve pose velocity when switching idle/walk/run/attack/hit/death states; avoid hard snaps. | Smooth transitions between idle, fire, recoil, reload and interaction. |
| 14 | Kinematic chain | Solve linked pelvis–thigh–shin–foot and clavicle–upper-arm–forearm–hand chains in a consistent order. | Solve shoulder–upper-arm–forearm–hand chains from the weapon grip targets. |
| 15 | Active ragdoll | For major impacts/death, use a jointed physical skeleton driven toward animation poses by bounded motors, with collision limits and recovery/settle states. | Not required for the player's first-person hands in this milestone. |

## Required runtime architecture

1. **Physics authority:** Rapier remains authoritative for the creature's root translation, collision and grounded state. Animation must follow the movement actually accepted by the controller, not the requested velocity.
2. **Animation authority:** Three.js AnimationMixer plays source clips and handles clip timing. Procedural layers are applied after the base pose. Use additive layers only where their reference pose and bone masks are valid.
3. **Contact detection:** Determine foot contact from animation contact windows plus ground probes. On contact, capture a world-space foot target and hold it until toe-off. Release with inertialized blending.
4. **IK:** Solve two-bone leg and arm chains from measured joint positions and target points. Clamp reach, preserve pole direction, and never stretch limbs to force a solution.
5. **Warping:** Apply stride and motion warping within authored limits. Never change root displacement independently of collision-resolved movement.
6. **Surface alignment:** Probe below each foot; use the hit normal and hit point to orient and position the foot. Clamp slope adaptation and fall back safely when no valid surface is found.
7. **Secondary motion:** Use damped springs/inertialization for overlapping action, counter-rotation, weapon inertia and recovery. Clamp angular offsets to prevent unstable motion.
8. **Ragdoll:** Only enable a physical ragdoll if the chosen skeleton can be mapped to a connected set of bodies/joints. Blend from animation into bounded motor-driven simulation, then settle. Do not fake an active ragdoll by merely rotating the visual mesh.

## Asset constraints discovered in the current project

- The current creature is a 17-joint animated GLB with 16 source clips. Its structural audit does not establish that it has a complete foot/toe skeleton, suitable joint hierarchy, or animation contact markers. Inspect the actual joint names and hierarchy before promising full foot locking, IK or active ragdoll.
- The current BLACKSITE first-person arms have only 7 joints, no finger bones and no animation clips. They are rifle-posed. This is not a suitable final base for accurate two-hand pistol IK without a compatible pistol pose or a better licensed rig.
- The pistol is a static mesh. It needs a measured grip reference transform and support-hand target; scaling alone is not a grip correction.
- Current creature movement uses a kinematic character controller. The existing fixed-rate zombie-walk clip and independent movement speed are not synchronised, which explains visible sliding.

## Acceptance tests

### Creature
- Feet remain planted during stance on a flat floor; no visible skating during steady walk.
- Walk cycle phase tracks actual travelled distance and adapts to speed changes.
- Turning and acceleration show pelvis/chest counter-rotation and overlapping follow-through.
- Attack/lunge ends at a collision-safe target without root snapping or passing through obstacles.
- Airborne state stops ground gait; landing shows compression and damped recovery.
- Feet adapt to a test ramp using sampled surface normals.
- Hit/death reactions are stable; active ragdoll is accepted only after joint mapping, motor limits and collision stability are verified.

### First-person weapon
- Right hand remains fixed to the pistol grip; support hand contacts the actual pistol support point.
- Both hands remain attached during idle sway, strafe, recoil and reload transitions.
- Pistol size and framing are calibrated with the hands as one assembly, not by independently enlarging the mesh.
- Wrist/forearm counter-rotation and damped inertia feel weighty without obscuring the sights.
- No unsupported finger animation is claimed while the current glove mesh has no finger bones.

### Performance and verification
- Keep IK, probes and physics updates bounded and allocation-light.
- Test on the Android browser at the target device resolution; desktop build success is not proof of mobile performance.
- Run source validation and production build in GitHub Actions after each implementation batch.
- Record automated checks separately from visual phone validation.

## Implementation order

**Batch A — stop the visible defects:** synchronise creature gait to accepted movement; inspect skeleton hierarchy; add contact probes and foot-lock/IK only if the skeleton supports them; calibrate pistol/arms as one assembly and implement hand IK against explicit grip targets.

**Batch B — make motion expressive:** counter-rotation, overlapping action, additive lean, stride warping, inertialization, anticipation, hangtime and landing recovery.

**Batch C — contextual motion:** surface-normal adaptation and collision-safe motion warping for attacks/interactions.

**Batch D — physical reactions:** active ragdoll only after the skeleton has a validated joint-to-body map and stable motor limits. If the existing asset cannot support it, replace it only with a licence-cleared compatible asset; do not pretend a non-ragdoll rig is an active ragdoll.
