import { simulations, animations } from './catalog.js';

function card(item, animation) {
  const link = document.createElement('a');
  link.className = 'card';
  link.href = animation ? `./scenes.html?scene=${item.id}&paused` : item.href;
  link.dataset.id = item.id;
  const duration = animation ? `${Math.floor(item.duration / 60)}:${String(item.duration % 60).padStart(2, '0')}` : 'EN DIRECT';
  link.innerHTML = `<div class="preview"><img src="./assets/previews/${item.preview}.webp" alt="" width="800" height="450"><span class="preview-tag">${duration}</span></div>
    <div class="card-body"><p class="card-format">${item.format}</p><h3>${item.title}</h3><p class="description">${item.description}</p><span class="card-action">${animation ? 'Ouvrir le lecteur' : 'Lancer la simulation'} <span aria-hidden="true">↗</span></span></div>`;
  return link;
}
document.getElementById('simulation-cards').replaceChildren(...simulations.map(item => card(item, false)));
document.getElementById('animation-cards').replaceChildren(...animations.map(item => card(item, true)));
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
