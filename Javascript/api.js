// api.js - API Helper Functions with configurable endpoint and static/offline demo fallback
(function (global) {
  const REQUEST_TIMEOUT_MS = 2500;

  function getApiBaseUrl() {
    if (global.FIORI_API_URL) {
      return { url: String(global.FIORI_API_URL).replace(/\/+$/, ""), auto: false };
    }
    const stored = localStorage.getItem("fioriApiUrl");
    if (stored) {
      return { url: stored.replace(/\/+$/, ""), auto: false };
    }
    const host = window.location.hostname;
    // Avoid mixed-content / hanging requests when served statically over HTTPS (e.g., GitHub Pages)
    if (
      window.location.protocol === "http:" &&
      (host === "localhost" || host === "127.0.0.1")
    ) {
      if (sessionStorage.getItem("fioriApiAutoOffline") === "1") {
        return { url: null, auto: true };
      }
      return { url: "http://localhost:3000/api", auto: true };
    }
    return { url: null, auto: true };
  }

  async function apiRequest(path, options = {}) {
    const { url: baseUrl, auto } = getApiBaseUrl();
    if (!baseUrl) {
      const err = new Error("Backend API not configured (static mode)");
      err.isOffline = true;
      throw err;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(timer);

      let data = null;
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        data = await response.json();
      }

      if (!response.ok) {
        const err = new Error((data && data.error) || `Request failed (${response.status})`);
        err.status = response.status;
        err.data = data;
        throw err;
      }

      return data;
    } catch (error) {
      clearTimeout(timer);
      if (error.name === "AbortError" || error instanceof TypeError) {
        error.isOffline = true;
        if (auto) {
          try {
            sessionStorage.setItem("fioriApiAutoOffline", "1");
          } catch {
            // Ignore storage errors
          }
        }
      }
      throw error;
    }
  }

  // --- Demo / Offline Fallback Storage Helpers ---
  async function hashPasswordDemo(password) {
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      const data = new TextEncoder().encode(`fiori-demo:${password}`);
      const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    // Non-crypto fallback for insecure contexts without SubtleCrypto
    let hash = 5381;
    for (let i = 0; i < password.length; i++) {
      hash = ((hash << 5) + hash) ^ password.charCodeAt(i);
    }
    return `fallback-${(hash >>> 0).toString(16)}`;
  }

  function getDemoAccounts() {
    const utils = global.FioriUtils;
    const raw = localStorage.getItem("fioriDemoAccounts");
    const parsed = utils ? utils.safeJsonParse(raw, []) : [];
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveDemoAccounts(accounts) {
    localStorage.setItem("fioriDemoAccounts", JSON.stringify(accounts));
  }

  function getDemoOrders() {
    const utils = global.FioriUtils;
    const raw = localStorage.getItem("fioriDemoOrders");
    const parsed = utils ? utils.safeJsonParse(raw, []) : [];
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveDemoOrders(orders) {
    localStorage.setItem("fioriDemoOrders", JSON.stringify(orders));
  }

  // --- Product APIs ---
  async function fetchProducts() {
    try {
      const data = await apiRequest("/products");
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    } catch (error) {
      if (!error.isOffline) {
        console.error("Error fetching products:", error);
      }
    }
    return global.FIORI_PRODUCTS ? Object.values(global.FIORI_PRODUCTS) : [];
  }

  async function fetchProductById(productId) {
    const idStr = String(productId);
    try {
      const data = await apiRequest(`/products/${encodeURIComponent(idStr)}`);
      if (data && data.name) {
        return data;
      }
    } catch (error) {
      if (!error.isOffline && error.status === 404) {
        return null;
      }
      if (!error.isOffline) {
        console.error("Error fetching product:", error);
      }
    }
    return (global.FIORI_PRODUCTS && global.FIORI_PRODUCTS[idStr]) || null;
  }

  async function updateProductStock(productId, quantity) {
    try {
      return await apiRequest(`/products/${encodeURIComponent(String(productId))}/stock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity })
      });
    } catch (error) {
      if (!error.isOffline) {
        console.error("Error updating stock:", error);
      }
      return null;
    }
  }

  // --- Auth APIs ---
  async function registerUser({ name, email, password, address, phone = null }) {
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const data = await apiRequest("/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: normalizedEmail,
          password,
          address,
          phone
        })
      });
      return { ok: true, data, offline: false };
    } catch (error) {
      if (!error.isOffline) {
        return { ok: false, error: error.message || "Registration failed." };
      }

      // Offline / GitHub Pages demo fallback
      const accounts = getDemoAccounts();
      if (accounts.some((acc) => acc.email === normalizedEmail)) {
        return { ok: false, error: "This email is already registered." };
      }

      const passwordHash = await hashPasswordDemo(password);
      const customerId = `CUST-${Date.now()}`;
      accounts.push({
        customerId,
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        address,
        phone
      });
      saveDemoAccounts(accounts);

      return {
        ok: true,
        offline: true,
        data: { message: "Account created (offline demo mode)", customerId }
      };
    }
  }

  async function loginUser(email, password) {
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const data = await apiRequest("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, password })
      });
      return { ok: true, user: data.user, offline: false };
    } catch (error) {
      if (!error.isOffline) {
        return { ok: false, error: error.message || "Invalid email or password." };
      }

      // Offline / GitHub Pages demo fallback
      const accounts = getDemoAccounts();
      const passwordHash = await hashPasswordDemo(password);
      const match = accounts.find(
        (acc) => acc.email === normalizedEmail && acc.passwordHash === passwordHash
      );

      if (!match) {
        return {
          ok: false,
          error: "Invalid email or password. (Offline demo mode: sign up first to test locally.)"
        };
      }

      return {
        ok: true,
        offline: true,
        user: {
          name: match.name,
          email: match.email,
          address: match.address,
          phone: match.phone,
          customerId: match.customerId
        }
      };
    }
  }

  // --- Order & Profile APIs ---
  async function createOrder({ customerId, items, total }) {
    try {
      const data = await apiRequest("/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, items, total })
      });
      return { ok: true, data, offline: false };
    } catch (error) {
      if (!error.isOffline) {
        return { ok: false, error: error.message || "Failed to place order." };
      }

      const utils = global.FioriUtils;
      const orderId = `ORD-${Date.now()}`;
      const orderRecord = {
        id: orderId,
        customerId,
        date: new Date().toISOString().slice(0, 10),
        total: Number(total.toFixed(2)),
        status: "Pending (Demo)",
        items: items.map((item) => ({
          id: String(item.id),
          name: item.name,
          price: utils ? utils.parsePrice(item.price) : Number(item.price) || 0,
          quantity: item.quantity || 1
        }))
      };

      const orders = getDemoOrders();
      orders.unshift(orderRecord);
      saveDemoOrders(orders);

      return {
        ok: true,
        offline: true,
        data: { message: "Order placed (offline demo mode)", orderId }
      };
    }
  }

  async function fetchOrders(customerId) {
    try {
      const data = await apiRequest(`/orders/${encodeURIComponent(String(customerId))}`);
      return { ok: true, orders: Array.isArray(data) ? data : [], offline: false };
    } catch (error) {
      if (!error.isOffline) {
        return { ok: false, orders: [], error: error.message || "Could not load orders." };
      }

      const orders = getDemoOrders().filter((o) => o.customerId === customerId);
      return { ok: true, orders, offline: true };
    }
  }

  async function updateCustomerAddress(customerId, addressString) {
    let syncedRemote = false;
    try {
      await apiRequest(`/customers/${encodeURIComponent(String(customerId))}/address`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: addressString })
      });
      syncedRemote = true;
    } catch (error) {
      if (!error.isOffline) {
        return { ok: false, error: error.message || "Could not update address." };
      }
    }

    // Update demo account record if present
    const accounts = getDemoAccounts();
    const account = accounts.find((a) => a.customerId === customerId);
    if (account) {
      account.address = addressString;
      saveDemoAccounts(accounts);
    }

    return { ok: true, offline: !syncedRemote };
  }

  global.FioriAPI = {
    getApiBaseUrl: () => getApiBaseUrl().url,
    fetchProducts,
    fetchProductById,
    updateProductStock,
    registerUser,
    loginUser,
    createOrder,
    fetchOrders,
    updateCustomerAddress
  };

  // Preserve legacy global helper names
  global.fetchProducts = fetchProducts;
  global.fetchProductById = fetchProductById;
  global.updateProductStock = updateProductStock;
})(window);