# Build Journal: Neon Columns VR (#131)

## Overview
- **Date:** 2026-07-25 PM cycle
- **Genre:** Columns Falling Gem Puzzle (Sega Columns clone)
- **LOC:** 1,895 (1,591 TS + 304 uikitml)
- **Files:** 16 (8 TS + 8 uikitml panels)
- **Build Time:** ~45 min
- **Rounds:** 1

## Architecture
- `game-system.ts` (707 lines): Board state, matching, scoring, achievements, persistence, event bus
- `render-system.ts` (234 lines): 3D gem rendering, board, ghost piece, next preview
- `input-system.ts` (108 lines): Keyboard + XR controller input
- `ui-system.ts` (210 lines): PanelUI wiring for 8 panels
- `audio-system.ts` (117 lines): Procedural audio + ambient music
- `effects-system.ts` (70 lines): Particle system, ambient orbs
- `environment-system.ts` (106 lines): Holodeck environment
- `index.ts` (39 lines): Entry point

## Key Decisions
- Octahedron geometry for gems (diamond shapes) — looks great in neon style
- Event bus pattern for loose coupling between systems
- Diagonal matching via explicit offset checking (4 diagonal directions per cell)
- Magic jewels as special gem type (colorIndex 7) with rainbow cycling animation
- Ghost piece with transparency cloning for drop preview

## Issues & Fixes
- Scaffold CLI `@iwsdk/create` failed with network error — used manual scaffolding with copied node_modules
- Initial uikitml panels used inline attributes with pixel-like width/height (0.8/0.9) — panel text was huge. Fixed by switching to CSS-class-based approach matching neon-invasion pattern (width: 400 in root container)
- Camera initially positioned too high, looking up — fixed to [0, 0.6, 0.5] looking at [0, 0.3, -2.0]
- Background was light blue in SwiftShader — fixed by adding `this.renderer.setClearColor()` alongside `scene.background`

## Verification
- TypeScript: 0 errors
- Build: 8 panels compiled, 0 failed
- Runtime: No console errors (only harmless THREE.Clock deprecation warning)
- Visual: Menu panel renders correctly with all buttons, gameplay shows falling gems with board/effects
