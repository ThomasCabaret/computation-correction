import { simulations, animations } from './catalog.js';
import { illustrations, svgUrl } from './illustrations/catalog.js';

function card(item, type) {
  const link = document.createElement('a');
  link.className = 'card';
  link.dataset.id = item.id;
  let preview = `./assets/previews/${item.preview}.webp`, format = item.format;
  let badge, action;
  if (type === 'animation') {
    link.href = `./scenes.html?scene=${item.id}&paused`;
    badge = `${Math.floor(item.duration / 60)}:${String(item.duration % 60).padStart(2, '0')}`;
    action = 'Ouvrir le lecteur';
  } else if (type === 'illustration') {
    link.href = `./illustrations.html?id=${item.id}`;
    link.classList.add('illustration-card');
    preview = svgUrl(item.render(item.previewSlide ?? item.slides.at(-1).number, { thumbnail: true }));
    format = item.format ?? 'Incrustation · cadre HD';
    badge = item.slides.length === 1 ? '1 planche' : `${item.slides.length} planches`;
    action = 'Ouvrir les planches';
  } else {
    link.href = item.href;
    badge = 'EN DIRECT';
    action = 'Lancer la simulation';
  }
  link.innerHTML = `<div class="preview"><img src="${preview}" alt="" width="800" height="450"><span class="preview-tag">${badge}</span></div>
    <div class="card-body"><p class="card-format">${format}</p><h3>${item.title}</h3><p class="description">${item.description}</p><span class="card-action">${action} <span aria-hidden="true">↗</span></span></div>`;
  return link;
}
document.getElementById('simulation-cards').replaceChildren(...simulations.map(item => card(item, 'simulation')));
document.getElementById('animation-cards').replaceChildren(...animations.map(item => card(item, 'animation')));
document.getElementById('illustration-cards').replaceChildren(...illustrations.map(item => card(item, 'illustration')));
document.getElementById('simulation-count').textContent = `${String(simulations.length).padStart(2, '0')} simulations interactives`;
document.getElementById('animation-count').textContent = `${String(animations.length).padStart(2, '0')} scènes d’animation`;

const selector = document.getElementById('export-scene');
const command = document.getElementById('export-command');
const status = document.getElementById('copy-status');
for (const scene of animations) selector.add(new Option(scene.title, scene.id));
function updateCommand() {
  command.textContent = `npm run render -- --scene ${selector.value} --fps 30`;
  status.textContent = '';
}
selector.addEventListener('change', updateCommand);
document.getElementById('copy-export').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(command.textContent); status.textContent = 'Commande copiée.'; }
  catch { status.textContent = 'Sélectionnez la commande pour la copier.'; }
});
updateCommand();
