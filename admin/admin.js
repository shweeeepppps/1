// ================================================================
//  LA BOURGEOISE® — Admin Dashboard JavaScript
//  Full CRUD · Payzone Status · Google Sheets · Analytics
// ================================================================

const API = '';
const ADMIN_PASS_KEY = 'lb_admin_pass';
let ADMIN_PASS = localStorage.getItem(ADMIN_PASS_KEY) || 'admin123';

let allOrders   = [];
let allProducts = [];
let cityChart   = null;
let payChart    = null;
let timelineChart = null;
let categoryChart = null;

// ─── AUTH ─────────────────────────────────────────────────────────
function adminLogin(e) {
  e.preventDefault();
  const val = document.getElementById('adminPass').value;
  if (val === ADMIN_PASS) {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('dashboard').style.display  = 'flex';
    initDashboard();
  } else {
    document.getElementById('adminPass').style.borderColor = '#ff7a8a';
    setTimeout(() => document.getElementById('adminPass').style.borderColor = '', 1500);
  }
}

function adminLogout() {
  document.getElementById('dashboard').style.display  = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('adminPass').value = '';
}

function changePassword() {
  const val = document.getElementById('newPass').value.trim();
  if (val.length < 6) { toast('Minimum 6 caractères', 'error'); return; }
  ADMIN_PASS = val;
  localStorage.setItem(ADMIN_PASS_KEY, val);
  document.getElementById('newPass').value = '';
  toast('Mot de passe mis à jour ✓', 'success');
}

// ─── INIT ─────────────────────────────────────────────────────────
function initDashboard() {
  loadOrders();
  loadAdminProducts();
  loadHealth();
}

// ─── TABS ─────────────────────────────────────────────────────────
function showTab(name, el) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`tab-${name}`).classList.add('active');
  el.classList.add('active');
  if (name === 'orders')    loadOrders();
  if (name === 'products')  loadAdminProducts();
  if (name === 'analytics') loadAnalytics();
  if (name === 'settings')  loadHealth();
}

// ─── ORDERS ───────────────────────────────────────────────────────
async function loadOrders() {
  const tbody = document.getElementById('ordersBody');
  tbody.innerHTML = '<tr><td colspan="10" class="loading-row"><div class="mini-spinner"></div> Chargement…</td></tr>';
  try {
    const res = await fetch(`${API}/api/orders`);
    if (!res.ok) throw new Error();
    allOrders = await res.json();
  } catch {
    allOrders = JSON.parse(localStorage.getItem('lb_orders_v2') || '[]');
  }
  updateKPIs();
  populateCityFilter();
  renderOrdersTable(allOrders);
  document.getElementById('ordersBadge').textContent = allOrders.length;
}

function updateKPIs() {
  const revenue = allOrders.reduce((s, o) => s + Number(o.productPrice || 0), 0);
  const online  = allOrders.filter(o => o.paymentMethod === 'online').length;
  const cod     = allOrders.filter(o => o.paymentMethod === 'cod' || !o.paymentMethod).length;
  document.getElementById('kpiTotal').textContent   = allOrders.length;
  document.getElementById('kpiRevenue').textContent = revenue.toLocaleString('fr-MA') + ' DH';
  document.getElementById('kpiOnline').textContent  = online;
  document.getElementById('kpiCod').textContent     = cod;
}

function populateCityFilter() {
  const sel = document.getElementById('cityFilter');
  const cities = [...new Set(allOrders.map(o => o.city).filter(Boolean))].sort();
  sel.innerHTML = '<option value="all">Toutes les villes</option>' +
    cities.map(c => `<option value="${escH(c)}">${escH(c)}</option>`).join('');
}

function filterOrders() {
  const q      = document.getElementById('orderSearch').value.toLowerCase();
  const status = document.getElementById('orderFilter').value;
  const city   = document.getElementById('cityFilter').value;
  const filtered = allOrders.filter(o => {
    const matchQ = !q || [o.productName, o.firstName, o.lastName, o.phone, o.city]
      .some(f => (f || '').toLowerCase().includes(q));
    const matchS = status === 'all' || (o.paymentStatus || '').includes(status);
    const matchC = city === 'all' || o.city === city;
    return matchQ && matchS && matchC;
  });
  renderOrdersTable(filtered);
}

function renderOrdersTable(orders) {
  const tbody = document.getElementById('ordersBody');
  if (!orders.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="loading-row">Aucune commande trouvée</td></tr>';
    return;
  }
  tbody.innerHTML = orders.map((o, i) => {
    const status = o.paymentStatus || (o.paymentMethod === 'cod' ? 'COD' : 'En attente');
    const statusClass = {
      'COD': 'status-cod', 'Payé': 'status-paid',
      'En attente': 'status-pending', 'Échoué': 'status-failed'
    }[status] || 'status-pending';
    const payIcon = o.paymentMethod === 'online' ? '💳' : '💵';
    const payLabel = o.paymentMethod === 'online' ? 'En ligne' : 'Livraison';
    return `
    <tr>
      <td style="color:var(--muted);font-size:.75rem">#${allOrders.length - allOrders.indexOf(o)}</td>
      <td style="max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
          title="${escH(o.productName||'')}">
        ${escH((o.productName||'').substring(0,30))}
      </td>
      <td><strong>${escH(o.firstName||'')} ${escH(o.lastName||'')}</strong></td>
      <td dir="ltr" style="font-size:.8rem">${escH(o.phone||'—')}</td>
      <td>${escH(o.city||'—')}</td>
      <td><strong style="color:var(--gold)">${o.productPrice||0} DH</strong></td>
      <td><span class="pay-badge">${payIcon} ${payLabel}</span></td>
      <td><span class="status-badge ${statusClass}">${escH(status)}</span></td>
      <td style="font-size:.72rem;color:var(--muted)">${escH((o.timestamp||'').split(' ')[0]||'—')}</td>
      <td>
        <div class="row-actions">
          <button class="act-btn" onclick="viewOrderDetail(${allOrders.indexOf(o)})">Voir</button>
          ${o.paymentMethod === 'online' && status !== 'Payé'
            ? `<button class="act-btn success" onclick="markPaid('${o.id}')">Payé</button>` : ''}
          <button class="act-btn danger" onclick="confirmDeleteOrder('${o.id}')">✕</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

async function markPaid(orderId) {
  try {
    await fetch(`${API}/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Payé' }),
    });
    toast('Commande marquée comme Payée ✓', 'success');
    loadOrders();
  } catch { toast('Erreur lors de la mise à jour', 'error'); }
}

// ORDER DETAIL
function viewOrderDetail(idx) {
  const o = allOrders[idx];
  if (!o) return;
  const status = o.paymentStatus || (o.paymentMethod === 'cod' ? 'COD' : 'En attente');
  const statusClass = {
    'COD':'status-cod','Payé':'status-paid','En attente':'status-pending','Échoué':'status-failed'
  }[status] || 'status-pending';

  document.getElementById('orderDetailContent').innerHTML = `
    <div class="od-field od-full">
      <span class="od-label">Produit</span>
      <span class="od-value" style="font-size:1.1rem;color:var(--gold)">${escH(o.productName||'—')}</span>
    </div>
    <div class="od-field">
      <span class="od-label">Prénom</span>
      <span class="od-value">${escH(o.firstName||'—')}</span>
    </div>
    <div class="od-field">
      <span class="od-label">Nom</span>
      <span class="od-value">${escH(o.lastName||'—')}</span>
    </div>
    <div class="od-field">
      <span class="od-label">Téléphone</span>
      <span class="od-value" dir="ltr">${escH(o.phone||'—')}</span>
    </div>
    <div class="od-field">
      <span class="od-label">Ville</span>
      <span class="od-value">${escH(o.city||'—')}</span>
    </div>
    <div class="od-field od-full">
      <span class="od-label">Adresse</span>
      <span class="od-value">${escH(o.address||'—')}</span>
    </div>
    <div class="od-field">
      <span class="od-label">Montant</span>
      <span class="od-value" style="color:var(--gold);font-size:1.2rem">${o.productPrice||0} DH</span>
    </div>
    <div class="od-field">
      <span class="od-label">Statut</span>
      <span class="status-badge ${statusClass}" style="display:inline-flex;margin-top:.25rem">${escH(status)}</span>
    </div>
    <div class="od-field">
      <span class="od-label">Paiement</span>
      <span class="od-value">${o.paymentMethod === 'online' ? '💳 En ligne (Payzone)' : '💵 À la livraison (COD)'}</span>
    </div>
    <div class="od-field">
      <span class="od-label">Date</span>
      <span class="od-value" style="font-size:.8rem">${escH(o.timestamp||'—')}</span>
    </div>
    ${o.note ? `<div class="od-field od-full">
      <span class="od-label">Note client</span>
      <span class="od-value" style="font-style:italic">${escH(o.note)}</span>
    </div>` : ''}
  `;

  // WhatsApp button
  const phone = (o.phone || '').replace(/\D/g, '');
  const waPhone = phone.startsWith('0') ? '212' + phone.slice(1) : phone;
  const waMsg = encodeURIComponent(
    `Bonjour ${o.firstName || ''}, votre commande La Bourgeoise® — ${o.productName || ''} (${o.productPrice||0} DH) est confirmée. Nous vous contacterons pour la livraison. Merci !`
  );
  document.getElementById('detailWhatsApp').onclick = () =>
    window.open(`https://wa.me/${waPhone}?text=${waMsg}`, '_blank');

  document.getElementById('orderDetailModal').classList.add('open');
}

function closeOrderDetail() {
  document.getElementById('orderDetailModal').classList.remove('open');
}

// DELETE ORDER
function confirmDeleteOrder(orderId) {
  openConfirm(
    'Supprimer la commande ?',
    'Cette action est irréversible.',
    async () => {
      try {
        await fetch(`${API}/api/orders/${orderId}`, { method: 'DELETE' });
      } catch {}
      allOrders = allOrders.filter(o => o.id !== orderId);
      localStorage.setItem('lb_orders_v2', JSON.stringify(allOrders));
      renderOrdersTable(allOrders);
      updateKPIs();
      document.getElementById('ordersBadge').textContent = allOrders.length;
      toast('Commande supprimée', 'success');
    }
  );
}

// ─── PRODUCTS ─────────────────────────────────────────────────────
const DEFAULT_PRODUCTS = [
  { id:'p1',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret S',       category:'مجموعة', catFr:'Coffrets Mixtes', price:299,  emoji:'🌹', badge:'Nouveau', stock:5, description:'Flowerbox roses naturelles + Coffret chocolat belge + Dattes Majhool fourrées' },
  { id:'p2',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret M',       category:'مجموعة', catFr:'Coffrets Mixtes', price:399,  emoji:'🌸', badge:'Nouveau', stock:8, description:'Flowerbox + Chocolat belge + Dattes Majhool Premium — Taille M' },
  { id:'p3',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret L',       category:'مجموعة', catFr:'Coffrets Mixtes', price:499,  emoji:'🎁', badge:'Nouveau', stock:6, description:'Flowerbox + Chocolat belge + Dattes Majhool Premium — Taille L' },
  { id:'p4',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Coffret XL Promo',category:'مجموعة', catFr:'Coffrets Mixtes', price:999,  oldPrice:1200, emoji:'🍫', badge:'Promo',   stock:3, description:'Flowerbox + Chocolat belge + Dattes Majhool Jumbo — Grande taille −16%' },
  { id:'p5',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Prestige 979',    category:'مجموعة', catFr:'Coffrets Mixtes', price:979,  emoji:'🌺', badge:'Nouveau', stock:2, description:'Flowerbox + Chocolat belge + Dattes Majhool Premium Jumbo de Tafilalte' },
  { id:'p6',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'XL 1549',         category:'مجموعة', catFr:'Coffrets Mixtes', price:1549, emoji:'💐', badge:'Nouveau', stock:4, description:'Flowerbox + Chocolat belge + Dattes Majhool — Format XL' },
  { id:'p7',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'XXL 2189',        category:'مجموعة', catFr:'Coffrets Mixtes', price:2189, emoji:'🎀', badge:'Nouveau', stock:1, description:'Flowerbox + Chocolat belge + Dattes Majhool — Format XXL Premium' },
  { id:'p8',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Collection 2299', category:'مجموعة', catFr:'Coffrets Mixtes', price:2299, emoji:'👑', badge:'Nouveau', stock:2, description:'Flowerbox + Chocolat belge + Dattes Majhool — Collection Prestige' },
  { id:'p9',  name:'Flowerbox · Chocolaterie · Datterie', nameShort:'Ultimate 2499',   category:'مجموعة', catFr:'Coffrets Mixtes', price:2499, emoji:'✨', badge:'Nouveau', stock:1, description:'Ultimate Prestige — Flowerbox + Chocolat + Dattes Majhool' },
  { id:'p10', name:"L'Art D'Offrir",                      nameShort:"L'Art D'Offrir",  category:'هدايا',  catFr:"Art d'Offrir",   price:1199, emoji:'🎁', badge:'Nouveau', stock:10, description:"Collection cadeau premium personnalisée by La Bourgeoise" },
  { id:'p11', name:'Pack Pyramide Chocolat Belge',        nameShort:'Pyramide Belge',  category:'شوكولاتة',catFr:'Chocolaterie',  price:1199, emoji:'🍫', badge:'Exclusif', stock:5, description:'+30 sortes de chocolats belges artisanaux : praliné, ganache, guanduja…' },
];

async function loadAdminProducts() {
  const grid = document.getElementById('adminProductsGrid');
  grid.innerHTML = '<div style="padding:3rem;text-align:center;color:var(--muted)"><div class="mini-spinner" style="margin:auto"></div></div>';
  try {
    const res = await fetch(`${API}/api/products`);
    if (!res.ok) throw new Error();
    allProducts = await res.json();
    if (!allProducts.length) allProducts = DEFAULT_PRODUCTS;
  } catch {
    allProducts = JSON.parse(localStorage.getItem('lb_products_v2') || JSON.stringify(DEFAULT_PRODUCTS));
  }
  renderAdminProducts();
}

function renderAdminProducts() {
  const grid = document.getElementById('adminProductsGrid');
  if (!allProducts.length) {
    grid.innerHTML = '<div style="padding:3rem;text-align:center;color:var(--muted)">Aucun produit</div>';
    return;
  }
  grid.innerHTML = allProducts.map((p, i) => `
    <div class="ap-card-modern">
      <div class="ap-image">
        ${p.image 
          ? `<img src="${escH(p.image)}" alt="${escH(p.nameShort || p.name)}" style="width:100%;height:100%;object-fit:cover;"/>`
          : `<div class="ap-placeholder">${p.emoji || '🍫'}</div>`
        }
        ${p.badge ? `<div class="ap-badge">${escH(p.badge)}</div>` : ''}
        ${p.stock !== undefined ? `<div style="position:absolute;top:4px;right:4px;background:rgba(0,0,0,0.6);color:#fff;padding:4px 8px;border-radius:3px;font-size:0.75rem;">📦 ${p.stock}</div>` : ''}
      </div>
      <div class="ap-content">
        <div class="ap-category">${escH(p.catFr || p.category || '')}</div>
        <div class="ap-title">${escH(p.nameShort || p.name)}</div>
        <div class="ap-price-tag">
          ${p.oldPrice ? `<span class="ap-old-price">${p.oldPrice} DH</span>` : ''}
          <span class="ap-current-price">${p.price} DH</span>
        </div>
        <div class="ap-buttons">
          <button class="ap-edit-btn" onclick="editProduct(${i})" title="Modifier">✏️ Modifier</button>
          <button class="ap-delete-btn" onclick="confirmDeleteProduct(${i})" title="Supprimer">🗑 Supprimer</button>
        </div>
      </div>
    </div>
  `).join('');
}

function openProductModal(editIdxParam) {
  document.getElementById('pmTitle').textContent =
    editIdxParam !== undefined ? 'Modifier le produit' : 'Ajouter un produit';
  document.getElementById('editIdx').value = editIdxParam !== undefined ? editIdxParam : '';

  if (editIdxParam !== undefined) {
    const p = allProducts[editIdxParam];
    document.getElementById('pName').value      = p.name || '';
    document.getElementById('pNameShort').value = p.nameShort || '';
    document.getElementById('pCategory').value  = p.category || 'مجموعة';
    document.getElementById('pPrice').value     = p.price || '';
    document.getElementById('pOldPrice').value  = p.oldPrice || '';
    document.getElementById('pDesc').value      = p.description || '';
    document.getElementById('pEmoji').value     = p.emoji || '';
    document.getElementById('pBadge').value     = p.badge || '';
    document.getElementById('pImage').value     = p.image || '';
    document.getElementById('pStock').value     = p.stock || 0;
    
    // Afficher la prévisualisation
    if (p.image) {
      document.getElementById('previewImg').src = p.image;
      document.getElementById('previewImg').style.display = 'block';
    }
  } else {
    document.getElementById('productForm').reset();
    document.getElementById('previewImg').style.display = 'none';
  }
  
  document.getElementById('productModal').classList.add('open');
}

// Gérer l'upload d'image
document.getElementById('pImageFile')?.addEventListener('change', async function(e) {
  const file = e.target.files[0];
  if (!file) return;

  // Prévisualisation locale
  const reader = new FileReader();
  reader.onload = function(event) {
    document.getElementById('previewImg').src = event.target.result;
    document.getElementById('previewImg').style.display = 'block';
  };
  reader.readAsDataURL(file);

  // Upload au serveur
  const formData = new FormData();
  formData.append('image', file);

  try {
    const res = await fetch(`${API}/api/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (data.ok) {
      document.getElementById('pImage').value = data.image;
      console.log('✓ Image uploadée:', data.image);
    } else {
      toast('Erreur lors de l\'upload', 'error');
    }
  } catch (err) {
    console.error('Upload error:', err);
    toast('Erreur lors de l\'upload', 'error');
  }
});

function editProduct(i) { openProductModal(i); }
function closeProductModal() { document.getElementById('productModal').classList.remove('open'); }

async function saveProduct(e) {
  e.preventDefault();
  const idx = document.getElementById('editIdx').value;
  const catVal = document.getElementById('pCategory').value;
  const catMap = { 'مجموعة':'Coffrets Mixtes', 'شوكولاتة':'Chocolaterie', 'هدايا':"Art d'Offrir" };

  const product = {
    id:          idx !== '' ? (allProducts[idx]?.id || `p${Date.now()}`) : `p${Date.now()}`,
    name:        document.getElementById('pName').value.trim(),
    nameShort:   document.getElementById('pNameShort').value.trim(),
    category:    catVal,
    catFr:       catMap[catVal] || catVal,
    price:       Number(document.getElementById('pPrice').value),
    oldPrice:    Number(document.getElementById('pOldPrice').value) || null,
    stock:       Number(document.getElementById('pStock').value) || 0,
    description: document.getElementById('pDesc').value.trim(),
    emoji:       document.getElementById('pEmoji').value.trim() || '🍫',
    badge:       document.getElementById('pBadge').value.trim() || null,
    image:       document.getElementById('pImage').value.trim() || null,
  };

  try {
    if (idx !== '') {
      await fetch(`${API}/api/products/${product.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      allProducts[idx] = product;
    } else {
      const res = await fetch(`${API}/api/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      const saved = await res.json();
      allProducts.push(saved.id ? saved : product);
    }
  } catch {
    if (idx !== '') allProducts[idx] = product;
    else allProducts.push(product);
    localStorage.setItem('lb_products_v2', JSON.stringify(allProducts));
  }

  closeProductModal();
  renderAdminProducts();
  toast(idx !== '' ? 'Produit modifié ✓' : 'Produit ajouté ✓', 'success');
}

function confirmDeleteProduct(i) {
  openConfirm(
    'Supprimer ce produit ?',
    `"${allProducts[i]?.nameShort || allProducts[i]?.name}" sera supprimé définitivement.`,
    async () => {
      const p = allProducts[i];
      try { await fetch(`${API}/api/products/${p.id}`, { method: 'DELETE' }); } catch {}
      allProducts.splice(i, 1);
      localStorage.setItem('lb_products_v2', JSON.stringify(allProducts));
      renderAdminProducts();
      toast('Produit supprimé', 'success');
    }
  );
}

// ─── ANALYTICS ────────────────────────────────────────────────────
async function loadAnalytics() {
  if (!allOrders.length) await loadOrders();
  if (!allProducts.length) await loadAdminProducts();

  // ─── KPI METRICS ──────────────────────────────────────
  const totalOrders = allOrders.length;
  const totalRevenue = allOrders.reduce((sum, o) => sum + (Number(o.productPrice) || 0), 0);
  const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;
  const totalProductsSold = allOrders.reduce((sum, o) => sum + (Number(o.quantity) || 1), 0);
  
  document.getElementById('kpiOrders').textContent = totalOrders.toLocaleString('fr-MA');
  document.getElementById('kpiRevenue').textContent = totalRevenue.toLocaleString('fr-MA') + ' DH';
  document.getElementById('kpiAverage').textContent = avgOrderValue.toLocaleString('fr-MA') + ' DH';
  document.getElementById('kpiProducts').textContent = totalProductsSold.toLocaleString('fr-MA');

  // ─── CITY CHART ────────────────────────────────────────
  const cityCounts = {};
  allOrders.forEach(o => { if (o.city) cityCounts[o.city] = (cityCounts[o.city] || 0) + 1; });
  const cityLabels = Object.keys(cityCounts).sort((a,b) => cityCounts[b]-cityCounts[a]).slice(0,8);
  const cityVals = cityLabels.map(c => cityCounts[c]);

  if (cityChart) cityChart.destroy();
  const ctxC = document.getElementById('cityChart').getContext('2d');
  cityChart = new Chart(ctxC, {
    type: 'bar',
    data: {
      labels: cityLabels,
      datasets: [{
        data: cityVals,
        backgroundColor: [
          'rgba(201,168,76,0.8)',
          'rgba(201,168,76,0.65)',
          'rgba(201,168,76,0.5)',
          'rgba(201,168,76,0.4)',
          'rgba(201,168,76,0.3)',
          'rgba(201,168,76,0.25)',
          'rgba(201,168,76,0.2)',
          'rgba(201,168,76,0.15)',
        ],
        borderColor: '#C9A84C',
        borderWidth: 0,
        borderRadius: 4,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { 
          ticks: { color: 'rgba(250,246,238,0.6)', font: { family:'Jost', size:11, weight: '500' } },
          grid: { color:'rgba(201,168,76,0.06)' }
        },
        y: {
          ticks: { color: 'rgba(250,246,238,0.6)', font: { family:'Jost', size:11 }, stepSize:1 },
          grid: { color:'rgba(201,168,76,0.06)' }
        }
      }
    }
  });

  // ─── PAYMENT METHOD PIE ────────────────────────────────
  const codCount = allOrders.filter(o => !o.paymentMethod || o.paymentMethod === 'cod').length;
  const onlineCount = allOrders.filter(o => o.paymentMethod === 'online').length;

  if (payChart) payChart.destroy();
  const ctxP = document.getElementById('paymentChart').getContext('2d');
  payChart = new Chart(ctxP, {
    type: 'doughnut',
    data: {
      labels: ['💵 À la livraison', '💳 En ligne'],
      datasets: [{
        data: [codCount, onlineCount],
        backgroundColor: ['rgba(45,122,82,0.8)', 'rgba(26,74,122,0.8)'],
        borderColor: ['#2d7a52', '#1a4a7a'],
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '60%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: 'rgba(250,246,238,0.7)',
            font: { family:'Jost', size:12, weight: '500' },
            padding: 16,
            usePointStyle: true,
            pointStyle: 'circle'
          }
        }
      }
    }
  });

  // ─── TIMELINE (7 DAYS) ────────────────────────────────
  const now = new Date();
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    last7Days.push(d.toISOString().split('T')[0]);
  }
  
  const dayOrders = {};
  last7Days.forEach(d => dayOrders[d] = 0);
  allOrders.forEach(o => {
    if (o.timestamp) {
      const d = o.timestamp.split(' ')[0];
      if (dayOrders[d] !== undefined) dayOrders[d]++;
    }
  });
  
  const timelineLabels = last7Days.map(d => {
    const date = new Date(d);
    return ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'][date.getDay()];
  });
  const timelineVals = last7Days.map(d => dayOrders[d]);

  if (timelineChart) timelineChart.destroy();
  const ctxT = document.getElementById('timelineChart').getContext('2d');
  timelineChart = new Chart(ctxT, {
    type: 'line',
    data: {
      labels: timelineLabels,
      datasets: [{
        data: timelineVals,
        borderColor: '#C9A84C',
        backgroundColor: 'rgba(201,168,76,0.15)',
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#C9A84C',
        pointBorderColor: 'rgba(201,168,76,0.3)',
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          ticks: { color: 'rgba(250,246,238,0.6)', font: { family:'Jost', size:11 } },
          grid: { color:'rgba(201,168,76,0.06)' }
        },
        y: {
          ticks: { color: 'rgba(250,246,238,0.6)', font: { family:'Jost', size:11 }, stepSize:1 },
          grid: { color:'rgba(201,168,76,0.06)' }
        }
      }
    }
  });

  // ─── TOP PRODUCTS ─────────────────────────────────────
  const prodData = {};
  allOrders.forEach(o => {
    const k = o.productName || 'Inconnu';
    if (!prodData[k]) prodData[k] = { count: 0, revenue: 0 };
    prodData[k].count += (Number(o.quantity) || 1);
    prodData[k].revenue += (Number(o.productPrice) || 0);
  });
  
  const topProds = Object.entries(prodData)
    .map(([name, data]) => ({ name, ...data }))
    .sort((a,b) => b.count - a.count)
    .slice(0, 5);
  
  const maxCount = topProds[0]?.count || 1;
  document.getElementById('topProducts').innerHTML = topProds.map((p, i) => `
    <div class="top-item">
      <span class="top-rank">${i+1}</span>
      <div class="top-info">
        <div class="top-name" title="${escH(p.name)}">${escH(p.name.substring(0,32))}${p.name.length>32?'…':''}</div>
        <div class="top-count">
          <span>${p.count} vente${p.count>1?'s':''}</span>
          <span style="color:var(--gold);font-weight:500">${p.revenue.toLocaleString('fr-MA')} DH</span>
        </div>
        <div class="top-bar" style="width:${Math.round((p.count/maxCount)*100)}%"></div>
      </div>
    </div>
  `).join('') || '<p style="color:var(--muted);font-size:.82rem;padding:1rem">Aucune donnée</p>';

  // ─── CATEGORY BREAKDOWN ───────────────────────────────
  const catCounts = {};
  allProducts.forEach(p => {
    const cat = p.catFr || p.category || 'Autre';
    catCounts[cat] = (catCounts[cat] || 0) + 1;
  });
  const catLabels = Object.keys(catCounts);
  const catVals = catLabels.map(c => catCounts[c]);

  if (categoryChart) categoryChart.destroy();
  const ctxCat = document.getElementById('categoryChart').getContext('2d');
  categoryChart = new Chart(ctxCat, {
    type: 'doughnut',
    data: {
      labels: catLabels,
      datasets: [{
        data: catVals,
        backgroundColor: [
          'rgba(201,168,76,0.8)',
          'rgba(184,134,11,0.8)',
          'rgba(210,180,96,0.8)',
        ],
        borderColor: '#C9A84C',
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '55%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: 'rgba(250,246,238,0.7)',
            font: { family:'Jost', size:11 },
            padding: 12,
            usePointStyle: true,
          }
        }
      }
    }
  });

  // ─── STATS SUMMARY ────────────────────────────────────
  const paidOrders = allOrders.filter(o => o.paymentStatus === 'Payé' || o.paymentMethod === 'cod').length;
  const pendingOrders = totalOrders - paidOrders;
  const conversions = allProducts.length > 0 ? Math.round((totalProductsSold / allProducts.length) * 100) : 0;

  document.getElementById('statsSummary').innerHTML = `
    <div class="stat-row">
      <span class="stat-label">📦 Commandes payées</span>
      <span class="stat-value">${paidOrders}/${totalOrders}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">⏳ En attente</span>
      <span class="stat-value">${pendingOrders}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">💰 Revenu moyen/jour</span>
      <span class="stat-value">${Math.round(totalRevenue / 7).toLocaleString('fr-MA')} DH</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">📊 Taux conversion</span>
      <span class="stat-value">${conversions}%</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">🛍️ Produits actifs</span>
      <span class="stat-value">${allProducts.length}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">📍 Villes</span>
      <span class="stat-value">${Object.keys(cityCounts).length}</span>
    </div>
  `;
}

// ─── HEALTH & SETTINGS ────────────────────────────────────────────
async function loadHealth() {
  try {
    const res = await fetch(`${API}/api/health`);
    if (!res.ok) throw new Error();
    const h = await res.json();

    document.getElementById('healthInfo').innerHTML = `
      <div class="health-item">
        <span>Statut</span>
        <span class="${h.status==='ok'?'health-ok':'health-err'}">${h.status==='ok'?'✓ En ligne':'✗ Erreur'}</span>
      </div>
      <div class="health-item">
        <span>Commandes</span>
        <span class="health-ok">${h.orders}</span>
      </div>
      <div class="health-item">
        <span>Produits</span>
        <span class="health-ok">${h.products}</span>
      </div>
      <div class="health-item">
        <span>Payzone</span>
        <span class="${h.payzone?'health-ok':'health-warn'}">${h.payzone?'✓ Configuré':'⚠ Non configuré'}</span>
      </div>
      <div class="health-item">
        <span>Google Sheets</span>
        <span class="${h.sheets?'health-ok':'health-warn'}">${h.sheets?'✓ Configuré':'⚠ Non configuré'}</span>
      </div>
    `;

    document.getElementById('payzoneStatus').innerHTML =
      h.payzone
        ? '<span class="health-ok">✓ Payzone configuré et actif</span>'
        : '<span class="health-warn">⚠ Payzone non configuré — ajoutez les clés dans .env</span>';

    document.getElementById('sheetsStatus').innerHTML =
      h.sheets
        ? '<span class="health-ok">✓ Google Sheets configuré</span>'
        : '<span class="health-warn">⚠ Sheets non configuré — ajoutez service-account.json</span>';

  } catch {
    document.getElementById('healthInfo').innerHTML =
      '<p style="color:var(--muted);font-size:.8rem">Serveur non disponible — lancez <code>npm start</code></p>';
  }
}

// ─── GOOGLE SHEETS SYNC ───────────────────────────────────────────
async function syncSheets() {
  toast('Synchronisation en cours…');
  try {
    const res = await fetch(`${API}/api/sync-sheets`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) toast(`✓ ${data.synced} commandes synchronisées avec Google Sheets`, 'success');
    else throw new Error(data.hint || data.error);
  } catch (err) {
    toast(err.message || 'Erreur de synchronisation', 'error');
  }
}

// ─── SHIPPING FEES ────────────────────────────────────────────────
async function loadShippingFees() {
  const container = document.getElementById('shippingFeesContainer');
  container.innerHTML = '<div class="mini-spinner"></div> Chargement…';

  try {
    const res = await fetch(`${API}/api/shipping-fees`);
    if (!res.ok) throw new Error();
    const fees = await res.json();

    let html = '<div style="display: grid; gap: 1.5rem;">';

    for (const [city, quartiers] of Object.entries(fees)) {
      html += `
        <div class="shipping-city">
          <h4 style="margin: 0 0 1rem 0; color: var(--gold); font-family: 'Cinzel', serif;">${city}</h4>
          <div style="display: grid; gap: 0.5rem;">
      `;

      for (const [quartier, fee] of Object.entries(quartiers)) {
        const isNoDelivery = fee === 0 && quartier.includes('(') === false;
        html += `
          <div class="shipping-row" style="display: flex; justify-content: space-between; align-items: center; padding: 0.5rem; background: rgba(255,255,255,0.02); border-radius: 4px;">
            <span style="flex: 1;">${escH(quartier)}</span>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <input type="number" min="0" value="${fee}" data-city="${city}" data-quartier="${quartier}"
                     style="width: 80px; padding: 0.25rem; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 3px; color: white;"
                     ${isNoDelivery ? 'disabled' : ''}>
              <span>DH</span>
            </div>
          </div>
        `;
      }

      html += '</div></div>';
    }

    html += `
      <div style="margin-top: 1rem;">
        <button class="btn-gold" onclick="saveShippingFees()">Enregistrer les modifications</button>
      </div>
    </div>`;

    container.innerHTML = html;

  } catch (err) {
    container.innerHTML = '<p style="color: #ff6b6b;">Erreur de chargement des frais de livraison</p>';
    console.error(err);
  }
}

async function saveShippingFees() {
  const inputs = document.querySelectorAll('#shippingFeesContainer input[type="number"]');
  const fees = {};

  inputs.forEach(input => {
    const city = input.dataset.city;
    const quartier = input.dataset.quartier;
    const fee = parseInt(input.value) || 0;

    if (!fees[city]) fees[city] = {};
    fees[city][quartier] = fee;
  });

  try {
    const res = await fetch(`${API}/api/shipping-fees`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fees)
    });

    if (res.ok) {
      toast('Frais de livraison mis à jour ✓', 'success');
    } else {
      throw new Error();
    }
  } catch {
    toast('Erreur lors de la sauvegarde', 'error');
  }
}

// ─── CONFIRM MODAL ────────────────────────────────────────────────
function openConfirm(title, msg, onOk) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMsg').textContent   = msg;
  document.getElementById('confirmOkBtn').onclick = () => { onOk(); closeConfirm(); };
  document.getElementById('confirmModal').classList.add('open');
}
function closeConfirm() {
  document.getElementById('confirmModal').classList.remove('open');
}

// Close modals on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) {
      overlay.classList.remove('open');
    }
  });
});

// ─── TOAST ────────────────────────────────────────────────────────
function toast(msg, type = '') {
  const t = document.getElementById('adminToast');
  t.textContent = msg;
  t.className = `toast${type ? ' '+type : ''} show`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 4000);
}

// ─── HELPERS ──────────────────────────────────────────────────────
function escH(s) {
  return String(s || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
