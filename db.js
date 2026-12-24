const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const databaseFolder = path.join(__dirname, 'database');
fs.mkdirSync(databaseFolder, { recursive: true });
const db = new Database(path.join(databaseFolder, 'restaurant.db'));
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, password TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
    price REAL NOT NULL CHECK(price >= 0), image TEXT NOT NULL,
    category_id INTEGER NOT NULL REFERENCES categories(id),
    is_available INTEGER NOT NULL DEFAULT 1 CHECK(is_available IN (0, 1))
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY, customer_name TEXT NOT NULL, table_number INTEGER NOT NULL,
    total_amount REAL NOT NULL, special_instructions TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Preparing','Ready','Completed','Cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id INTEGER REFERENCES menu_items(id) ON DELETE SET NULL,
    item_name TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0), price REAL NOT NULL
  );
  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

if (!db.prepare('SELECT id FROM admins LIMIT 1').get()) {
  db.prepare('INSERT INTO admins (username, password) VALUES (?, ?)')
    .run('admin', bcrypt.hashSync('demo1234', 10));
}

if (!db.prepare('SELECT id FROM categories LIMIT 1').get()) {
  const addCategory = db.prepare('INSERT INTO categories (name) VALUES (?)');
  const categoryIds = Object.fromEntries(['Burgers', 'Pizza', 'Fast Food', 'Drinks', 'Desserts']
    .map(name => [name, addCategory.run(name).lastInsertRowid]));
  const addItem = db.prepare(`INSERT INTO menu_items
    (name, description, price, image, category_id) VALUES (?, ?, ?, ?, ?)`);
  const samples = [
    ['Smash Burger', 'Double beef, aged cheddar, house pickles and sauce.', 1250, '/images/smash-burger.jpg', 'Burgers'],
    ['Mushroom Swiss Burger', 'Grilled mushrooms, Swiss cheese and pepper mayo.', 1450, '/images/mushroom-burger.jpg', 'Burgers'],
    ['Margherita Pizza', 'Tomato, mozzarella, basil and olive oil.', 1650, '/images/margherita-pizza.jpg', 'Pizza'],
    ['Pepperoni Pizza', 'Classic pepperoni with mozzarella and tomato.', 1950, '/images/pepperoni-pizza.jpg', 'Pizza'],
    ['Crispy Chicken', 'Buttermilk fried chicken with house slaw.', 980, '/images/crispy-chicken.jpg', 'Fast Food'],
    ['Truffle Fries', 'Golden fries tossed with parmesan and herbs.', 650, '/images/truffle-fries.jpg', 'Fast Food'],
    ['Lemon Cooler', 'Fresh lemon served chilled over ice.', 420, '/images/lemon-cooler.jpg', 'Drinks'],
    ['Chocolate Layer Cake', 'Chocolate sponge layered with rich chocolate frosting.', 590, '/images/chocolate-layer-cake.jpg', 'Desserts']
  ];
  for (const [name, description, price, image, category] of samples) {
    addItem.run(name, description, price, image, categoryIds[category]);
  }
}

// Add the Pakistani menu once, including to databases created before this update.
if (db.pragma('user_version', { simple: true }) < 1) {
  const addPakistaniMenu = db.transaction(() => {
    const addCategory = db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)');
    const findCategory = db.prepare('SELECT id FROM categories WHERE name = ?');
    const addItem = db.prepare(`INSERT INTO menu_items
      (name, description, price, image, category_id) VALUES (?, ?, ?, ?, ?)`);
    const dishes = [
      ['Chicken Karahi', 'Chicken simmered with tomatoes, ginger and green chillies.', 1450, '/images/chicken-karahi.jpg', 'Pakistani Mains'],
      ['Chicken Biryani', 'Fragrant basmati rice layered with spiced chicken and herbs.', 850, '/images/chicken-biryani.jpg', 'Pakistani Mains'],
      ['Chicken Seekh Kebab', 'Grilled minced chicken skewers with herbs and warm spices.', 750, '/images/chicken-seekh-kebab.jpg', 'Pakistani Grill']
    ];
    for (const [name, description, price, image, category] of dishes) {
      addCategory.run(category);
      if (!db.prepare('SELECT id FROM menu_items WHERE name = ?').get(name)) {
        addItem.run(name, description, price, image, findCategory.get(category).id);
      }
    }
    db.pragma('user_version = 1');
  });
  addPakistaniMenu();
}

module.exports = db;
