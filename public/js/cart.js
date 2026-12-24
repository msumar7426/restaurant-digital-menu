const CART_KEY = 'juniper-house-cart';
const readCart = () => { try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; } };
const money = value => `Rs ${Number(value).toLocaleString('en-PK')}`;
let menu = [];
const container = document.querySelector('#cart-items');
function render() {
  const cart = readCart();
  const rows = cart.map(line => {
    const item = menu.find(menuItem => menuItem.id === line.id);
    if (!item) return '';
    return `<article class="cart-row"><img src="${escapeHtml(item.image)}" alt=""><div><h3>${escapeHtml(item.name)}</h3><p>${money(item.price)} each</p><div class="quantity-controls"><button aria-label="Decrease quantity" data-action="decrease" data-id="${item.id}">−</button><span>${line.quantity}</span><button aria-label="Increase quantity" data-action="increase" data-id="${item.id}">+</button><button class="remove-button" data-action="remove" data-id="${item.id}">Remove</button></div></div><span class="row-price">${money(item.price * line.quantity)}</span></article>`;
  }).join('');
  container.innerHTML = rows || '<p class="empty-state">Your bag is empty. Choose something delicious from the menu.</p>';
  const total = cart.reduce((sum, line) => sum + (menu.find(item => item.id === line.id)?.price || 0) * line.quantity, 0);
  document.querySelector('#cart-total').textContent = money(total);
  document.querySelector('#checkout-link').hidden = cart.length === 0;
  const cartCount = document.querySelector('#cart-count');
  if (cartCount) cartCount.textContent = cart.reduce((sum, line) => sum + line.quantity, 0);
}
container.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const cart = readCart();
  const line = cart.find(item => item.id === Number(button.dataset.id));
  if (button.dataset.action === 'remove') localStorage.setItem(CART_KEY, JSON.stringify(cart.filter(item => item !== line)));
  else if (line) {
    if (button.dataset.action === 'increase' && line.quantity >= 20) {
      document.querySelector('#bag-notice').textContent = 'You can order up to 20 of each dish.';
      return;
    }
    line.quantity += button.dataset.action === 'increase' ? 1 : -1;
    localStorage.setItem(CART_KEY, JSON.stringify(cart.filter(item => item.quantity > 0)));
  }
  render();
});
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
fetch('/api/menu').then(response => {
  if (!response.ok) throw new Error('Menu unavailable');
  return response.json();
}).then(items => {
  menu = items;
  const cart = readCart();
  const available = cart.filter(line => menu.some(item => item.id === line.id));
  if (available.length !== cart.length) {
    localStorage.setItem(CART_KEY, JSON.stringify(available));
    document.querySelector('#bag-notice').textContent = 'A dish became unavailable and was removed from your bag. Please review your order.';
  }
  render();
})
  .catch(() => { container.innerHTML = '<p class="empty-state">Could not load the menu. Please refresh.</p>'; });
