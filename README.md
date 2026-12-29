# THE FEVER PROTOCOL

*A cinematic first-person science-fiction horror game.*

> Reality is just another thing your brain can forget.

## Current milestone: Foundation prototype

This is the first browser-playable foundation, not the complete game. It includes a procedural classroom scene, Three.js rendering, Rapier collision and a kinematic first-person controller, desktop and touch movement/look, an interactable locked door, a collectible key, objective/HUD messaging, and a simple firing placeholder.

## Run locally

```bash
npm install
npm run dev
```

## Build check

```bash
npm run build
```

## Controls

- Desktop: WASD / arrows to move, mouse to look, E to interact, left click to fire, R to reload, Shift to sprint.
- Touch: left virtual stick to move, drag the right side to look, FIRE and USE buttons.

## Stack

- TypeScript + Vite
- Three.js for rendering and glTF-ready scene infrastructure
- Rapier 3D for collision and character movement
- Web Audio API will be added in the audio milestone

## Roadmap

1. Foundation and playable controls
2. Weapon/viewmodel, hands, gloves and combat
3. Enemy AI and boss framework
4. Chapter environments and level scripting
5. Narrative, cinematics, progression and endings
6. Mobile optimisation, accessibility, QA and polish

All third-party assets must have individually verified licences before inclusion. No paid assets are required or assumed.