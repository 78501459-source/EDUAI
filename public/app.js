
const input = document.querySelector('#input');
const form = document.querySelector('#form');
const messages = document.querySelector('#messages');
const welcome = document.querySelector('#welcome');
const send = document.querySelector('#send');

const history = [];

function add(role, text, sources = []) {
  welcome.style.display = 'none';
  messages.style.display = 'block';

  const box = document.createElement('div');
  box.className = 'message ' + role;

  const who = document.createElement('div');
  who.className = 'speaker';
  who.textContent = role === 'user' ? 'TÚ' : '✦ EDUAI';

  const body = document.createElement('div');
  body.className = 'message-content';
  body.textContent = text;

  box.append(who, body);

  if (role === 'assistant' && sources.length) {
    const section = document.createElement('div');
    section.className = 'sources';
    section.textContent = '📚 Fuentes consultadas';

    sources.forEach(source => {
      const link = document.createElement('a');
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = source.title || source.url;
      section.append(link);
    });

    box.append(section);
  }

  messages.append(box);
  box.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

function showLoading() {
  const box = document.createElement('div');
  box.className = 'message assistant typing';
  box.id = 'eduai-loading';

  const who = document.createElement('div');
  who.className = 'speaker';
  who.textContent = '✦ EDUAI';

  const text = document.createElement('div');
  text.textContent = 'Estoy preparando tu respuesta';

  const dots = document.createElement('span');
  dots.className = 'loading-dots';
  dots.textContent = ' ...';

  box.append(who, text, dots);
  messages.append(box);
  box.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

function removeLoading() {
  document.querySelector('#eduai-loading')?.remove();
}

async function ask(text) {
  const question = (text || input.value).trim();

  if (!question || send.disabled) return;

  add('user', question);
  history.push({ role: 'user', content: question });

  input.value = '';
  send.disabled = true;
  send.textContent = '…';

  showLoading();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: history
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'No se pudo obtener una respuesta.');
    }

    const answer = data.answer || 'No recibí una respuesta.';

    history.push({
      role: 'assistant',
      content: answer
    });

    removeLoading();
    add('assistant', answer, data.sources || []);

  } catch (error) {
    history.pop();
    removeLoading();

    add(
      'assistant',
      'No pude generar tu respuesta todavía. 😕\n\n' +
      error.message +
      '\n\nComprueba la conexión con el servicio de IA.'
    );

  } finally {
    send.disabled = false;
    send.textContent = '↑';
    input.focus();
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  ask();
});

input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    ask();
  }
});

document.querySelectorAll('[data-prompt]').forEach(button => {
  button.addEventListener('click', () => {
    ask(button.dataset.prompt);
  });
});

document.querySelector('#newChat').addEventListener('click', () => {
  messages.innerHTML = '';
  messages.style.display = 'none';
  welcome.style.display = 'block';
  history.length = 0;
  input.value = '';
  input.focus();
});
