# Smoke & Flame Kitchen — Restaurant Digital Menu & Ordering

A responsive restaurant menu and QR ordering app built with HTML, CSS, vanilla JavaScript, Express, Node.js, and SQLite. Customers can browse the database-backed menu, build a cart, place a pay-at-counter order, and track its status. The owner can manage dishes and orders in a password-protected dashboard.

## Run on macOS

Requirements: Node.js 22 or newer and npm. Node.js 24 was used to build this project.

1. Open Terminal and move into the project folder:

   ```sh
   cd ~/Downloads/Web_Project
   ```

2. Install the packages listed in `package.json`:

   ```sh
   npm install
   ```

   This includes Express (web server), `better-sqlite3` (SQLite database), `bcryptjs` (password hashing), `express-session` (login session), and `qrcode` (QR image generation).

3. Start the app:

   ```sh
   npm start
   ```

   The database and sample menu are created automatically the first time the app starts.

4. Open [http://localhost:3000](http://localhost:3000).

Stop the server with **Control+C** in Terminal.

## Admin login

- Dashboard: [http://localhost:3000/admin/login.html](http://localhost:3000/admin/login.html)
- Username: `admin`
- Password: `demo1234`

Change the demo password before using this app outside a classroom. The stored password is a bcrypt hash; the plain password is only documented here for the demo.

## Menu on a phone and QR code

The phone and Mac need to be connected to the same Wi-Fi network. In Terminal, run `ipconfig getifaddr en0` to see the Mac's Wi-Fi IP address. On the phone, open `http://YOUR-MAC-IP:3000` (for example, `http://192.168.1.20:3000`). If `en0` gives no address, check System Settings → Wi-Fi → Details for the IP address. Allow incoming connections if macOS Firewall asks.

The admin sign-in link is intentionally absent from customer pages. Open the admin URL above directly.

The admin dashboard shows a menu address based on the Mac's local network IP. Click **Generate QR**, then download and print or display the QR. It contains the local network menu URL, not `localhost`. Customers can also open **Share QR** on the menu to display or download the QR code. A phone on another network cannot reach this local app.

## Project structure

```text
Web_Project/
├── public/                 Customer and admin pages, CSS, browser JavaScript
│   ├── admin/              Admin login and dashboard
│   ├── css/                Customer and admin styles
│   └── js/                 Menu, cart, checkout, tracking, admin behavior
├── database/restaurant.db  SQLite database (created at first run)
├── db.js                   Table creation and sample data
├── server.js               Express API, login, QR generation, static pages
├── CLAUDE.md               Official Karpathy-inspired project guidelines
├── VIVA_GUIDE.md           Student-friendly project explanation and viva prep
├── PROJECT_REPORT.md       Project report
└── PROJECT_EXPLANATION.md  Plain-language explanation for the professor
```

## How it works

Menu and categories load from `/api/menu` and `/api/categories`. The browser saves the temporary cart in `localStorage`. Checkout sends item IDs and quantities to Express. Express checks the current database prices, calculates the total, and saves an order and its item snapshots in one SQLite transaction. The admin dashboard reads the same records and updates order status. Tracking polls the order API every 15 seconds; the admin page polls every 8 seconds.

The SQLite file is at `database/restaurant.db`. To reset the demo database, stop the app and remove that file; the next start recreates the tables and sample menu. This erases saved orders too.

## Guest and information pages

The footer links to About us, Contact us, Privacy policy, and Guest sign up. Guest sign-up saves a name and table number in the current browser to prefill checkout. Guests can clear those details on the same page and can order without signing up. Contact messages are stored in SQLite and appear under Contact messages in the admin dashboard.

## Images and connectivity

Sample food photos and the Manrope font are stored in `public/images/` and `public/fonts/`, so they work offline. Photo credits for the Pakistani dishes are on the About page. The biryani and seekh kebab images were supplied for this project. The font license is in `public/fonts/OFL.txt`. You can enter an image URL or a `/images/` path in the admin dashboard. External image URLs still require internet access. A placeholder appears if an image cannot be loaded.

## Notes

This is a local university project. Express session data is held in memory, so signing in again is needed after a server restart. The demo session secret is suitable only for local learning; set `SESSION_SECRET` to a private value for any shared environment. SQLite is a good fit for a single local app; deploying on serverless hosting would need persistent storage or a hosted database.

## Preparing the course ZIP

Keep the `public` and `database` folders, `db.js`, `server.js`, `package.json`, `package-lock.json`, and the Markdown project documents. Include `PROJECT_EXPLANATION.md` for the professor. You may also include `.gitignore` and `CLAUDE.md`.

Leave out `node_modules` and `.DS_Store`. The professor can restore the dependencies with `npm install`. The SQLite file contains saved orders and contact messages, so review those records before sharing the ZIP. Keep the database file if you want the current menu and order history included.
