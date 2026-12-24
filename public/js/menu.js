const CART_KEY = 'juniper-house-cart';
let menuItems = [];
let selectedCategory = 'all';
const grid = document.querySelector('#menu-grid');

function readCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); }
  catch { return []; }
}
function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  document.querySelector('#cart-count').textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
}
function money(value) { return `Rs ${Number(value).toLocaleString('en-PK')}`; }
function renderMenu() {
  const search = document.querySelector('#search').value.trim().toLowerCase();
  const visible = menuItems.filter(item =>
    (selectedCategory === 'all' || item.category_id === Number(selectedCategory)) &&
    `${item.name} ${item.description} ${item.category_name}`.toLowerCase().includes(search));
  grid.innerHTML = visible.length ? visible.map(item => `
    <article class="menu-card"><img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" loading="lazy">
      <div class="menu-info"><span class="menu-category">${escapeHtml(item.category_name)}</span><h3>${escapeHtml(item.name)}</h3>
      <p>${escapeHtml(item.description)}</p><div class="menu-bottom"><span class="price">${money(item.price)}</span><button class="add-button" data-add="${item.id}">Add to bag</button></div></div></article>`).join('')
    : '<p class="empty-state">No dishes found. Try another search.</p>';
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
async function loadMenu() {
  try {
    const [categoryResponse, menuResponse] = await Promise.all([fetch('/api/categories'), fetch('/api/menu')]);
    if (!categoryResponse.ok || !menuResponse.ok) throw new Error('Menu could not be loaded.');
    const [categories, items] = await Promise.all([categoryResponse.json(), menuResponse.json()]);
    menuItems = items;
    const categoryList = document.querySelector('#categories');
    categoryList.insertAdjacentHTML('beforeend', categories.map(category => `<button class="category-chip" data-category="${category.id}">${escapeHtml(category.name)}</button>`).join(''));
    renderMenu();
  } catch (error) { grid.innerHTML = `<p class="empty-state">${error.message} Please refresh the page.</p>`; }
}
document.querySelector('#search').addEventListener('input', renderMenu);
document.querySelector('#categories').addEventListener('click', event => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  selectedCategory = button.dataset.category;
  document.querySelectorAll('.category-chip').forEach(chip => chip.classList.toggle('active', chip === button));
  renderMenu();
});
grid.addEventListener('click', event => {
  const button = event.target.closest('[data-add]');
  if (!button) return;
  const item = menuItems.find(menuItem => menuItem.id === Number(button.dataset.add));
  const cart = readCart();
  const existing = cart.find(cartItem => cartItem.id === item.id);
  if (existing && existing.quantity >= 20) {
    button.textContent = 'Limit reached';
    setTimeout(() => { if (button.isConnected) button.textContent = 'Add to bag'; }, 1200);
    return;
  }
  if (existing) existing.quantity += 1;
  else cart.push({ id: item.id, quantity: 1 });
  saveCart(cart);
  button.textContent = 'Added';
  setTimeout(() => { if (button.isConnected) button.textContent = 'Add to bag'; }, 900);
});
saveCart(readCart());
loadMenu();

const menuShare = document.querySelector('#share-menu');
document.querySelector('a[href="#share-menu"]').addEventListener('click', () => { menuShare.open = true; });
menuShare.addEventListener('toggle', async () => {
  if (!menuShare.open || menuShare.dataset.loaded) return;
  const message = document.querySelector('#menu-qr-message');
  try {
    const response = await fetch('/api/menu-share');
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not create the QR code.');
    const image = document.querySelector('#menu-qr-image');
    const download = document.querySelector('#download-menu-qr');
    image.src = result.qr;
    image.hidden = false;
    download.href = result.qr;
    download.hidden = false;
    message.textContent = result.url;
    menuShare.dataset.loaded = 'true';
  } catch (error) { message.textContent = error.message; }
});
