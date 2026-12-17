// Shopping Cart System
class ShoppingCart {
  constructor() {
    this.items = this.loadCart();
    this.init();
  }

  init() {
    this.createCartHTML();
    this.bindEvents();
    this.updateCart();
  }

  createCartHTML() {
    if (document.getElementById("cart-sidebar")) return;

    const cartHTML = `
      <!-- Cart Overlay -->
      <div id="cart-overlay" class="cart-overlay"></div>

      <!-- Cart Sidebar -->
      <aside id="cart-sidebar" class="cart-sidebar" aria-label="Shopping Cart">
        <!-- Cart Header -->
        <div class="cart-header">
          <h2 class="cart-title">Cart</h2>
          <button type="button" class="cart-close-btn" id="cart-close-btn" aria-label="Close cart">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#292D32" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <!-- Cart Items -->
        <div id="cart-items-container" class="cart-items-container"></div>

        <!-- Cart Footer -->
        <div class="cart-footer">
          <div class="cart-total">
            <span class="total-label">Total:</span>
            <span id="cart-total-price" class="total-price">$0.00</span>
          </div>
          <button type="button" class="checkout-btn" id="cart-checkout-btn">Checkout</button>
        </div>
      </aside>
    `;

    document.body.insertAdjacentHTML("beforeend", cartHTML);
  }

  bindEvents() {
    const overlay = document.getElementById("cart-overlay");
    const closeBtn = document.getElementById("cart-close-btn");
    const checkoutBtn = document.getElementById("cart-checkout-btn");
    const container = document.getElementById("cart-items-container");

    if (overlay) overlay.addEventListener("click", closeCart);
    if (closeBtn) closeBtn.addEventListener("click", closeCart);
    if (checkoutBtn) checkoutBtn.addEventListener("click", checkout);

    if (container) {
      container.addEventListener("click", (e) => {
        const target = e.target.closest("[data-action]");
        if (!target) return;

        const action = target.dataset.action;
        const itemId = target.dataset.id;
        if (!itemId) return;

        const item = this.items.find((i) => String(i.id) === String(itemId));
        if (!item) return;

        if (action === "decrease") {
          this.updateQuantity(itemId, item.quantity - 1);
        } else if (action === "increase") {
          this.updateQuantity(itemId, item.quantity + 1);
        } else if (action === "remove") {
          this.removeItem(itemId);
        }
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const sidebar = document.getElementById("cart-sidebar");
        if (sidebar && sidebar.classList.contains("active")) {
          closeCart();
        }
      }
    });
  }

  parsePrice(value) {
    if (window.FioriUtils) return window.FioriUtils.parsePrice(value);
    if (typeof value === "number") return Number.isFinite(value) ? value : 0;
    const parsed = parseFloat(String(value || "").replace(/[^0-9.-]+/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  loadCart() {
    try {
      const saved = localStorage.getItem("fioriCart");
      const parsed = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && item.id !== undefined && item.name)
        .map((item) => ({
          id: String(item.id),
          name: String(item.name),
          price: `$${this.parsePrice(item.price).toFixed(2)}`,
          quantity: Math.max(1, parseInt(item.quantity, 10) || 1)
        }));
    } catch {
      return [];
    }
  }

  saveCart() {
    localStorage.setItem("fioriCart", JSON.stringify(this.items));
    window.dispatchEvent(new CustomEvent("fioriCartUpdated", { detail: this.items }));
  }

  addItem(product) {
    if (!product || product.id === undefined || !product.name) return;

    const id = String(product.id);
    const qty = Math.max(1, parseInt(product.quantity, 10) || 1);
    const formattedPrice = `$${this.parsePrice(product.price).toFixed(2)}`;
    const existingItem = this.items.find((item) => String(item.id) === id);

    if (existingItem) {
      existingItem.quantity += qty;
    } else {
      this.items.push({
        id,
        name: String(product.name),
        price: formattedPrice,
        quantity: qty
      });
    }

    this.saveCart();
    this.updateCart();
    this.showNotification("Item added to cart!");
  }

  removeItem(productId) {
    const id = String(productId);
    this.items = this.items.filter((item) => String(item.id) !== id);
    this.saveCart();
    this.updateCart();
  }

  updateQuantity(productId, newQuantity) {
    const id = String(productId);
    const item = this.items.find((entry) => String(entry.id) === id);
    if (!item) return;

    const parsedQty = parseInt(newQuantity, 10);
    item.quantity = Number.isFinite(parsedQty) ? Math.max(1, parsedQty) : 1;
    this.saveCart();
    this.updateCart();
  }

  clearCart() {
    this.items = [];
    localStorage.removeItem("fioriCart");
    this.updateCart();
    window.dispatchEvent(new CustomEvent("fioriCartUpdated", { detail: this.items }));
  }

  getTotal() {
    return this.items.reduce((total, item) => {
      return total + this.parsePrice(item.price) * item.quantity;
    }, 0);
  }

  getItemCount() {
    return this.items.reduce((count, item) => count + item.quantity, 0);
  }

  updateCart() {
    const container = document.getElementById("cart-items-container");
    const totalElement = document.getElementById("cart-total-price");

    this.updateCartBadge();
    if (!container || !totalElement) return;

    container.textContent = "";

    if (this.items.length === 0) {
      const emptyDiv = document.createElement("div");
      emptyDiv.className = "empty-cart";
      const p = document.createElement("p");
      p.textContent = "Your cart is empty";
      emptyDiv.appendChild(p);
      container.appendChild(emptyDiv);
      totalElement.textContent = "$0.00";
      return;
    }

    const fragment = document.createDocumentFragment();
    this.items.forEach((item) => {
      const itemEl = document.createElement("div");
      itemEl.className = "cart-item";

      const details = document.createElement("div");
      details.className = "cart-item-details";

      const nameEl = document.createElement("h3");
      nameEl.className = "cart-item-name";
      nameEl.textContent = item.name;

      const priceEl = document.createElement("p");
      priceEl.className = "cart-item-price";
      priceEl.textContent = `$${this.parsePrice(item.price).toFixed(2)}`;

      const qtyRow = document.createElement("div");
      qtyRow.className = "cart-item-quantity";

      const decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.className = "qty-btn-small";
      decBtn.textContent = "-";
      decBtn.dataset.action = "decrease";
      decBtn.dataset.id = item.id;
      decBtn.disabled = item.quantity <= 1;
      decBtn.setAttribute("aria-label", `Decrease quantity of ${item.name}`);

      const qtySpan = document.createElement("span");
      qtySpan.className = "qty-display";
      qtySpan.textContent = String(item.quantity);

      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.className = "qty-btn-small";
      incBtn.textContent = "+";
      incBtn.dataset.action = "increase";
      incBtn.dataset.id = item.id;
      incBtn.setAttribute("aria-label", `Increase quantity of ${item.name}`);

      qtyRow.append(decBtn, qtySpan, incBtn);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "remove-btn";
      removeBtn.textContent = "Remove";
      removeBtn.dataset.action = "remove";
      removeBtn.dataset.id = item.id;

      details.append(nameEl, priceEl, qtyRow, removeBtn);
      itemEl.appendChild(details);
      fragment.appendChild(itemEl);
    });

    container.appendChild(fragment);
    totalElement.textContent = `$${this.getTotal().toFixed(2)}`;
  }

  updateCartBadge() {
    const badge = document.getElementById("cart-badge");
    const count = this.getItemCount();

    if (badge) {
      badge.textContent = String(count);
      badge.style.display = count > 0 ? "flex" : "none";
    }
  }

  showNotification(message) {
    const existing = document.querySelector(".cart-notification");
    if (existing) existing.remove();

    const notification = document.createElement("div");
    notification.className = "cart-notification";
    notification.setAttribute("role", "status");
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => notification.classList.add("show"), 10);
    setTimeout(() => {
      notification.classList.remove("show");
      setTimeout(() => notification.remove(), 300);
    }, 2000);
  }
}

// Global cart instance
let cart;

function initCartInstance() {
  if (!cart) {
    cart = new ShoppingCart();
    window.cart = cart;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCartInstance);
} else {
  initCartInstance();
}

// Cart UI Functions
function openCart() {
  const overlay = document.getElementById("cart-overlay");
  const sidebar = document.getElementById("cart-sidebar");
  if (!overlay || !sidebar) return;
  overlay.classList.add("active");
  sidebar.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeCart() {
  const overlay = document.getElementById("cart-overlay");
  const sidebar = document.getElementById("cart-sidebar");
  if (!overlay || !sidebar) return;
  overlay.classList.remove("active");
  sidebar.classList.remove("active");
  document.body.style.overflow = "";
}

function checkout() {
  if (!cart || cart.items.length === 0) {
    if (window.FioriUtils) {
      window.FioriUtils.showToast("Your cart is empty!", "error");
    } else {
      alert("Your cart is empty!");
    }
    return;
  }

  cart.saveCart();
  const target = window.FioriUtils
    ? window.FioriUtils.resolveHtmlPath("checkout.html")
    : "checkout.html";
  window.location.href = target;
}

window.openCart = openCart;
window.closeCart = closeCart;
window.checkout = checkout;
