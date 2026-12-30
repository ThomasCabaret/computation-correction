import { getScene, scenes } from './registry.js';
import { defaultAnimationStyle } from '../catalog.js';
import { VoxelStage } from './voxel-stage.js';
import { CircuitStage } from './circuit-stage.js';
import { ColonyStage } from './colony-stage.js';
import { ProgrammableStage } from './programmable-stage.js';
import { AsyncStage } from './async-stage.js';
import { RecursiveStage } from './recursive-stage.js';
import { IntroStage } from './intro-stage.js';
import { BrainStage } from './brain-stage.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let definition = getScene(params.get('scene'));
let style = definition.styles?.find(item => item.id === params.get('style'))?.id ?? defaultAnimationStyle(definition);
let scene = definition.create({ style });
let time = Math.max(0, Math.min(scene.duration, Number(params.get('t')) || 0));
let playing = !params.has('paused'), annotations = !params.has('no-labels'), lastStamp;
let frame, stage;
let rendererType = definition.renderer || 'voxel';
const renderers = {
  voxel: VoxelStage, circuit: CircuitStage, colonies: ColonyStage,
  programmable: ProgrammableStage,
  asynchronous: AsyncStage, recursive: RecursiveStage, intro: IntroStage, brain: BrainStage,
};
function createStage() {
  const Stage = renderers[definition.renderer || 'voxel'];
  return new Stage($('film-3d'), $('film-annotations'));
}
try { stage = createStage(); }
catch (error) { $('load-error').hidden = false; throw error; }

function clock(value) { return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`; }
for (const item of scenes) {
  const option = new Option(item.title, item.id); $('scene-select').add(option);
}
$('scene-select').value = definition.id;
$('annotations').checked = annotations;

function populateChapters() {
  $('chapter').replaceChildren();
  for (const chapter of scene.chapters) $('chapter').add(new Option(chapter.title, chapter.time));
  $('timeline').max = scene.duration;
}
function populateStyles() {
  $('style-control').hidden = !definition.styles;
  $('style-select').replaceChildren(...(definition.styles || []).map(item => new Option(item.title, item.id)));
  $('style-select').value = style;
}
function updateLocation() {
  const url = new URL(location.href);
  url.searchParams.set('scene', definition.id);
  if (style === defaultAnimationStyle(definition)) url.searchParams.delete('style');
  else url.searchParams.set('style', style);
  history.replaceState(null, '', url);
}
function draw() {
  frame = scene.sample(time); stage.render(frame, annotations, style);
  $('timeline').value = time; $('time').textContent = `${clock(time)} / ${clock(scene.duration)}`;
  $('play').textContent = playing ? 'Pause' : 'Lecture';
  $('fullscreen-controls').classList.toggle('playing', playing);
  const chapter = scene.chapters.filter(item => item.time <= time).at(-1);
  $('chapter').value = chapter.time;
}
function seek(value, pause = true) {
  time = Math.max(0, Math.min(scene.duration, Number(value) || 0));
  if (pause) playing = false;
  lastStamp = undefined; draw();
}
function setClean(clean) { $('player').classList.toggle('clean', clean); }
function togglePlayback() {
  if (time >= scene.duration) time = 0;
  playing = !playing; lastStamp = undefined; draw();
}
$('play').addEventListener('click', togglePlayback);
$('restart').addEventListener('click', () => { time = 0; playing = true; lastStamp = undefined; draw(); });
$('timeline').addEventListener('input', event => seek(event.target.value));
$('chapter').addEventListener('change', event => seek(event.target.value));
$('annotations').addEventListener('change', event => { annotations = event.target.checked; draw(); });
$('style-select').addEventListener('change', event => {
  style = event.target.value;
  scene = definition.create({ style });
  lastStamp = undefined;
  updateLocation();
  populateChapters();
  draw();
});
$('scene-select').addEventListener('change', event => {
  definition = getScene(event.target.value); style = defaultAnimationStyle(definition); scene = definition.create({ style });
  time = 0; playing = !definition.styles; lastStamp = undefined;
  const nextType = definition.renderer || 'voxel';
  if (nextType !== rendererType) {
    stage.dispose(); stage = createStage(); rendererType = nextType;
  }
  populateChapters(); populateStyles(); updateLocation(); draw();
});
$('capture').addEventListener('click', () => {
  const name = style === 'original' ? scene.id : `${scene.id}-${style}`;
  const link = document.createElement('a'); link.download = `${name}-${String(Math.round(time * scene.fps)).padStart(6, '0')}.png`;
  link.href = stage.png(); link.click();
});
function fullscreen() {
  const action = document.fullscreenElement ? document.exitFullscreen() : $('film').requestFullscreen();
  action.catch(() => {});
}
$('fullscreen').addEventListener('click', fullscreen);
document.addEventListener('fullscreenchange', () => {
  const showControls = document.fullscreenElement === $('film') && Boolean(definition.styles);
  const overlay = $('fullscreen-controls');
  const host = showControls ? overlay : $('playback-controls');
  host.append($('style-control'), $('play'));
  overlay.hidden = !showControls;
});
$('hide-ui').addEventListener('click', () => setClean(true));
$('film').addEventListener('pointermove', () => { if (!params.has('clean') && !document.fullscreenElement) setClean(false); });
document.addEventListener('keydown', event => {
  if (['INPUT', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName)) return;
  if (event.code === 'Space') { event.preventDefault(); togglePlayback(); }
  if (event.key.toLowerCase() === 'r') { time = 0; playing = true; lastStamp = undefined; draw(); }
  if (event.key.toLowerCase() === 'f') fullscreen();
  if (event.key.toLowerCase() === 'h') setClean(!$('player').classList.contains('clean'));
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault(); seek(time + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 5 : 1 / scene.fps));
  }
});
document.addEventListener('visibilitychange', () => { lastStamp = undefined; });

window.scenePlayer = {
  seek(seconds) { seek(seconds); return this.inspect(); },
  renderFrame(index, fps = scene.fps) {
    if (!Number.isInteger(index) || index < 0 || !Number.isFinite(fps) || fps <= 0) throw new RangeError('Numéro de frame ou cadence invalide');
    seek(index / fps); return this.inspect();
  },
  inspect() {
    return { id: scene.id, style, time, duration: scene.duration, playing, annotations, chapter: frame.chapter, phase: frame.phase,
      cycle: frame.cycle, rule: scene.metadata.rule, looping: Boolean(scene.loop), targetBit: frame.state?.[scene.metadata.target] ?? null,
      highlights: frame.highlights.length, ...stage.inspect() };
  },
  png() { draw(); return stage.png(); },
};

function animate(stamp) {
  if (lastStamp !== undefined && playing && !document.hidden) {
    const next = time + (stamp - lastStamp) / 1000;
    time = scene.loop ? next % scene.duration : Math.min(scene.duration, next);
    if (!scene.loop && time >= scene.duration) playing = false;
    draw();
  }
  lastStamp = stamp; requestAnimationFrame(animate);
}
populateChapters(); populateStyles(); setClean(params.has('clean')); draw(); requestAnimationFrame(animate);
