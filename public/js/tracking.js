const params = new URLSearchParams(location.search);
const orderId = params.get('id') || localStorage.getItem('juniper-house-last-order');
const money = value => `Rs ${Number(value).toLocaleString('en-PK')}`;
async function refreshOrder() {
  if (!orderId) { document.querySelector('#order-status').textContent = 'No order selected'; return; }
  try {
    const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}`);
    const order = await response.json();
    if (!response.ok) throw new Error(order.error);
    document.querySelector('#order-number').textContent = `#${order.id}`;
    document.querySelector('#order-status').textContent = order.status;
    document.querySelector('#tracking-total').textContent = money(order.total_amount);
    document.querySelector('#tracking-items').innerHTML = order.items.map(item => `<div class="summary-row"><span>${item.item_name} × ${item.quantity}</span><strong>${money(item.price * item.quantity)}</strong></div>`).join('');
  } catch (error) { document.querySelector('#order-status').textContent = error.message; }
}
document.querySelector('#refresh-status').addEventListener('click', refreshOrder);
refreshOrder();
setInterval(refreshOrder, 15000);
