import { createBitToVolumeScene } from './bit-to-volume.js';

// Every scene owns its scientific data and its timeline. The player and renderer
// are shared, so further scenes can be added here without changing the simulators.
export const scenes = [{
  id: 'du-bit-au-volume',
  title: 'Du bit au volume',
  create: createBitToVolumeScene,
}];

export function getScene(id) { return scenes.find(scene => scene.id === id) || scenes[0]; }
