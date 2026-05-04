// ================================================================
//  LA BOURGEOISE — Backend Server
//  Express · Payzone Payment · Google Sheets Sync
//  node server.js
// ================================================================

require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const fs         = require('fs');
const path       = require('path');
const crypto     = require('crypto');
const https      = require('https');
const multer     = require('multer');
const { google } = require('googleapis');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── MIDDLEWARE ───────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/admin', express.static(path.join(__dirname, 'admin')));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

// ─── UPLOAD CONFIG ────────────────────────────────────────────────
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = crypto.randomBytes(8).toString('hex');
    cb(null, `${name}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Format non autorisé'));
    }
  }
});

// ─── DATA ─────────────────────────────────────────────────────────
const DATA_DIR     = path.join(__dirname, 'data');
const PRODUCTS_F   = path.join(DATA_DIR, 'products.json');
const ORDERS_F     = path.join(DATA_DIR, 'orders.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function readJSON(file, def = []) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return def; }
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

// Seed default products if empty
if (!fs.existsSync(PRODUCTS_F)) {
  writeJSON(PRODUCTS_F, [
    { id:'p1',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret S',         category:'مجموعة', catFr:'Coffrets Mixtes', price:299,  emoji:'🌹', badge:'Nouveau', description:'Flowerbox roses naturelles + Coffret chocolat belge artisanal + Dattes Majhool fourrées' },
    { id:'p2',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret M',         category:'مجموعة', catFr:'Coffrets Mixtes', price:399,  emoji:'🌸', badge:'Nouveau', description:'Flowerbox roses + Chocolat belge artisanal + Dattes Majhool Premium — Taille M' },
    { id:'p3',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret L',         category:'مجموعة', catFr:'Coffrets Mixtes', price:499,  emoji:'🎁', badge:'Nouveau', description:'Flowerbox roses + Chocolat belge artisanal + Dattes Majhool Premium — Taille L' },
    { id:'p4',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret XL',        category:'مجموعة', catFr:'Coffrets Mixtes', price:999,  oldPrice:1200, emoji:'🍫', badge:'Promo', description:'Flowerbox + Chocolat belge + Dattes Majhool Jumbo — Grande taille · −16%' },
    { id:'p5',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Prestige 979',      category:'مجموعة', catFr:'Coffrets Mixtes', price:979,  emoji:'🌺', badge:'Nouveau', description:'Flowerbox roses + Chocolat belge artisanal + Dattes Majhool Premium Jumbo de Tafilalte' },
    { id:'p6',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'XL 1549',           category:'مجموعة', catFr:'Coffrets Mixtes', price:1549, emoji:'💐', badge:'Nouveau', description:'Flowerbox roses naturelles + Chocolat belge + Dattes Majhool — Format XL' },
    { id:'p7',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'XXL 2189',          category:'مجموعة', catFr:'Coffrets Mixtes', price:2189, emoji:'🎀', badge:'Nouveau', description:'Flowerbox roses + Chocolat belge + Dattes Majhool — Format XXL Premium' },
    { id:'p8',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Collection 2299',   category:'مجموعة', catFr:'Coffrets Mixtes', price:2299, emoji:'👑', badge:'Nouveau', description:'Flowerbox + Chocolat belge artisanal + Dattes Majhool — Collection Prestige' },
    { id:'p9',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Ultimate 2499',     category:'مجموعة', catFr:'Coffrets Mixtes', price:2499, emoji:'✨', badge:'Nouveau', description:'Notre plus grand coffret — Flowerbox + Chocolat + Dattes Majhool — Ultimate Prestige' },
    { id:'p10', name:"L'Art D'Offrir",                      nameShort:"L'Art D'Offrir",    category:'هدايا',  catFr:"Art d'Offrir",   price:1199, emoji:'🎁', badge:'Nouveau', description:"Collection cadeau premium personnalisée by La Bourgeoise" },
    { id:'p11', name:'Pack Pyramide Chocolat Belge',        nameShort:'Pyramide Belge',    category:'شوكولاتة',catFr:'Chocolaterie',  price:1199, emoji:'🍫', badge:'Exclusif', description:'+30 sortes de chocolats belges artisanaux : praliné, ganache, guanduja, croustillant…' },
  ]);
}

// ─── PAYZONE CONFIG ───────────────────────────────────────────────
// Sign up at https://payzone.ma to get your merchant credentials
const PAYZONE = {
  merchantId:  process.env.PAYZONE_MERCHANT_ID  || '',
  secretKey:   process.env.PAYZONE_SECRET_KEY   || '',
  apiUrl:      process.env.PAYZONE_API_URL       || 'https://api.payzone.ma',
  returnUrl:   process.env.PAYZONE_RETURN_URL    || `http://localhost:${process.env.PORT || 3000}/?payzone_status=success`,
  cancelUrl:   process.env.PAYZONE_CANCEL_URL    || `http://localhost:${process.env.PORT || 3000}/?payzone_status=cancelled`,
  notifyUrl:   process.env.PAYZONE_NOTIFY_URL    || `http://localhost:${process.env.PORT || 3000}/api/payzone/webhook`,
  currency:    'MAD',
};

// ─── GOOGLE SHEETS CONFIG ─────────────────────────────────────────
const SHEET_ID    = process.env.GOOGLE_SHEET_ID || '';
const SA_KEY_FILE = path.join(__dirname, 'service-account.json');

async function getSheetsClient() {
  if (!fs.existsSync(SA_KEY_FILE) || !SHEET_ID) return null;
  try {
    const auth = new google.auth.GoogleAuth({
      keyFile: SA_KEY_FILE,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    return google.sheets({ version: 'v4', auth });
  } catch (err) {
    console.error('[Sheets] Auth error:', err.message);
    return null;
  }
}

async function syncToSheets(orders) {
  const sheets = await getSheetsClient();
  if (!sheets) return false;
  try {
    const header = [['#', 'Produit', 'Prix (DH)', 'Paiement', 'Prénom', 'Nom', 'Téléphone', 'Adresse', 'Ville', 'Note', 'Statut', 'Date']];
    const rows = orders.map((o, i) => [
      i + 1,
      o.productName  || '',
      o.productPrice || 0,
      o.paymentMethod === 'online' ? 'En ligne (Payzone)' : 'À la livraison (COD)',
      o.firstName    || '',
      o.lastName     || '',
      o.phone        || '',
      o.address      || '',
      o.city         || '',
      o.note         || '',
      o.paymentStatus || 'En attente',
      o.timestamp    || '',
    ]);

    // Format headers as bold
    await sheets.spreadsheets.values.clear({ spreadsheetId: SHEET_ID, range: 'Sheet1' });
    await sheets.spreadsheets.values.update({
      spreadsheetId: SHEET_ID,
      range: 'Sheet1!A1',
      valueInputOption: 'RAW',
      requestBody: { values: [...header, ...rows] },
    });

    // Bold the header row
    const sheetMeta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID });
    const sheetId = sheetMeta.data.sheets[0].properties.sheetId;
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SHEET_ID,
      requestBody: {
        requests: [{
          repeatCell: {
            range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
            cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.8, green: 0.66, blue: 0.3 } } },
            fields: 'userEnteredFormat(textFormat,backgroundColor)',
          }
        }]
      }
    });

    console.log(`[Sheets] Synced ${orders.length} orders`);
    return true;
  } catch (err) {
    console.error('[Sheets] Sync error:', err.message);
    return false;
  }
}

// ─── HELPER: Payzone signature ────────────────────────────────────
function payzoneSign(params) {
  const sorted = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&');
  return crypto.createHmac('sha256', PAYZONE.secretKey).update(sorted).digest('hex');
}

// ─── SHIPPING FEES API ───────────────────────────────────────────
const SHIPPING_FEES_F = path.join(DATA_DIR, 'shipping-fees.json');

if (!fs.existsSync(SHIPPING_FEES_F)) {
  writeJSON(SHIPPING_FEES_F, {
    Casablanca: {
      'Medina (Ancienne Ville)': 0,
      'Anfa': 20,
      'Mers Sultan': 15,
      'Sidi Maarouf': 25,
      'Gauthier': 20,
      'Palmier': 15,
      'Ben Karrich': 30,
      'Fes': 25,
      'Derb Sultan': 0, // No delivery
      'Sidi Bernoussi': 0, // No delivery
      'Ain Chock': 0, // No delivery
      'Hay Hassani': 0, // No delivery
      'Autre quartier Casa': 0 // No delivery
    },
    Rabat: {
      'Medina': 0,
      'Agdal': 25,
      'Souissi': 20,
      'Ocean': 30,
      'Takadoum': 15,
      'Hassan': 20,
      'Salé': 0, // No delivery
      'Yacoub El Mansour': 0, // No delivery
      'Autre quartier Rabat': 0 // No delivery
    }
  });
}

app.get('/api/shipping-fees', (req, res) => {
  res.json(readJSON(SHIPPING_FEES_F));
});

app.put('/api/shipping-fees', (req, res) => {
  const fees = req.body;
  writeJSON(SHIPPING_FEES_F, fees);
  res.json({ ok: true });
});
app.post('/api/upload', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Aucun fichier uploadé' });
  }
  const imageUrl = `/uploads/${req.file.filename}`;
  res.json({ ok: true, image: imageUrl });
});

app.get('/api/products', (req, res) => {
  res.json(readJSON(PRODUCTS_F));
});

app.post('/api/products', (req, res) => {
  const products = readJSON(PRODUCTS_F);
  const product  = { ...req.body, id: `p${Date.now()}` };
  products.push(product);
  writeJSON(PRODUCTS_F, products);
  res.json(product);
});

app.put('/api/products/:id', (req, res) => {
  const products = readJSON(PRODUCTS_F);
  const idx = products.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  products[idx] = { ...products[idx], ...req.body };
  writeJSON(PRODUCTS_F, products);
  res.json(products[idx]);
});

app.delete('/api/products/:id', (req, res) => {
  let products = readJSON(PRODUCTS_F);
  products = products.filter(p => p.id !== req.params.id);
  writeJSON(PRODUCTS_F, products);
  res.json({ ok: true });
});

// ─── ORDERS API ───────────────────────────────────────────────────
app.get('/api/orders', (req, res) => {
  res.json(readJSON(ORDERS_F));
});

app.post('/api/orders', async (req, res) => {
  const orders = readJSON(ORDERS_F);
  const order  = {
    ...req.body,
    id:            `ord_${Date.now()}`,
    paymentStatus: req.body.paymentMethod === 'cod' ? 'COD' : 'En attente',
    timestamp:     new Date().toLocaleString('fr-MA'),
    createdAt:     new Date().toISOString(),
  };
  orders.unshift(order);
  writeJSON(ORDERS_F, orders);

  console.log(`📦 New order [${order.paymentMethod?.toUpperCase()}]: ${order.productName} → ${order.firstName} ${order.lastName} (${order.city})`);

  // Auto-sync sheets (non-blocking)
  syncToSheets(orders).catch(() => {});

  res.json({ ok: true, order });
});

app.delete('/api/orders/:id', (req, res) => {
  let orders = readJSON(ORDERS_F);
  orders = orders.filter(o => o.id !== req.params.id);
  writeJSON(ORDERS_F, orders);
  res.json({ ok: true });
});

app.patch('/api/orders/:id/status', (req, res) => {
  const orders = readJSON(ORDERS_F);
  const idx = orders.findIndex(o => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  orders[idx].paymentStatus = req.body.status;
  writeJSON(ORDERS_F, orders);
  syncToSheets(orders).catch(() => {});
  res.json(orders[idx]);
});

// ─── PAYZONE: Create Payment Session ─────────────────────────────
app.post('/api/payzone/create-session', async (req, res) => {
  const { orderId, amount, productName } = req.body;

  if (!PAYZONE.merchantId || !PAYZONE.secretKey) {
    return res.status(503).json({
      error: 'Payzone not configured',
      hint: 'Set PAYZONE_MERCHANT_ID and PAYZONE_SECRET_KEY in your .env file',
    });
  }

  const params = {
    merchant_id:  PAYZONE.merchantId,
    order_id:     orderId,
    amount:       Math.round(amount * 100), // in centimes
    currency:     PAYZONE.currency,
    description:  `La Bourgeoise — ${productName}`,
    return_url:   `${PAYZONE.returnUrl}&order_id=${orderId}`,
    cancel_url:   `${PAYZONE.cancelUrl}&order_id=${orderId}`,
    notify_url:   PAYZONE.notifyUrl,
    lang:         'fr',
  };

  params.signature = payzoneSign(params);

  try {
    // POST to Payzone API to create hosted payment session
    const body = JSON.stringify(params);
    const options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    };

    const paymentUrl = await new Promise((resolve, reject) => {
      const url = new URL(`${PAYZONE.apiUrl}/payment/create`);
      const reqPZ = https.request(
        { hostname: url.hostname, path: url.pathname, ...options },
        (pzRes) => {
          let raw = '';
          pzRes.on('data', d => raw += d);
          pzRes.on('end', () => {
            try {
              const data = JSON.parse(raw);
              if (data.payment_url) resolve(data.payment_url);
              else reject(new Error(data.message || 'No payment URL'));
            } catch { reject(new Error('Invalid Payzone response')); }
          });
        }
      );
      reqPZ.on('error', reject);
      reqPZ.write(body);
      reqPZ.end();
    });

    res.json({ ok: true, paymentUrl });

  } catch (err) {
    console.error('[Payzone] Session error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── PAYZONE: Confirm Payment ─────────────────────────────────────
app.post('/api/payzone/confirm', (req, res) => {
  const { orderId } = req.body;
  const orders = readJSON(ORDERS_F);
  const idx = orders.findIndex(o => o.id === orderId);
  if (idx !== -1) {
    orders[idx].paymentStatus = 'Payé';
    orders[idx].paidAt = new Date().toISOString();
    writeJSON(ORDERS_F, orders);
    syncToSheets(orders).catch(() => {});
    console.log(`✅ Payment confirmed for order ${orderId}`);
  }
  res.json({ ok: true });
});

// ─── PAYZONE: Webhook (Server-to-Server notification) ────────────
app.post('/api/payzone/webhook', (req, res) => {
  const { order_id, status, signature, amount } = req.body;

  // Verify signature
  const { signature: _sig, ...params } = req.body;
  const expected = payzoneSign(params);
  if (signature !== expected) {
    console.warn('[Payzone Webhook] Invalid signature for order', order_id);
    return res.status(400).json({ error: 'Invalid signature' });
  }

  const orders = readJSON(ORDERS_F);
  const idx = orders.findIndex(o => o.id === order_id);
  if (idx !== -1) {
    orders[idx].paymentStatus = status === 'success' ? 'Payé' : 'Échoué';
    orders[idx].payzoneStatus = status;
    orders[idx].paidAmount    = amount;
    orders[idx].confirmedAt   = new Date().toISOString();
    writeJSON(ORDERS_F, orders);
    syncToSheets(orders).catch(() => {});
    console.log(`[Payzone Webhook] Order ${order_id} → ${status}`);
  }

  res.json({ ok: true });
});

// ─── GOOGLE SHEETS: Manual Sync ──────────────────────────────────
app.post('/api/sync-sheets', async (req, res) => {
  const orders  = readJSON(ORDERS_F);
  const success = await syncToSheets(orders);
  if (success) res.json({ ok: true, synced: orders.length });
  else res.status(500).json({
    error: 'Sync failed',
    hint: 'Check service-account.json and GOOGLE_SHEET_ID in .env',
  });
});

// ─── PRODUCTS PAGE ROUTE ─────────────────────────────────────────
app.get('/products', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'products.html'))
);

// ─── PRODUCT DETAIL PAGE ROUTE ──────────────────────────────────
app.get('/detail', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'detail.html'))
);

// ─── CART PAGE ROUTE ────────────────────────────────────────────
app.get('/cart', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'cart.html'))
);

// ─── CHECKOUT PAGE ROUTE ────────────────────────────────────────
app.get('/checkout', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'checkout.html'))
);

// ─── ADMIN ROUTE ─────────────────────────────────────────────────
app.get('/admin', (req, res) =>
  res.sendFile(path.join(__dirname, 'admin', 'index.html'))
);

// ─── HEALTH CHECK ────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  payzone: !!(PAYZONE.merchantId && PAYZONE.secretKey),
  sheets:  !!(fs.existsSync(SA_KEY_FILE) && SHEET_ID),
  orders:  readJSON(ORDERS_F).length,
  products: readJSON(PRODUCTS_F).length,
}));

// ─── START ────────────────────────────────────────────────────────
app.listen(PORT, () => {
  const payzoneOk = !!(PAYZONE.merchantId && PAYZONE.secretKey);
  const sheetsOk  = !!(fs.existsSync(SA_KEY_FILE) && SHEET_ID);
  console.log(`
╔═══════════════════════════════════════════════════╗
║       La Bourgeoise® Chocolaterie — Server        ║
╠═══════════════════════════════════════════════════╣
║  🌐  Store  → http://localhost:${PORT}              ║
║  ⚙️   Admin  → http://localhost:${PORT}/admin        ║
║  📊  Health → http://localhost:${PORT}/api/health    ║
╠═══════════════════════════════════════════════════╣
║  💳  Payzone  ${payzoneOk ? '✅ Configured' : '⚠️  Not configured (see .env)'}
║  📋  Sheets   ${sheetsOk  ? '✅ Configured' : '⚠️  Not configured (see README)'}
╚═══════════════════════════════════════════════════╝
  `);
});
