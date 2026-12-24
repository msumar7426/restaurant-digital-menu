const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const os = require('os');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
app.use(express.json({ limit: '100kb' }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-this-demo-session-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 }
}));

function requireAdmin(req, res, next) {
  if (!req.session.adminId) return res.status(401).json({ error: 'Please log in as the administrator.' });
  next();
}

app.get('/admin/dashboard.html', (req, res) => {
  if (!req.session.adminId) return res.redirect('/admin/login.html');
  res.sendFile(path.join(__dirname, 'public', 'admin', 'dashboard.html'));
});
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/contact', (req, res) => {
  const { name, message } = req.body || {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80 ||
      typeof message !== 'string' || !message.trim() || message.trim().length > 1000) {
    return res.status(400).json({ error: 'Enter your name and a message of up to 1,000 characters.' });
  }
  db.prepare('INSERT INTO contact_messages (name, message) VALUES (?, ?)').run(name.trim(), message.trim());
  res.status(201).json({ message: 'Your message has been sent to the restaurant team.' });
});

app.get('/api/admin/contact', requireAdmin, (req, res) => {
  res.json(db.prepare('SELECT id, name, message, created_at FROM contact_messages ORDER BY id DESC').all());
});

app.get('/api/categories', (req, res) => {
  res.json(db.prepare('SELECT id, name FROM categories ORDER BY id').all());
});
app.get('/api/menu', (req, res) => {
  const items = db.prepare(`SELECT m.id, m.name, m.description, m.price, m.image,
      m.category_id, c.name AS category_name, m.is_available
    FROM menu_items m JOIN categories c ON c.id = m.category_id
    WHERE m.is_available = 1 ORDER BY m.id`).all();
  res.json(items);
});
app.get('/api/menu/:id', (req, res) => {
  const item = db.prepare(`SELECT m.id, m.name, m.description, m.price, m.image,
    m.category_id, c.name AS category_name, m.is_available FROM menu_items m
    JOIN categories c ON c.id = m.category_id WHERE m.id = ? AND m.is_available = 1`).get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Menu item not found.' });
  res.json(item);
});

app.post('/api/orders', (req, res) => {
  const { customerName, tableNumber, specialInstructions = '', items } = req.body;
  if (typeof customerName !== 'string' || !customerName.trim() || customerName.trim().length > 80) {
    return res.status(400).json({ error: 'Enter a customer name of 1 to 80 characters.' });
  }
  if (!Number.isInteger(Number(tableNumber)) || Number(tableNumber) < 1 || Number(tableNumber) > 999) {
    return res.status(400).json({ error: 'Enter a valid table number.' });
  }
  if (!Array.isArray(items) || !items.length || items.length > 30) {
    return res.status(400).json({ error: 'Your cart is empty or contains too many different items.' });
  }
  if (typeof specialInstructions !== 'string' || specialInstructions.length > 500) {
    return res.status(400).json({ error: 'Special instructions must be 500 characters or fewer.' });
  }
  const quantities = new Map();
  for (const item of items) {
    const id = Number(item.id);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return res.status(400).json({ error: 'Each item needs a valid ID and quantity from 1 to 20.' });
    }
    quantities.set(id, (quantities.get(id) || 0) + quantity);
  }
  if ([...quantities.values()].some(quantity => quantity > 20)) {
    return res.status(400).json({ error: 'An item quantity cannot exceed 20.' });
  }

  try {
    const createOrder = db.transaction(() => {
      let total = 0;
      const selectedItems = [];
      for (const [id, quantity] of quantities) {
        const menuItem = db.prepare('SELECT id, name, price FROM menu_items WHERE id = ? AND is_available = 1').get(id);
        if (!menuItem) throw new Error('One of the selected items is no longer available. Refresh the menu and try again.');
        total += menuItem.price * quantity;
        selectedItems.push({ ...menuItem, quantity });
      }
      const order = db.prepare(`INSERT INTO orders
        (customer_name, table_number, total_amount, special_instructions) VALUES (?, ?, ?, ?)`)
        .run(customerName.trim(), Number(tableNumber), total, specialInstructions.trim());
      const addOrderItem = db.prepare(`INSERT INTO order_items
        (order_id, menu_item_id, item_name, quantity, price) VALUES (?, ?, ?, ?, ?)`);
      for (const item of selectedItems) {
        addOrderItem.run(order.lastInsertRowid, item.id, item.name, item.quantity, item.price);
      }
      return Number(order.lastInsertRowid);
    });
    res.status(201).json({ orderId: createOrder(), message: 'Order placed successfully.' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/orders/:id', (req, res) => {
  const order = db.prepare(`SELECT id, customer_name, table_number, total_amount,
    special_instructions, status, created_at FROM orders WHERE id = ?`).get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  order.items = db.prepare(`SELECT item_name, quantity, price FROM order_items
    WHERE order_id = ? ORDER BY id`).all(order.id);
  res.json(order);
});

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Enter your username and password.' });
  }
  const admin = db.prepare('SELECT id, username, password FROM admins WHERE username = ?').get(username.trim());
  if (!admin || !bcrypt.compareSync(password, admin.password)) {
    return res.status(401).json({ error: 'Username or password is incorrect.' });
  }
  req.session.adminId = admin.id;
  res.json({ message: 'Logged in.' });
});
app.post('/api/admin/logout', requireAdmin, (req, res) => {
  req.session.destroy(() => res.json({ message: 'Logged out.' }));
});
app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  res.json(db.prepare(`SELECT
    (SELECT COUNT(*) FROM menu_items) AS menuItems,
    COUNT(*) AS totalOrders,
    COUNT(CASE WHEN date(created_at, 'localtime') = date('now', 'localtime') THEN 1 END) AS totalOrdersToday,
    COUNT(CASE WHEN status = 'Pending' THEN 1 END) AS pendingOrders,
    COUNT(CASE WHEN status = 'Completed' THEN 1 END) AS completedOrders,
    COALESCE(SUM(CASE WHEN date(created_at, 'localtime') = date('now', 'localtime') AND status != 'Cancelled' THEN total_amount ELSE 0 END), 0) AS revenueToday
    FROM orders`).get());
});
app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const orders = db.prepare(`SELECT id, customer_name, table_number, total_amount,
    special_instructions, status, created_at FROM orders ORDER BY id DESC LIMIT 100`).all();
  const getItems = db.prepare('SELECT item_name, quantity, price FROM order_items WHERE order_id = ? ORDER BY id');
  res.json(orders.map(order => ({ ...order, items: getItems.all(order.id) })));
});
app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const statuses = ['Pending', 'Preparing', 'Ready', 'Completed', 'Cancelled'];
  if (!statuses.includes(req.body.status)) return res.status(400).json({ error: 'Choose a valid order status.' });
  const result = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(req.body.status, req.params.id);
  if (!result.changes) return res.status(404).json({ error: 'Order not found.' });
  res.json({ message: 'Order status updated.' });
});

function validMenuItem(body) {
  const { name, description, image, price, categoryId, isAvailable } = body;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) return 'Item name is required (up to 100 characters).';
  if (typeof description !== 'string' || description.length > 500) return 'Description must be 500 characters or fewer.';
  if (typeof image !== 'string' || !(/^(https?:\/\/|\/images\/)/i.test(image))) return 'Enter an image URL or a path starting with /images/.';
  if (!Number.isFinite(Number(price)) || Number(price) <= 0 || Number(price) > 1000000) return 'Enter a valid price greater than 0.';
  if (!Number.isInteger(Number(categoryId)) || !db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId)) return 'Choose a valid category.';
  if (![0, 1, false, true].includes(isAvailable)) return 'Availability value is invalid.';
  return null;
}
app.get('/api/admin/menu', requireAdmin, (req, res) => {
  res.json(db.prepare(`SELECT m.id, m.name, m.description, m.price, m.image, m.category_id,
    m.is_available, c.name AS category_name FROM menu_items m JOIN categories c ON c.id = m.category_id ORDER BY m.id`).all());
});
app.post('/api/admin/menu', requireAdmin, (req, res) => {
  const error = validMenuItem(req.body);
  if (error) return res.status(400).json({ error });
  const { name, description, image, price, categoryId, isAvailable } = req.body;
  const result = db.prepare(`INSERT INTO menu_items (name, description, price, image, category_id, is_available)
    VALUES (?, ?, ?, ?, ?, ?)`).run(name.trim(), description.trim(), Number(price), image.trim(), Number(categoryId), Number(Boolean(isAvailable)));
  res.status(201).json({ id: Number(result.lastInsertRowid), message: 'Menu item added.' });
});
app.put('/api/admin/menu/:id', requireAdmin, (req, res) => {
  const error = validMenuItem(req.body);
  if (error) return res.status(400).json({ error });
  const { name, description, image, price, categoryId, isAvailable } = req.body;
  const result = db.prepare(`UPDATE menu_items SET name = ?, description = ?, price = ?, image = ?, category_id = ?, is_available = ? WHERE id = ?`)
    .run(name.trim(), description.trim(), Number(price), image.trim(), Number(categoryId), Number(Boolean(isAvailable)), req.params.id);
  if (!result.changes) return res.status(404).json({ error: 'Menu item not found.' });
  res.json({ message: 'Menu item updated.' });
});
app.delete('/api/admin/menu/:id', requireAdmin, (req, res) => {
  const result = db.prepare('DELETE FROM menu_items WHERE id = ?').run(req.params.id);
  if (!result.changes) return res.status(404).json({ error: 'Menu item not found.' });
  res.json({ message: 'Menu item deleted.' });
});

function localIpAddress() {
  const interfaces = os.networkInterfaces();
  const wifi = (interfaces.en0 || []).find(address => address.family === 'IPv4' && !address.internal);
  if (wifi) return wifi.address;
  for (const addresses of Object.values(interfaces)) {
    for (const address of addresses || []) {
      if (address.family === 'IPv4' && !address.internal) return address.address;
    }
  }
  return '127.0.0.1';
}
app.get('/api/menu-share', async (req, res) => {
  const ip = localIpAddress();
  if (ip === '127.0.0.1') return res.status(503).json({ error: 'Connect this computer to Wi-Fi to share the menu.' });
  const url = `http://${ip}:${PORT}/`;
  const qr = await QRCode.toDataURL(url, { width: 400, margin: 2 });
  res.json({ url, qr });
});
app.get('/api/admin/network', requireAdmin, (req, res) => {
  res.json({ ip: localIpAddress(), port: PORT });
});
app.get('/api/admin/qr', requireAdmin, async (req, res) => {
  try {
    const target = new URL(req.query.url);
    if (!['http:', 'https:'].includes(target.protocol) || /^(localhost|127\.|\[::1\])/i.test(target.hostname)) {
      return res.status(400).json({ error: 'Use the computer’s local network IP, not localhost.' });
    }
    target.pathname = '/';
    target.search = '';
    const png = await QRCode.toBuffer(target.toString(), { type: 'png', width: 500, margin: 2 });
    res.type('png').send(png);
  } catch {
    res.status(400).json({ error: 'Enter a valid menu URL.' });
  }
});

app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Restaurant menu running at http://localhost:${PORT}`);
  console.log(`On this Wi-Fi network: http://${localIpAddress()}:${PORT}`);
});
