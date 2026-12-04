'use strict';

const app = document.querySelector('#app');
const TOTAL = 10;
const TRAITS = ['serverless', 'architect', 'data', 'explorer'];
const TYPES = {
  serverless: ['The Serverless Explorer', 'You love shipping ideas while AWS handles more of the infrastructure.'],
  architect: ['The Architecture Artisan', 'You enjoy shaping systems and choosing the right building blocks.'],
  data: ['The Data Whisperer', 'You like turning data into useful insights and resilient applications.'],
  explorer: ['The Curious Experimenter', 'You’re drawn to new tools, ideas, and unexpected possibilities.'],
};

let questions = [];
let answers = [];
let current = 0;
let run = 0;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, label, action) {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function primary(label, action) {
  const node = button('primary-button', label, action);
  const arrow = el('span', 'arrow', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  node.append(arrow);
  return node;
}

function show(node, focus = false) {
  app.replaceChildren(node);
  if (focus) {
    const heading = node.querySelector('h1, h2');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function startScreen() {
  ++run;
  const view = el('section', 'view intro-view');
  const intro = el('div', 'intro');
  intro.append(el('div', 'eyebrow', 'THE BUILDER PERSONALITY TEST'));
  const title = el('h1');
  title.append('What kind of ', el('em', '', 'builder'), ' are you?');
  intro.append(title, el('p', 'intro-copy', 'Ten choices. One builder personality. Pick the AWS services that speak to you and discover your cloud-building style.'));
  const actions = el('div', 'intro-actions');
  actions.append(primary('Find your builder type', begin), el('span', 'intro-hint', '10 quick picks  ·  About 1 minute'));
  const note = el('div', 'intro-note');
  note.append(el('span', 'note-symbol', '✳'), el('span', '', 'No wrong answers. Just your builder instincts.'));
  intro.append(actions, note);
  const decoration = el('div', 'intro-grid', '✳');
  decoration.setAttribute('aria-hidden', 'true');
  view.append(intro, decoration);
  show(view);
}

function loading(title, copy) {
  const view = el('section', 'view loading-view');
  const spinner = el('div', 'loader');
  spinner.setAttribute('aria-hidden', 'true');
  view.append(spinner, el('div', 'eyebrow', 'JUST A MOMENT'), el('h2', 'status-title', title), el('p', 'status-copy', copy));
  show(view, true);
}

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function validQuestions(data) {
  if (!Array.isArray(data) || data.length < TOTAL) return false;
  const ids = new Set();
  return data.every(q => {
    if (!q || typeof q.id !== 'string' || !q.id || ids.has(q.id) || typeof q.category !== 'string' || !q.category || typeof q.prompt !== 'string' || !q.prompt || !Array.isArray(q.options) || q.options.length !== 2) return false;
    ids.add(q.id);
    const optionIds = new Set();
    return q.options.every(o => {
      if (!o || typeof o.id !== 'string' || !o.id || optionIds.has(o.id) || typeof o.name !== 'string' || !o.name || typeof o.description !== 'string' || !o.description || !TRAITS.includes(o.trait)) return false;
      optionIds.add(o.id);
      return true;
    });
  });
}

function chooseQuestions(data) {
  const pool = shuffled(data);
  const selected = [];
  const seenCategories = new Set();
  for (const q of pool) {
    if (!seenCategories.has(q.category)) { selected.push(q); seenCategories.add(q.category); }
    if (selected.length === TOTAL) break;
  }
  if (selected.length < TOTAL) {
    const selectedIds = new Set(selected.map(q => q.id));
    for (const q of pool) {
      if (!selectedIds.has(q.id)) selected.push(q);
      if (selected.length === TOTAL) break;
    }
  }
  return shuffled(selected);
}

async function begin() {
  const thisRun = ++run;
  loading('Finding your matchups.', 'Getting your questions ready.');
  try {
    const response = await fetch('/api/questions');
    if (!response.ok) throw new Error('questions unavailable');
    const data = await response.json();
    if (!validQuestions(data)) throw new Error('invalid questions');
    if (thisRun !== run) return;
    questions = chooseQuestions(data);
    answers = Array(TOTAL).fill(null);
    current = 0;
    renderQuestion();
  } catch {
    if (thisRun !== run) return;
    const view = el('section', 'view error-view');
    view.append(el('div', 'eyebrow', 'A SMALL DETOUR'), el('h2', 'status-title', 'Couldn’t load the questions.'), el('p', 'status-copy', 'Please check your connection and give it another try.'), primary('Try again', begin));
    show(view, true);
  }
}

function renderQuestion() {
  const question = questions[current];
  const view = el('section', 'view quiz');
  const top = el('div', 'quiz-top');
  const label = el('div', 'progress-label');
  label.append(el('strong', '', 'YOUR BUILDER JOURNEY'), '  /  MAKE YOUR PICK');
  const count = el('div', 'progress-count');
  count.append(el('strong', '', String(current + 1).padStart(2, '0')), ` / ${TOTAL}`);
  top.append(label, count);
  const track = el('div', 'progress-track');
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', 'Question progress');
  track.setAttribute('aria-valuemin', '1');
  track.setAttribute('aria-valuemax', String(TOTAL));
  track.setAttribute('aria-valuenow', String(current + 1));
  const fill = el('div', 'progress-fill');
  fill.style.width = `${(current + 1) * 10}%`;
  track.append(fill);
  const heading = el('div', 'question-heading');
  heading.append(el('div', 'eyebrow', question.category.toUpperCase()), el('h1', 'question-title', question.prompt), el('p', 'question-subtitle', 'Go with your gut. Which one feels more like you?'));
  const options = el('div', 'options');
  question.options.forEach((option, index) => {
    const card = button('option', '', () => {
      answers[current] = option;
      if (current < TOTAL - 1) { current++; renderQuestion(); } else { diagnose(); }
    });
    const cardTop = el('div', 'option-top');
    const placeholder = el('span', 'option-icon-placeholder', option.name.charAt(0));
    placeholder.setAttribute('aria-hidden', 'true');
    if (typeof option.icon === 'string' && option.icon.startsWith('/icons/')) {
      const image = el('img', 'option-icon');
      image.src = option.icon;
      image.alt = '';
      image.addEventListener('error', () => image.replaceWith(placeholder), { once: true });
      cardTop.append(image);
    } else { cardTop.append(placeholder); }
    cardTop.append(el('span', 'option-number', `0${index + 1}`));
    const arrow = el('span', 'option-arrow', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    card.append(cardTop, el('span', 'option-name', option.name), el('span', 'option-description', option.description), arrow);
    options.append(card);
  });
  const controls = el('div', 'quiz-controls');
  const back = button('back-button', '←  PREVIOUS QUESTION', () => { if (current > 0) { current--; renderQuestion(); } });
  back.disabled = current === 0;
  controls.append(back, el('span', 'micro', 'PICK THE ONE YOU PREFER'));
  view.append(top, track, heading, options, controls);
  show(view, true);
}

async function diagnose() {
  const thisRun = ++run;
  loading('Putting the pieces together.', 'Your builder personality is taking shape.');
  let description = null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch('/api/diagnosis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ services: answers.map(answer => answer.name) }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('diagnosis unavailable');
    const data = await response.json();
    if (typeof data.description !== 'string' || !data.description.trim()) throw new Error('invalid diagnosis');
    description = data.description.trim();
  } catch {
    // A deterministic local result keeps the experience working without AI.
  } finally {
    clearTimeout(timer);
  }
  if (thisRun === run) renderResult(description);
}

function renderResult(aiDescription) {
  const scores = Object.fromEntries(TRAITS.map(trait => [trait, 0]));
  for (const answer of answers) scores[answer.trait]++;
  const best = TRAITS.reduce((winner, trait) => scores[trait] > scores[winner] ? trait : winner, TRAITS[0]);
  const [title, fallback] = TYPES[best];
  const view = el('section', 'view result-view');
  const head = el('div', 'result-head');
  const text = el('div');
  text.append(el('div', 'eyebrow', 'YOUR BUILDER TYPE IS IN'), el('h1', 'result-title', aiDescription ? 'Your builder personality' : title), el('p', 'result-description', aiDescription || fallback));
  const stamp = el('div', 'result-stamp', 'CERTIFIED\nBUILDER ✳');
  stamp.style.whiteSpace = 'pre-line';
  stamp.setAttribute('aria-hidden', 'true');
  head.append(text, stamp);
  const choicesHead = el('div', 'choices-header');
  choicesHead.append(el('h3', '', 'YOUR PICKS'), el('span', '', '10 choices, all you'));
  const list = el('ol', 'choice-list');
  answers.forEach(answer => list.append(el('li', '', answer.name)));
  const actions = el('div', 'result-actions');
  actions.append(primary('Play again', begin), el('span', 'result-note', 'Just for fun. Every builder is different.'));
  view.append(head, choicesHead, list, actions);
  show(view, true);
}

startScreen();
