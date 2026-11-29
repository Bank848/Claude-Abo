// The two hook lanes are plain HTML. This only replays them; with reduced motion nothing moves, so
// the button is hidden by page.css.
function mount(doc) {
  const button = doc.getElementById('probe-run');
  const lanes = doc.getElementById('lanes');
  button.hidden = false;
  button.addEventListener('click', () => {
    lanes.classList.remove('replaying');
    void lanes.offsetWidth; // restart the animation
    lanes.classList.add('replaying');
  });
}

if (typeof document !== 'undefined' && document.getElementById('probe-run')) mount(document);
