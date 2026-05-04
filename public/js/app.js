// ================================================================
//  LA BOURGEOISE — Frontend App
//  COD + Payzone Payment Integration
// ================================================================

const API = '';  // same-origin; for dev use http://localhost:3000

// ─── REAL PRODUCTS ───────────────────────────────────────────────
const DEFAULT_PRODUCTS = [
  { id:'p1',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret S', category:'مجموعة', catFr:'Coffrets Mixtes', price:299,  emoji:'🌹', badge:'Nouveau', stock:5, description:'Flowerbox roses naturelles + Coffret chocolat belge artisanal + Dattes Majhool fourrées' },
  { id:'p2',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret M', category:'مجموعة', catFr:'Coffrets Mixtes', price:399,  emoji:'🌸', badge:'Nouveau', stock:8, description:'Flowerbox roses naturelles + Chocolat belge artisanal + Dattes Majhool Premium — Taille M' },
  { id:'p3',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret L', category:'مجموعة', catFr:'Coffrets Mixtes', price:499,  emoji:'🎁', badge:'Nouveau', stock:6, description:'Flowerbox roses naturelles + Chocolat belge artisanal + Dattes Majhool Premium — Taille L' },
  { id:'p4',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret XL', category:'مجموعة', catFr:'Coffrets Mixtes', price:999, oldPrice:1200, emoji:'🍫', badge:'Promo', stock:3, description:'Flowerbox + Chocolat belge + Dattes Majhool Jumbo — Grande taille · −16%' },
  { id:'p5',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret Prestige 979', category:'مجموعة', catFr:'Coffrets Mixtes', price:979,  emoji:'🌺', badge:'Nouveau', stock:2, description:'Flowerbox roses + Chocolat belge artisanal + Dattes Majhool Premium Jumbo de Tafilalte' },
  { id:'p6',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret XL 1549', category:'مجموعة', catFr:'Coffrets Mixtes', price:1549, emoji:'💐', badge:'Nouveau', stock:4, description:'Flowerbox roses naturelles + Chocolat belge + Dattes Majhool — Format XL' },
  { id:'p7',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret XXL 2189', category:'مجموعة', catFr:'Coffrets Mixtes', price:2189, emoji:'🎀', badge:'Nouveau', stock:1, description:'Flowerbox roses naturelles + Chocolat belge + Dattes Majhool — Format XXL Premium' },
  { id:'p8',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Collection 2299', category:'مجموعة', catFr:'Coffrets Mixtes', price:2299, emoji:'👑', badge:'Nouveau', stock:2, description:'Flowerbox + Chocolat belge artisanal + Dattes Majhool — Collection Prestige' },
  { id:'p9',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Ultimate 2499', category:'مجموعة', catFr:'Coffrets Mixtes', price:2499, emoji:'✨', badge:'Nouveau', stock:1, description:'Notre plus grand coffret — Flowerbox + Chocolat + Dattes Majhool — Ultimate Prestige' },
  { id:'p10', name:"L'Art D'Offrir", nameShort:"L'Art D'Offrir", category:'هدايا', catFr:"Art d'Offrir", price:1199, emoji:'🎁', badge:'Nouveau', stock:10, description:"L'Art D'Offrir by La Bourgeoise — Collection cadeau premium personnalisée" },
  { id:'p11', name:'Pack Pyramide Chocolat Belge', nameShort:'Pyramide Belge', category:'شوكولاتة', catFr:'Chocolaterie', price:1199, emoji:'🍫', badge:'Exclusif', stock:5, description:'+30 sortes de chocolats belges artisanaux : praliné, ganache, guanduja, croustillant…' },
];

let allProducts = [...DEFAULT_PRODUCTS];
let selectedPayment = null;
let orderData = {};
let pendingOrderId = null;

// ─── CURSOR ───────────────────────────────────────────────────────
(function initCursor() {
  const c = document.getElementById('cursor');
  const f = document.getElementById('cursorFollower');
  if (!c || !f) return;
  let mx = 0, my = 0, fx = 0, fy = 0;
  document.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; });
  c.style.display = 'block'; f.style.display = 'block';
  function loop() {
    fx += (mx - fx) * 0.12; fy += (my - fy) * 0.12;
    c.style.left = mx + 'px'; c.style.top = my + 'px';
    f.style.left = fx + 'px'; f.style.top = fy + 'px';
    requestAnimationFrame(loop);
  }
  loop();
})();

// ─── LOADER ───────────────────────────────────────────────────────
(function initLoader() {
  const bar = document.getElementById('loaderProgress');
  const loader = document.getElementById('loader');
  if (!bar || !loader) return;
  let p = 0;
  const iv = setInterval(() => {
    p += Math.random() * 18 + 4;
    if (p >= 100) { p = 100; clearInterval(iv); }
    bar.style.width = p + '%';
    if (p >= 100) setTimeout(() => loader.classList.add('hidden'), 400);
  }, 60);
})();

// ─── NAV SCROLL ───────────────────────────────────────────────────
window.addEventListener('scroll', () => {
  const nav = document.getElementById('nav');
  if (nav) nav.classList.toggle('scrolled', window.scrollY > 60);
});

// ─── FILTER BUTTONS ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filterProducts(btn.dataset.cat);
    });
  });
  loadProducts();
  initScrollReveal();
});

function filterProducts(cat) {
  const cards = document.querySelectorAll('.product-card');
  cards.forEach(card => {
    const match = cat === 'all' || card.dataset.cat === cat;
    card.style.display = match ? '' : 'none';
  });
}

// ─── LOAD PRODUCTS ────────────────────────────────────────────────
async function loadProducts() {
  try {
    const res = await fetch(`${API}/api/products`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    if (data.length) allProducts = data;
  } catch { /* use defaults */ }
  
  // Sur la page d'accueil, afficher seulement les 4 derniers produits
  const latestProducts = allProducts.slice(-4);
  renderProducts(latestProducts);
}

function renderProducts(products) {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;
  if (!products.length) {
    grid.innerHTML = '<div class="loading-state"><span>Aucun produit disponible</span></div>';
    return;
  }
  grid.innerHTML = products.map(p => {
    const isDiscount = p.oldPrice && p.oldPrice > p.price;
    const badgeClass = (p.badge === 'Promo' || p.badge === 'تخفيض') ? 'discount' : '';
    const stockStatus = p.stock !== undefined ? (p.stock > 0 ? 'En stock' : 'Rupture') : '';
    return `
    <div class="product-card" data-cat="${escH(p.category || '')}"
      onclick="viewProductDetail('${p.id}')">
      <div class="card-image">
        ${p.image
          ? `<img src="${escH(p.image)}" alt="${escH(p.nameShort || p.name)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;"/>`
          : `<div class="card-placeholder">
               <span class="card-emoji">${p.emoji || '🍫'}</span>
               <span class="card-cat-label">${escH(p.catFr || p.category || '')}</span>
             </div>`
        }
        ${p.badge ? `<div class="card-badge-wrap"><div class="card-badge ${badgeClass}">${escH(p.badge)}</div></div>` : ''}
        ${stockStatus ? `<div style="position:absolute;bottom:8px;right:8px;background:rgba(0,0,0,0.7);color:#d4af37;padding:4px 12px;border-radius:3px;font-size:0.75rem;font-weight:500;">${stockStatus}</div>` : ''}
        <div class="card-hover-btn">
          <button onclick="event.stopPropagation();addProductToCart(${JSON.stringify(p).replace(/"/g, '&quot;')})">
            🛒 Ajouter
          </button>
        </div>
      </div>
      <div class="card-body">
        <p class="card-category">${escH(p.catFr || p.category || '')}</p>
        <h3 class="card-name">${escH(p.nameShort || p.name)}</h3>
        <div class="card-footer">
          <div class="card-price-wrap">
            ${isDiscount ? `<span class="card-old-price">${p.oldPrice} DH</span>` : ''}
            <span class="card-price">${p.price}<span> DH</span></span>
          </div>
          <button class="card-order-btn"
            onclick="event.stopPropagation();addProductToCart(${JSON.stringify(p).replace(/"/g, '&quot;')})">
            🛒 Ajouter
          </button>
        </div>
      </div>
    </div>`;
  }).join('');
}

// Helper function to add product to cart
function addProductToCart(product) {
  // Parse the product if it's a string
  if (typeof product === 'string') {
    product = JSON.parse(product);
  }
  addToCart(product);
}

// Helper function to view product details
function viewProductDetail(productId) {
  window.location.href = `/detail?id=${productId}`;
}

// ─── ORDER MODAL ─────────────────────────────────────────────────
function openOrderModal(id, name, price, emoji) {
  orderData = { id, name, price, emoji };
  selectedPayment = null;

  // Reset
  document.getElementById('orderProductId').value = id;
  document.getElementById('orderProductName').value = name;
  document.getElementById('orderProductPrice').value = price;
  document.getElementById('orderForm').reset();
  document.querySelectorAll('.pay-option').forEach(o => o.classList.remove('selected'));
  document.getElementById('radio-cod').classList.remove('selected');
  document.getElementById('radio-online').classList.remove('selected');
  document.getElementById('step1Next').disabled = true;

  // Product bar
  const bar = document.getElementById('modalBar');
  bar.className = 'modal-product-bar show';
  bar.innerHTML = `
    <span class="mpb-emoji">${emoji}</span>
    <span class="mpb-name">${escH(name)}</span>
    <span class="mpb-price">${price} DH</span>`;

  goStep(1);
  document.getElementById('orderOverlay').classList.add('open');
  document.body.classList.add('modal-open');
}

function closeOrderModal() {
  document.getElementById('orderOverlay').classList.remove('open');
  document.body.classList.remove('modal-open');
  orderData = {};
  selectedPayment = null;
  pendingOrderId = null;
}

// Close on overlay click
document.getElementById('orderOverlay').addEventListener('click', function(e) {
  if (e.target === this) closeOrderModal();
});

function goStep(n) {
  document.querySelectorAll('.modal-step').forEach(s => s.classList.add('hidden'));
  const step = document.getElementById(`step${n}`);
  if (step) step.classList.remove('hidden');
}

// ─── PAYMENT SELECTION ────────────────────────────────────────────
function selectPayment(type) {
  selectedPayment = type;
  document.getElementById('paymentMethod').value = type;

  document.querySelectorAll('.pay-option').forEach(o => o.classList.remove('selected'));
  const btn = type === 'cod'
    ? document.querySelector('[onclick="selectPayment(\'cod\')"]')
    : document.querySelector('[onclick="selectPayment(\'online\')"]');
  if (btn) btn.classList.add('selected');

  document.getElementById(`radio-${type}`).parentElement.classList.add('selected');
  document.getElementById('step1Next').disabled = false;

  // Update submit label
  document.getElementById('submitLabel').textContent =
    type === 'cod' ? 'Confirmer · Paiement à la livraison' : 'Continuer vers le paiement →';
}

// ─── SUBMIT ORDER ─────────────────────────────────────────────────
async function submitOrder(e) {
  e.preventDefault();
  const form = e.target;
  const btn = document.getElementById('submitBtn');
  const spinner = document.getElementById('btnSpinner');
  const label = document.getElementById('submitLabel');

  const data = {
    productId: form.productId.value,
    productName: form.productName.value,
    productPrice: form.productPrice.value,
    paymentMethod: form.paymentMethod.value,
    firstName: form.firstName.value.trim(),
    lastName: form.lastName.value.trim(),
    phone: form.phone.value.trim(),
    address: form.address.value.trim(),
    city: form.city.value,
    note: form.note ? form.note.value.trim() : '',
    timestamp: new Date().toLocaleString('fr-MA'),
  };

  btn.disabled = true;
  label.textContent = 'Traitement…';
  spinner.classList.remove('hidden');

  try {
    const res = await fetch(`${API}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = res.ok ? await res.json() : null;
    pendingOrderId = result?.order?.id || `local_${Date.now()}`;
  } catch {
    // Save locally as fallback
    const orders = JSON.parse(localStorage.getItem('lb_orders_v2') || '[]');
    pendingOrderId = `local_${Date.now()}`;
    orders.unshift({ ...data, id: pendingOrderId });
    localStorage.setItem('lb_orders_v2', JSON.stringify(orders));
  } finally {
    btn.disabled = false;
    label.textContent = selectedPayment === 'cod' ? 'Confirmer · Paiement à la livraison' : 'Continuer vers le paiement →';
    spinner.classList.add('hidden');
  }

  if (selectedPayment === 'online') {
    // Go to Payzone confirmation step
    document.getElementById('payzoneAmount').textContent = `${data.productPrice} DH`;
    goStep(3);
  } else {
    // COD — straight to success
    showSuccess('cod');
  }
}

// ─── PAYZONE INTEGRATION ──────────────────────────────────────────
// Payzone API docs: https://payzone.ma/developers
// Set your Payzone merchant key in the server env: PAYZONE_MERCHANT_KEY
async function redirectPayzone() {
  const btn = document.getElementById('payzoneBtn');
  btn.disabled = true;
  btn.textContent = 'Redirection…';

  try {
    // Call our backend to create a Payzone payment session
    const res = await fetch(`${API}/api/payzone/create-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: pendingOrderId,
        amount: orderData.price,
        productName: orderData.name,
      }),
    });

    if (res.ok) {
      const { paymentUrl } = await res.json();
      // Redirect to Payzone hosted payment page
      window.location.href = paymentUrl;
    } else {
      throw new Error('Session creation failed');
    }
  } catch {
    // Payzone not configured — show instructions toast
    showToast('Payzone non configuré — contactez l\'admin pour activer le paiement en ligne.');
    btn.disabled = false;
    btn.textContent = 'Payer maintenant →';
  }
}

// This function is called when Payzone redirects back after payment
function handlePayzoneReturn() {
  const params = new URLSearchParams(window.location.search);
  const status = params.get('payzone_status');
  const orderId = params.get('order_id');

  if (status === 'success') {
    // Confirm payment on our backend
    fetch(`${API}/api/payzone/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    }).catch(() => {});
    showSuccess('online');
  } else if (status === 'failed') {
    showToast('Paiement refusé. Veuillez réessayer ou choisir le paiement à la livraison.');
  }

  // Clean URL
  if (params.has('payzone_status')) {
    window.history.replaceState({}, '', window.location.pathname);
  }
}

function showSuccess(method) {
  const msg = method === 'cod'
    ? 'Merci ! Nous vous contacterons très prochainement pour confirmer votre livraison. Paiement en cash à la réception.'
    : 'Paiement confirmé ! Votre commande est en cours de préparation. Vous recevrez un SMS de confirmation.';
  document.getElementById('successMsg').textContent = msg;
  goStep(4);
}

// ─── TOAST ────────────────────────────────────────────────────────
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 5000);
}

// ─── SCROLL REVEAL ────────────────────────────────────────────────
function initScrollReveal() {
  const targets = document.querySelectorAll('.sf-card, .sf-feat, .testimonial, .sf-num');
  targets.forEach((el, i) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = `opacity 0.6s ease ${i * 0.08}s, transform 0.6s ease ${i * 0.08}s`;
  });

  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.style.opacity = '1';
        e.target.style.transform = 'translateY(0)';
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });

  targets.forEach(el => observer.observe(el));
}

// ─── HELPERS ─────────────────────────────────────────────────────
function escH(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ─── INIT ─────────────────────────────────────────────────────────
window.addEventListener('load', handlePayzoneReturn);
