// Show a local placeholder if a menu photo cannot be loaded.
document.addEventListener('error', event => {
  const image = event.target;
  if (image instanceof HTMLImageElement && !image.dataset.fallback) {
    image.dataset.fallback = 'true';
    image.src = '/images/dish-placeholder.svg';
  }
}, true);
