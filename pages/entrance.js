const answer = 'passe-science';
const sessionKey = 'computation-correction:lab-invitation';
const form = document.getElementById('lab-entrance');
const input = document.getElementById('lab-answer');
const feedback = document.getElementById('lab-feedback');
const content = document.getElementById('lab-content');

async function enter() {
  const entry = new URL(content.dataset.entry, document.baseURI).href;
  document.body.replaceChildren(content.content);
  await import(entry);
  // The target did not exist when the browser first followed the fragment.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

function openLab() {
  enter().catch(error => {
    console.error(error);
    const message = document.createElement('p');
    message.textContent = 'Le labo n’a pas pu démarrer. Rechargez la page pour réessayer.';
    message.setAttribute('role', 'alert');
    document.body.prepend(message);
  });
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (input.value.trim().toLowerCase() !== answer) {
    input.setAttribute('aria-invalid', 'true');
    feedback.textContent = 'Ce n’est pas le nom attendu.';
    input.focus();
    return;
  }
  try { sessionStorage.setItem(sessionKey, 'ok'); } catch { /* The current page can still open. */ }
  openLab();
});

input.addEventListener('input', () => {
  input.removeAttribute('aria-invalid');
  feedback.textContent = '';
});

try {
  if (sessionStorage.getItem(sessionKey) === 'ok') openLab();
} catch { /* Leave the form available when storage is disabled. */ }
