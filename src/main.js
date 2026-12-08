import './app.js';

const env = document.querySelector('meta[name="app-env"]')?.content;
if (env === 'production' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('Service worker not registered.', error);
  });
}
