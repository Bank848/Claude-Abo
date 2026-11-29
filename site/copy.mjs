// Copy buttons: <button class="copy" data-copy="ID"> copies the text of the element with that id.

export async function copyText(text, clipboard) {
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function mount(doc) {
  const live = doc.getElementById('copy-live');
  for (const button of doc.querySelectorAll('[data-copy]')) {
    const label = button.querySelector('.lbl');
    let timer = null;
    button.addEventListener('click', async () => {
      const ok = await copyText(doc.getElementById(button.dataset.copy).textContent, navigator.clipboard);
      label.textContent = ok ? 'Copied' : 'Select it';
      button.toggleAttribute('data-done', ok);
      live.textContent = ok ? 'Command copied' : 'Copy failed. Select the command and copy it.';
      clearTimeout(timer);
      timer = setTimeout(() => {
        label.textContent = 'Copy';
        button.removeAttribute('data-done');
        live.textContent = '';
      }, 2000);
    });
  }
}

if (typeof document !== 'undefined') mount(document);
