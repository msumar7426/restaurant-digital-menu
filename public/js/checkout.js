const CART_KEY = 'juniper-house-cart';
const money = value => `Rs ${Number(value).toLocaleString('en-PK')}`;
const form = document.querySelector('#checkout-form');
const message = document.querySelector('#checkout-error');
const submitButton = form.querySelector('button[type="submit"]');
submitButton.disabled = true;
let cart = [];
try {
  const guest = JSON.parse(localStorage.getItem('smoke-flame-guest') || 'null');
  if (guest) {
    form.elements.customerName.value = guest.name;
    form.elements.tableNumber.value = guest.table;
  }
} catch { /* Continue with an empty form if saved details cannot be read. */ }
function showSummary(menu) {
  const lines = cart.map(line => {
    const item = menu.find(entry => entry.id === line.id);
    return item ? `<div class="summary-row"><span>${item.name} × ${line.quantity}</span><strong>${money(item.price * line.quantity)}</strong></div>` : '';
  }).join('');
  document.querySelector('#checkout-summary').innerHTML = lines;
  document.querySelector('#checkout-total').textContent = money(cart.reduce((sum, line) => sum + (menu.find(item => item.id === line.id)?.price || 0) * line.quantity, 0));
}
async function loadSummary() {
  try {
    cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    if (!cart.length) { location.href = '/cart.html'; return; }
    const response = await fetch('/api/menu');
    if (!response.ok) throw new Error('Menu unavailable');
    const menu = await response.json();
    if (cart.some(line => !menu.some(item => item.id === line.id))) {
      location.href = '/cart.html';
      return;
    }
    showSummary(menu);
    submitButton.disabled = false;
  } catch { message.textContent = 'Could not load your order summary. Please return to your bag.'; }
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  message.textContent = '';
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  const formData = new FormData(form);
  try {
    const response = await fetch('/api/orders', { method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ customerName: formData.get('customerName'), tableNumber: Number(formData.get('tableNumber')),
        specialInstructions: formData.get('specialInstructions'), items: cart }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Your order could not be placed.');
    localStorage.removeItem(CART_KEY);
    localStorage.setItem('juniper-house-last-order', String(result.orderId));
    location.href = `/tracking.html?id=${result.orderId}`;
  } catch (error) { message.textContent = error.message; button.disabled = false; }
});
loadSummary();
