import './app.js';

const env = document.querySelector('meta[name="app-env"]')?.content;
if (env === 'production' && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The first install claims the page without replacing an older build.
    if (!hadController) return;
    // A new worker means new JS. The case is saved after every action, so a
    // reload loses no progress and cannot leave the page running old code.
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

  // Installed PWAs can stay open across a deploy. Re-check when the app is
  // brought back to the foreground instead of waiting for a navigation.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => {});
  });
}
