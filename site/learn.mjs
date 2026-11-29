// "Mark as done" for the lesson pages, which the build renders in full. The list of done lessons
// stays in this browser only; the pages work the same when storage is blocked.

const STORE = 'abo-learn-done';

export function readDone(storage) {
  try {
    const list = JSON.parse(storage.getItem(STORE) ?? '[]');
    return new Set(Array.isArray(list) ? list : []);
  } catch { return new Set(); }
}

// Returns whether the lesson is done after the change.
export function toggleDone(storage, id) {
  const done = readDone(storage);
  if (!done.delete(id)) done.add(id);
  try { storage.setItem(STORE, JSON.stringify([...done])); } catch { /* not remembered */ }
  return done.has(id);
}

function mount(doc) {
  let storage;
  try { storage = window.localStorage; } catch { storage = undefined; }
  const done = readDone(storage);
  const button = doc.getElementById('done');
  if (button) {
    const id = button.getAttribute('data-lesson');
    const label = (isDone) => { button.textContent = isDone ? 'Mark as not done' : 'Mark as done'; };
    label(done.has(id));
    let state = done.has(id);
    button.addEventListener('click', () => {
      const stored = toggleDone(storage, id);
      // Without storage every read is empty, so the button keeps its own state.
      state = storage ? stored : !state;
      label(state);
    });
  }
  // The lesson track on the main page.
  for (const stop of doc.querySelectorAll('.stop[data-lesson]')) {
    if (!done.has(stop.getAttribute('data-lesson'))) continue;
    const mark = doc.createElement('span');
    mark.className = 'lesson-done';
    mark.textContent = ', done';
    stop.querySelector('.mn').append(mark);
  }
}

if (typeof document !== 'undefined') mount(document);
