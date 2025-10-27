(function () {
  const root = document.getElementById('chartToggle');
  const text = root.querySelector('.label .text');

  // initial state (optional: persist with localStorage if you want)
  let enabled = false;

  const setState = (on) => {
    enabled = !!on;
    root.setAttribute('aria-checked', String(enabled));
    text.textContent = enabled ? 'Chart Mode On' : 'Chart Mode Off';
    // emoji swap (aria-hidden so screen readers don't read it twice)
    root.querySelector('.label span[aria-hidden="true"]').textContent = enabled ? '📈' : '📊';

    // notify parent (dashboard) if inside an <iframe>
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'chartmode-toggle', enabled }, '*');
    }
  };

  // click & keyboard
  const toggle = () => setState(!enabled);
  root.addEventListener('click', toggle);
  root.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      toggle();
    }
  });

  // allow parent to set initial state via message (optional)
  window.addEventListener('message', (e) => {
    if (e?.data?.type === 'chartmode-set') setState(!!e.data.enabled);
  });

  // start off
  setState(false);
})();
