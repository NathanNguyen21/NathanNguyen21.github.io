document.addEventListener("DOMContentLoaded", () => {
  const summaryContainer = document.getElementById("checkout-summary");
  const subtotalAmount = document.getElementById("subtotal-amount");
  const totalAmount = document.getElementById("total-amount");
  const shippingEl = document.getElementById("shipping-amount");
  const taxEl = document.getElementById("tax-amount");
  const successMessage = document.getElementById("success-message");
  const placeBtn = document.getElementById("place-order-btn");

  const SHIPPING_RATE = 7.99;
  const FREE_SHIPPING_THRESHOLD = 44.99;
  const TAX_RATE = 0.08875;

  let currentSubtotal = 0;
  let currentShipping = 0;
  let currentTax = 0;

  function getCartItems() {
    const utils = window.FioriUtils;
    const raw = localStorage.getItem("fioriCart");
    const parsed = utils ? utils.safeJsonParse(raw, []) : [];
    return Array.isArray(parsed) ? parsed : [];
  }

  function parsePrice(value) {
    if (window.FioriUtils) return window.FioriUtils.parsePrice(value);
    return typeof value === "string"
      ? parseFloat(value.replace(/[^0-9.-]+/g, "")) || 0
      : Number(value) || 0;
  }

  // Render cart info safely and keep in sync with sidebar edits
  function renderCart() {
    const items = getCartItems();
    let subtotal = 0;
    summaryContainer.textContent = "";

    if (items.length === 0) {
      const p = document.createElement("p");
      p.textContent = "Your cart is empty.";
      summaryContainer.appendChild(p);
    } else {
      const fragment = document.createDocumentFragment();
      items.forEach((item) => {
        const price = parsePrice(item.price);
        const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
        const lineTotal = price * qty;
        subtotal += lineTotal;

        const div = document.createElement("div");
        div.className = "summary-line";

        const labelSpan = document.createElement("span");
        labelSpan.textContent = `${item.name} × ${qty}`;

        const priceSpan = document.createElement("span");
        priceSpan.textContent = `$${lineTotal.toFixed(2)}`;

        div.append(labelSpan, priceSpan);
        fragment.appendChild(div);
      });
      summaryContainer.appendChild(fragment);
    }

    // Shipping is $0 when cart is empty or qualifies for free delivery
    const shipping =
      subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_RATE;
    const tax = subtotal * TAX_RATE;

    currentSubtotal = subtotal;
    currentShipping = shipping;
    currentTax = tax;

    subtotalAmount.textContent = `$${subtotal.toFixed(2)}`;
    if (subtotal === 0) {
      shippingEl.textContent = "$0.00";
    } else {
      shippingEl.textContent = shipping === 0 ? "Free" : `$${shipping.toFixed(2)}`;
    }

    if (taxEl) taxEl.textContent = `$${tax.toFixed(2)}`;
    totalAmount.textContent = `$${(subtotal + shipping + tax).toFixed(2)}`;
  }

  renderCart();
  window.addEventListener("fioriCartUpdated", renderCart);

  // Show inline errors
  function showError(el, msg) {
    const err = document.createElement("p");
    err.className = "error-msg";
    err.textContent = msg;
    el.insertAdjacentElement("afterend", err);
  }

  function isValidExpiry(value) {
    const match = value.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!match) return false;
    const expMonth = parseInt(match[1], 10);
    const expYear = 2000 + parseInt(match[2], 10);
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    return expYear > currentYear || (expYear === currentYear && expMonth >= currentMonth);
  }

  // Validate all fields
  function validateFields() {
    let valid = true;
    document.querySelectorAll(".error-msg").forEach((e) => e.remove());

    const fields = [
      {
        el: document.getElementById("full-name"),
        validate: (v) => /^[\p{L}][\p{L}'’.-]*(\s+[\p{L}][\p{L}'’.-]*)+$/u.test(v),
        msg: "Enter your first and last name"
      },
      {
        el: document.getElementById("email"),
        validate: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
        msg: "Enter a valid email"
      },
      {
        el: document.getElementById("phone"),
        clean: (v) => v.replace(/[\s().+-]/g, ""),
        validate: (v) => /^\d{10,15}$/.test(v),
        msg: "Enter a valid phone number (10-15 digits)"
      },
      {
        el: document.getElementById("street"),
        validate: (v) => /^\d+\s+.{2,}$/.test(v),
        msg: "Enter a valid street address (e.g., 123 Main St)"
      },
      {
        el: document.getElementById("city"),
        validate: (v) => v.length >= 2,
        msg: "Enter a valid city"
      },
      {
        el: document.getElementById("state"),
        validate: (v) => v.length >= 2,
        msg: "Enter a valid state or province"
      },
      {
        el: document.getElementById("postal"),
        validate: (v) => /^[A-Za-z0-9\s-]{3,10}$/.test(v),
        msg: "Enter a valid postal code"
      },
      {
        el: document.getElementById("country"),
        validate: (v) => v.length >= 2,
        msg: "Enter a valid country"
      },
      {
        el: document.getElementById("card-name"),
        validate: (v) => /^[\p{L}][\p{L}'’.-]*(\s+[\p{L}][\p{L}'’.-]*)+$/u.test(v),
        msg: "Enter a valid cardholder name"
      },
      {
        el: document.getElementById("card-number"),
        clean: (v) => v.replace(/[\s-]+/g, ""),
        validate: (v) => /^\d{13,19}$/.test(v),
        msg: "Enter a valid card number"
      },
      {
        el: document.getElementById("expiry"),
        validate: isValidExpiry,
        msg: "Enter a valid, non-expired date (MM/YY)"
      },
      {
        el: document.getElementById("cvv"),
        validate: (v) => /^\d{3,4}$/.test(v),
        msg: "Enter a valid 3 or 4-digit CVV"
      }
    ];

    fields.forEach((f) => {
      if (!f.el) return;
      let value = f.el.value.trim();
      if (!value) {
        showError(f.el, "This field is required");
        valid = false;
        return;
      }
      if (f.clean) value = f.clean(value);
      if (!f.validate(value)) {
        showError(f.el, f.msg);
        valid = false;
      }
    });

    return valid;
  }

  // Place order
  placeBtn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();

    successMessage.style.display = "none";

    if (!validateFields()) return;

    const user = window.FioriUtils ? window.FioriUtils.getStoredUser() : null;
    if (!user || !user.customerId) {
      const err = document.createElement("p");
      err.className = "error-msg";
      err.textContent = "Please sign in to place an order.";
      placeBtn.insertAdjacentElement("beforebegin", err);
      return;
    }

    const items = getCartItems();
    if (items.length === 0) {
      const err = document.createElement("p");
      err.className = "error-msg";
      err.textContent = "Your cart is empty. Add items before checking out.";
      placeBtn.insertAdjacentElement("beforebegin", err);
      return;
    }

    const grandTotal = Number((currentSubtotal + currentShipping + currentTax).toFixed(2));
    const orderData = {
      customerId: user.customerId,
      items,
      total: grandTotal
    };

    placeBtn.disabled = true;
    placeBtn.textContent = "Placing Order...";

    try {
      const result = await window.FioriAPI.createOrder(orderData);

      if (result.ok) {
        if (window.cart && typeof window.cart.clearCart === "function") {
          window.cart.clearCart();
        } else {
          localStorage.removeItem("fioriCart");
        }
        renderCart();
        successMessage.textContent = result.offline
          ? "Order Placed Successfully! (Offline Demo Mode)"
          : "Order Placed Successfully!";
        successMessage.style.display = "block";
        setTimeout(() => {
          window.location.href = "account.html";
        }, 1800);
      } else {
        const err = document.createElement("p");
        err.className = "error-msg";
        err.textContent = result.error || "Failed to place order. Please try again.";
        placeBtn.insertAdjacentElement("beforebegin", err);
      }
    } catch (error) {
      console.error("Checkout Error:", error);
      const err = document.createElement("p");
      err.className = "error-msg";
      err.textContent = "An unexpected error occurred while placing your order.";
      placeBtn.insertAdjacentElement("beforebegin", err);
    } finally {
      placeBtn.disabled = false;
      placeBtn.textContent = "Place Order";
    }
  });

  document.addEventListener("input", (e) => {
    if (e.target.classList.contains("input-field")) {
      const next = e.target.nextElementSibling;
      if (next && next.classList.contains("error-msg")) next.remove();
    }
  });
});
