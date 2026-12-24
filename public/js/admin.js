const money = value => `Rs ${Number(value).toLocaleString('en-PK')}`;
async function api(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', headers: {'Content-Type':'application/json', ...(options.headers || {})}, ...options });
  const result = response.headers.get('content-type')?.includes('application/json') ? await response.json() : {};
  if (!response.ok) throw new Error(result.error || 'The request could not be completed.');
  return result;
}

const loginForm = document.querySelector('#login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const formData = new FormData(loginForm);
    const errorBox = document.querySelector('#login-error');
    errorBox.textContent = '';
    try {
      await api('/api/admin/login', { method:'POST', body:JSON.stringify({ username:formData.get('username'), password:formData.get('password') }) });
      location.href = '/admin/dashboard.html';
    } catch (error) { errorBox.textContent = error.message; }
  });
}

const dashboard = document.querySelector('.dashboard');
if (dashboard) {
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const statusOptions = ['Pending','Preparing','Ready','Completed','Cancelled'];
  const form = document.querySelector('#menu-form');
  const menuList = document.querySelector('#menu-list');
  const orderList = document.querySelector('#orders-list');
  let menuItems = [];

  async function loadContacts() {
    const list = document.querySelector('#contact-list');
    try {
      const messages = await api('/api/admin/contact');
      list.innerHTML = messages.length ? messages.map(message => `
        <article class="contact-row"><strong>${escapeHtml(message.name)}</strong>
        <p>${escapeHtml(message.message)}</p>
        <small class="muted">${new Date(message.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</small></article>
      `).join('') : '<p class="muted">No contact messages yet.</p>';
    } catch (error) { list.textContent = error.message; }
  }
  async function loadDashboard() {
    try {
      const [stats, orders] = await Promise.all([api('/api/admin/dashboard'), api('/api/admin/orders')]);
      document.querySelector('#stat-menu-items').textContent = stats.menuItems;
      document.querySelector('#stat-total-orders').textContent = stats.totalOrders;
      document.querySelector('#stat-orders').textContent = stats.totalOrdersToday;
      document.querySelector('#stat-pending').textContent = stats.pendingOrders;
      document.querySelector('#stat-completed').textContent = stats.completedOrders;
      document.querySelector('#stat-revenue').textContent = money(stats.revenueToday);
      orderList.innerHTML = orders.length ? orders.map(order => `
        <article class="order-card"><div><h3>Order #${order.id} · ${escapeHtml(order.customer_name)} · Table ${order.table_number}</h3>
          <p class="order-items">${order.items.map(item => `${escapeHtml(item.item_name)} × ${item.quantity} (${money(item.price * item.quantity)})`).join(' · ')}</p>
          ${order.special_instructions ? `<p>Note: ${escapeHtml(order.special_instructions)}</p>` : ''}
          <p class="order-time">${new Date(order.created_at.replace(' ', 'T') + 'Z').toLocaleString()}</p></div>
          <div class="order-actions"><strong>${money(order.total_amount)}</strong><select data-order-status="${order.id}" aria-label="Status for order ${order.id}">${statusOptions.map(status => `<option ${status === order.status ? 'selected' : ''}>${status}</option>`).join('')}</select></div></article>`).join('') : '<p class="muted">No orders yet. New orders will appear here.</p>';
      document.querySelector('#updated-at').textContent = `Updated ${new Date().toLocaleTimeString()}`;
      loadContacts();
    } catch (error) {
      if (error.message.includes('log in')) location.href = '/admin/login.html';
      else orderList.innerHTML = `<p class="form-message">${escapeHtml(error.message)}</p>`;
    }
  }
  async function loadMenu() {
    try {
      const [items, categories] = await Promise.all([api('/api/admin/menu'), api('/api/categories')]);
      menuItems = items;
      form.elements.categoryId.innerHTML = categories.map(category => `<option value="${category.id}">${escapeHtml(category.name)}</option>`).join('');
      menuList.innerHTML = items.length ? items.map(item => `<article class="menu-admin-row"><img src="${escapeHtml(item.image)}" alt=""><div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.category_name)} · ${money(item.price)} · ${item.is_available ? 'Available' : 'Unavailable'}</small></div><div class="menu-row-actions"><button data-edit="${item.id}">Edit</button><button data-delete="${item.id}">Delete</button></div></article>`).join('') : '<p class="muted">No dishes yet.</p>';
    } catch (error) { menuList.innerHTML = `<p class="form-message">${escapeHtml(error.message)}</p>`; }
  }
  function resetForm() {
    form.reset();
    form.elements.id.value = '';
    form.elements.isAvailable.checked = true;
    document.querySelector('#menu-form-message').textContent = '';
    form.hidden = true;
  }
  document.querySelector('#new-item').addEventListener('click', () => {
    resetForm(); form.hidden = false; form.scrollIntoView({behavior:'smooth', block:'center'});
  });
  document.querySelector('#cancel-edit').addEventListener('click', resetForm);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form);
    const id = data.get('id');
    const item = { name:data.get('name'), description:data.get('description'), price:Number(data.get('price')),
      image:data.get('image'), categoryId:Number(data.get('categoryId')), isAvailable:data.get('isAvailable') === 'on' };
    try {
      await api(id ? `/api/admin/menu/${id}` : '/api/admin/menu', { method:id ? 'PUT':'POST', body:JSON.stringify(item) });
      resetForm(); await loadMenu();
    } catch (error) { document.querySelector('#menu-form-message').textContent = error.message; }
  });
  menuList.addEventListener('click', async event => {
    const edit = event.target.closest('[data-edit]');
    const remove = event.target.closest('[data-delete]');
    if (edit) {
      const item = menuItems.find(entry => entry.id === Number(edit.dataset.edit));
      form.elements.id.value = item.id; form.elements.name.value = item.name;
      form.elements.description.value = item.description; form.elements.price.value = item.price;
      form.elements.image.value = item.image; form.elements.categoryId.value = item.category_id;
      form.elements.isAvailable.checked = Boolean(item.is_available); form.hidden = false;
      form.scrollIntoView({behavior:'smooth', block:'center'});
    }
    if (remove && confirm('Delete this menu item? Previous orders keep their saved item details.')) {
      try { await api(`/api/admin/menu/${remove.dataset.delete}`, {method:'DELETE'}); await loadMenu(); }
      catch (error) { alert(error.message); }
    }
  });
  orderList.addEventListener('change', async event => {
    const select = event.target.closest('[data-order-status]');
    if (!select) return;
    try { await api(`/api/admin/orders/${select.dataset.orderStatus}/status`, {method:'PATCH', body:JSON.stringify({status:select.value})}); await loadDashboard(); }
    catch (error) { alert(error.message); await loadDashboard(); }
  });
  document.querySelector('#logout').addEventListener('click', async () => {
    try { await api('/api/admin/logout', {method:'POST'}); location.href = '/admin/login.html'; }
    catch (error) { alert(error.message); }
  });
  async function setupQr() {
    const {ip, port} = await api('/api/admin/network');
    document.querySelector('#menu-url').value = `http://${ip}:${port}`;
  }
  document.querySelector('#make-qr').addEventListener('click', async () => {
    const message = document.querySelector('#qr-message');
    const url = document.querySelector('#menu-url').value.trim();
    message.textContent = '';
    try {
      const response = await fetch(`/api/admin/qr?url=${encodeURIComponent(url)}`);
      if (!response.ok) { const result = await response.json(); throw new Error(result.error); }
      const imageUrl = URL.createObjectURL(await response.blob());
      document.querySelector('#qr-image').src = imageUrl;
      document.querySelector('#download-qr').href = imageUrl;
      document.querySelector('#qr-result').hidden = false;
    } catch (error) { message.textContent = error.message; }
  });
  loadDashboard(); loadMenu(); setupQr().catch(() => {});
  setInterval(loadDashboard, 8000);
}
