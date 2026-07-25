// Neon Columns VR — Columns Falling Gem Puzzle
// Built with IWSDK 0.4.x

import { World } from '@iwsdk/core';
import { GameSystem } from './game-system';
import { RenderSystem } from './render-system';
import { InputSystem } from './input-system';
import { UISystem } from './ui-system';
import { AudioSystem } from './audio-system';
import { EffectsSystem } from './effects-system';
import { EnvironmentSystem } from './environment-system';

const container = document.getElementById('scene-container') as HTMLDivElement;

async function main() {
  const world = await World.create(container, {
    xr: { offer: 'once' },
    render: {
      camera: { position: [0, 0.6, 0.5], lookAt: [0, 0.3, -2.0] },
      defaultLighting: false,
    },
    input: { canvasPointerEvents: true },
    features: {
      locomotion: false,
      grabbing: false,
      physics: false,
    },
  });

  world.registerSystem(GameSystem);
  world.registerSystem(RenderSystem);
  world.registerSystem(InputSystem);
  world.registerSystem(UISystem);
  world.registerSystem(AudioSystem);
  world.registerSystem(EffectsSystem);
  world.registerSystem(EnvironmentSystem);
}

main().catch(console.error);
