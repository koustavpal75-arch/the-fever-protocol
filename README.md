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

## Browser preview

The development branch includes a GitHub Pages deployment workflow. To publish its playable browser preview, open **Settings → Pages** for this repository and set **Build and deployment → Source** to **GitHub Actions**. The workflow then builds the Vite app and deploys it from `fever-protocol-foundation`; `main` is not modified.

The GitHub Pages project URL is expected to be:
`https://koustavpal75-arch.github.io/the-fever-protocol/`

The preview is a work-in-progress prototype, not the complete game.

## Current prototype milestone

The classroom-to-hallway prologue now includes a procedural ambient drone, two scripted suspense beats, emergency-light flicker, and a distant silhouette. The audio is synthesized in-browser and begins after the player's start gesture. The build separates Three.js and Rapier into vendor chunks for browser caching.

Automated source validation and the production TypeScript/Vite build have passed on the current development branch. The browser preview deployment still depends on GitHub Pages being enabled for the repository.

The title screen now loads before the physics engine. Rapier is downloaded only after the player taps **ENTER THE DREAM**, reducing the initial page payload on mobile connections.