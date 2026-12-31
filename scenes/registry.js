import { createBitToVolumeScene } from './bit-to-volume.js';
import { createMultiplexingScene } from './multiplexing.js';
import { createColonyScene } from './colonies-2d.js';
import { createProgrammableScene } from './programmable-automaton.js';
import { createAsynchronousScene } from './asynchronous.js';
import { createRecursiveScene } from './recursive-colonies.js';
import { createArchitectureScene, createComponentsScene, createTuringScene } from './intro-scenes.js';
import { createTerminalScene } from './terminal-addition.js';
import { createAutomataMonitor } from './automata-monitor.js';
import { createBrainScene } from './brain-finale.js';
import { createToomPartOne } from './toom-part-one.js';
import { createInformationDensityScene } from './information-density.js';
import { animations } from '../catalog.js';

// Every scene owns its scientific data and its timeline. The player and renderer
// are shared, so further scenes can be added here without changing the simulators.
const implementations = {
  'du-bit-au-volume': { create: createBitToVolumeScene },
  'toom-partie-1': { renderer: 'intro', create: createToomPartOne },
  'von-neumann': { renderer: 'circuit', create: createMultiplexingScene },
  'densite-information': { renderer: 'intro', create: createInformationDensityScene },
  'automate-programmable': { renderer: 'programmable', create: createProgrammableScene },
  'colonies-2d': { renderer: 'colonies', create: createColonyScene },
  'asynchrone-2d': { renderer: 'asynchronous', create: createAsynchronousScene },
  'colonies-recursives': { renderer: 'recursive', create: createRecursiveScene },
  'machine-turing': { renderer: 'intro', create: createTuringScene },
  'automate-terminal': { renderer: 'intro', create: ({ style } = {}) => (
    style === 'monitoring' ? createAutomataMonitor() : createTerminalScene()
  ) },
  'architecture-von-neumann': { renderer: 'intro', create: createArchitectureScene },
  'composants-faillibles': { renderer: 'intro', create: createComponentsScene },
  cerveau: { renderer: 'brain', create: createBrainScene },
};
export const scenes = animations.map(item => ({ ...item, ...implementations[item.id] }));

export function getScene(id) { return scenes.find(scene => scene.id === id) || scenes[0]; }
