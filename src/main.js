import './app.js';

const env = document.querySelector('meta[name="app-env"]')?.content;
if (env === 'production' && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The first install claims the page without replacing an older build.
    if (!hadController) return;
    // Never restart a case mid-play; the next navigation gets the new build.
    if (!document.getElementById('game-screen')?.hidden) return;
    const key = 'closing-argument.sw-reload';
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch (error) {}
    location.reload();
  });

  navigator.serviceWorker
    .register('./sw.js')
    .then((registration) => registration.update())
    .catch((error) => {
      console.warn('Service worker not registered.', error);
    });
}
