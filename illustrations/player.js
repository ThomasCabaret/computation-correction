import { illustrations, svgUrl } from './catalog.js';

const url = new URL(location.href);
const illustration = illustrations.find(item => item.id === url.searchParams.get('id')) ?? illustrations[0];
const buttons = document.getElementById('slides');
const preview = document.getElementById('slide-image');
const svg = document.getElementById('download-svg');
const png = document.getElementById('download-png');
const status = document.getElementById('download-status');
let current;

document.getElementById('illustration-title').textContent = illustration.title;
document.title = `${illustration.title} — Calcul fiable`;
preview.closest('figure').dataset.framing = illustration.framing ?? 'wide';
for (const slide of illustration.slides.length > 1 ? illustration.slides : []) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = slide.title;
  button.addEventListener('click', () => selectSlide(slide));
  buttons.append(button);
}

function selectSlide(slide) {
  current = slide;
  const source = svgUrl(illustration.render(slide.number));
  preview.alt = `${illustration.title} · ${slide.title}`;
  preview.src = svg.href = source;
  svg.download = `${illustration.id}-${slide.filename}.svg`;
  [...buttons.children].forEach((button, index) => {
    button.setAttribute('aria-pressed', illustration.slides[index] === current);
  });
  status.textContent = '';
  url.searchParams.set('id', illustration.id);
  url.searchParams.set('slide', String(slide.number));
  history.replaceState(null, '', url);
}

png.addEventListener('click', async () => {
  const slide = current;
  png.disabled = true;
  try {
    const image = new Image();
    image.src = preview.src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Export vide');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${illustration.id}-${slide.filename}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  } catch {
    status.textContent = 'Le PNG n’a pas pu être exporté. Réessayez ou téléchargez le SVG.';
  } finally {
    png.disabled = false;
  }
});

selectSlide(illustration.slides.find(slide => String(slide.number) === url.searchParams.get('slide')) ?? illustration.slides[0]);
