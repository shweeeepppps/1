// ================================================================
//  LA BOURGEOISE — Cart Management
//  localStorage-based shopping cart system
// ================================================================

const CART_KEY = 'labourgeoise_cart';

/**
 * Add product to cart or increase quantity if already in cart
 */
function addToCart(product) {
  if (!product || !product.id || product.price === undefined || product.price === null) {
    console.error('Invalid product:', product);
    return;
  }

  const cart = getCart();
  const existingItem = cart.find(item => item.id === product.id);
  const itemImage = product.image || (Array.isArray(product.images) && product.images[0]) || '';
  const itemNameShort = product.nameShort || product.name || '';

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name || '',
      nameShort: itemNameShort,
      price: product.price,
      image: itemImage,
      category: product.category || '',
      catFr: product.catFr || '',
      quantity: 1,
    });
  }

  saveCart(cart);
  updateCartBadge();
  showCartNotification(product.nameShort || product.name);
}

/**
 * Get cart from localStorage
 */
function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  } catch {
    return [];
  }
}

/**
 * Save cart to localStorage
 */
function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  // Notify other tabs
  window.dispatchEvent(new Event('cartUpdated'));
}

/**
 * Remove item from cart
 */
function removeFromCart(productId) {
  let cart = getCart();
  cart = cart.filter(item => item.id !== productId);
  saveCart(cart);
  if (document.getElementById('cartItems')) {
    renderCart();
  }
}

/**
 * Update item quantity
 */
function updateQuantity(productId, quantity) {
  const cart = getCart();
  const item = cart.find(item => item.id === productId);

  if (item) {
    if (quantity <= 0) {
      removeFromCart(productId);
    } else {
      item.quantity = Math.max(1, Math.min(quantity, 99));
      saveCart(cart);
      renderCart();
    }
  }
}

/**
 * Update cart badge count
 */
function updateCartBadge() {
  const badge = document.getElementById('cartBadge');
  if (badge) {
    const cart = getCart();
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    badge.textContent = count;
  }
}

/**
 * Render cart page
 */
function renderCart() {
  const cart = getCart();
  const container = document.getElementById('cartItems');

  if (!container) return;

  if (cart.length === 0) {
    container.className = 'cart-items empty';
    container.innerHTML = `
      <div class="empty-state">
        <p style="font-size: 3rem; margin-bottom: 1rem;">🛒</p>
        <h2 style="font-size: 1.5rem; margin-bottom: 0.5rem;">Panier vide</h2>
        <p>Commencez à ajouter des produits!</p>
        <a href="/products" class="btn" style="display: inline-block; margin-top: 1.5rem;">Parcourir les produits</a>
      </div>
    `;
    document.getElementById('cartSummary').style.display = 'none';
    updateCartBadge();
    return;
  }

  document.getElementById('cartSummary').style.display = 'block';
  container.className = 'cart-items';
  container.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="item-image">
        ${item.image
          ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.nameShort)}"/>`
          : `<div style="display: flex; align-items: center; justify-content: center; height: 100%; font-size: 2rem;">🍫</div>`
        }
      </div>
      <div class="item-details">
        <div class="item-category">${escapeHtml(item.catFr || item.category || '')}</div>
        <div class="item-name">${escapeHtml(item.nameShort || item.name)}</div>
        <div class="item-price">${item.price} DH</div>
        <div class="item-actions">
          <div class="qty-control">
            <button type="button" class="qty-btn" onclick="updateQuantity('${item.id}', ${item.quantity - 1})">−</button>
            <input type="number" class="qty-input" value="${item.quantity}" min="1" max="99" onchange="updateQuantity('${item.id}', this.value)">
            <button type="button" class="qty-btn" onclick="updateQuantity('${item.id}', ${item.quantity + 1})">+</button>
          </div>
          <button type="button" class="remove-btn" onclick="removeFromCart('${item.id}')">✕</button>
        </div>
      </div>
    </div>
  `).join('');

  updateCartSummary(cart);
  updateCartBadge();
}

/**
 * Update cart summary
 */
function updateCartSummary(cart) {
  let subtotal = 0;
  let itemCount = 0;

  cart.forEach(item => {
    subtotal += item.price * item.quantity;
    itemCount += item.quantity;
  });

  document.getElementById('itemCount').textContent = itemCount;
  document.getElementById('subtotal').textContent = subtotal + ' DH';
  document.getElementById('total').textContent = subtotal + ' DH';
}

/**
 * Show notification when product added to cart
 */
function showCartNotification(productName) {
  // Create notification element
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 100px;
    right: 20px;
    background: #d4af37;
    color: #0f0e0e;
    padding: 1rem 1.5rem;
    border-radius: 4px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    font-weight: 600;
    z-index: 10000;
    animation: slideIn 0.3s ease-out;
    max-width: 300px;
  `;

  notification.textContent = `✓ ${productName} ajouté au panier`;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out';
    setTimeout(() => notification.remove(), 300);
  }, 2500);
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Go to checkout
 */
function goToCheckout() {
  const cart = getCart();
  if (cart.length === 0) {
    alert('Votre panier est vide');
    return;
  }
  window.location.href = '/checkout';
}

/**
 * Clear entire cart
 */
function clearCart() {
  if (confirm('Êtes-vous sûr de vouloir vider le panier?')) {
    localStorage.removeItem(CART_KEY);
    updateCartBadge();
    if (document.getElementById('cartItems')) {
      renderCart();
    }
  }
}

// Initialize cart badge and render cart on page load
document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  renderCart();
});

// Update badge and cart when storage is modified in other tabs
window.addEventListener('storage', (e) => {
  if (e.key === CART_KEY) {
    updateCartBadge();
    renderCart();
  }
});

// Add CSS animations
if (!document.getElementById('cartAnimations')) {
  const style = document.createElement('style');
  style.id = 'cartAnimations';
  style.textContent = `
    @keyframes slideIn {
      from {
        transform: translateX(400px);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }

    @keyframes slideOut {
      from {
        transform: translateX(0);
        opacity: 1;
      }
      to {
        transform: translateX(400px);
        opacity: 0;
      }
    }
  `;
  document.head.appendChild(style);
}
