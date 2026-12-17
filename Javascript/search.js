// Product Search Modal
(function (global) {
  let escapeHandler = null;

  function getProductsMap() {
    if (global.FIORI_PRODUCTS) {
      return global.FIORI_PRODUCTS;
    }
    return {
      "1": { id: "1", name: "Dark Fuchsia Bouquet", price: 55, image: "../png/3.png" },
      "2": { id: "2", name: "Autumn Sunflower Bouquet", price: 65, image: "../png/4.png" },
      "3": { id: "3", name: "Red Assorted Bouquet", price: 45, image: "../png/5.png" }
    };
  }

  function formatPrice(price) {
    if (global.FioriUtils) return global.FioriUtils.formatPrice(price);
    return typeof price === "number" ? `$${price.toFixed(2)}` : String(price);
  }

  function initSearch() {
    const searchIcon =
      document.getElementById("search-icon") ||
      document.querySelector(".header-icons .icon:first-child");

    if (searchIcon && !searchIcon.dataset.searchBound) {
      searchIcon.dataset.searchBound = "true";
      searchIcon.style.cursor = "pointer";
      searchIcon.addEventListener("click", openSearchModal);
    }
  }

  function openSearchModal() {
    closeSearchModal();
    addSearchStyles();

    const modalHTML = `
      <div id="search-modal" class="search-modal" role="dialog" aria-modal="true" aria-label="Search Products">
        <div class="search-modal-content">
          <div class="search-header">
            <h2>Search Products</h2>
            <button type="button" class="search-close" id="search-close-btn" aria-label="Close search">&times;</button>
          </div>
          <div class="search-input-wrapper">
            <input
              type="text"
              id="search-input"
              class="search-input"
              placeholder="Search for flowers, bouquets..."
              autocomplete="off"
            >
            <svg class="search-icon-input" viewBox="0 0 24 24" fill="none" stroke="#666" stroke-width="2" aria-hidden="true">
              <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
            </svg>
          </div>
          <div id="search-results" class="search-results"></div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML("beforeend", modalHTML);

    const modal = document.getElementById("search-modal");
    const closeBtn = document.getElementById("search-close-btn");
    const searchInput = document.getElementById("search-input");
    const resultsContainer = document.getElementById("search-results");

    // Bind backdrop click on EVERY modal open (fixes bug where 2nd open couldn't close on backdrop click)
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        closeSearchModal();
      }
    });

    closeBtn.addEventListener("click", closeSearchModal);

    resultsContainer.addEventListener("click", (e) => {
      const item = e.target.closest(".search-result-item");
      if (item && item.dataset.productId) {
        goToProductFromSearch(item.dataset.productId);
      }
    });

    escapeHandler = (e) => {
      if (e.key === "Escape") {
        closeSearchModal();
      }
    };
    document.addEventListener("keydown", escapeHandler);

    searchInput.addEventListener("input", handleSearch);
    setTimeout(() => searchInput.focus(), 50);

    displaySearchResults(Object.keys(getProductsMap()));
  }

  function closeSearchModal() {
    const modal = document.getElementById("search-modal");
    if (modal) {
      modal.remove();
    }
    if (escapeHandler) {
      document.removeEventListener("keydown", escapeHandler);
      escapeHandler = null;
    }
  }

  function handleSearch(e) {
    const query = e.target.value.toLowerCase().trim();
    const productsMap = getProductsMap();
    const ids = Object.keys(productsMap);

    if (query === "") {
      displaySearchResults(ids);
      return;
    }

    const results = ids.filter((id) => {
      const product = productsMap[id];
      const nameMatch = product.name.toLowerCase().includes(query);
      const descMatch = product.description
        ? product.description.toLowerCase().includes(query)
        : false;
      return nameMatch || descMatch;
    });

    displaySearchResults(results);
  }

  function displaySearchResults(productIds) {
    const resultsContainer = document.getElementById("search-results");
    if (!resultsContainer) return;

    const productsMap = getProductsMap();
    resultsContainer.textContent = "";

    if (productIds.length === 0) {
      const noResults = document.createElement("div");
      noResults.className = "no-results";
      const p = document.createElement("p");
      p.textContent = "No products found";
      noResults.appendChild(p);
      resultsContainer.appendChild(noResults);
      return;
    }

    const fragment = document.createDocumentFragment();
    productIds.forEach((id) => {
      const product = productsMap[id];
      if (!product) return;

      const item = document.createElement("div");
      item.className = "search-result-item";
      item.dataset.productId = String(id);
      item.setAttribute("role", "button");
      item.setAttribute("tabindex", "0");
      item.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          goToProductFromSearch(id);
        }
      });

      const img = document.createElement("div");
      img.className = "search-result-image";
      if (product.image) {
        const resolved = global.FioriUtils
          ? global.FioriUtils.resolveProductImage(product.image)
          : product.image;
        img.style.backgroundImage = `url('${resolved}')`;
      }

      const info = document.createElement("div");
      info.className = "search-result-info";

      const name = document.createElement("div");
      name.className = "search-result-name";
      name.textContent = product.name;

      const price = document.createElement("div");
      price.className = "search-result-price";
      price.textContent = formatPrice(product.price);

      info.append(name, price);
      item.append(img, info);
      fragment.appendChild(item);
    });

    resultsContainer.appendChild(fragment);
  }

  function goToProductFromSearch(productId) {
    const base = global.FioriUtils
      ? global.FioriUtils.resolveHtmlPath("product-detail.html")
      : "product-detail.html";
    window.location.href = `${base}?id=${encodeURIComponent(productId)}`;
  }

  function addSearchStyles() {
    if (document.getElementById("search-styles")) return;

    const styles = `
      <style id="search-styles">
        .search-modal {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.7);
          display: flex;
          justify-content: center;
          align-items: flex-start;
          padding: 80px 16px 24px;
          z-index: 10000;
          cursor: pointer;
          animation: fioriFadeIn 0.2s ease;
        }

        @keyframes fioriFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .search-modal-content {
          background: white;
          width: 100%;
          max-width: 600px;
          border-radius: 12px;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
          max-height: 80vh;
          display: flex;
          flex-direction: column;
          cursor: default;
          animation: fioriSlideDown 0.25s ease;
        }

        @keyframes fioriSlideDown {
          from { transform: translateY(-20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }

        .search-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 24px;
          border-bottom: 1px solid #eee;
        }

        .search-header h2 {
          margin: 0;
          font-size: 24px;
          color: #333;
          font-family: 'Playfair Display', serif;
        }

        .search-close {
          background: none;
          border: none;
          font-size: 32px;
          color: #666;
          cursor: pointer;
          padding: 0;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: color 0.2s;
        }

        .search-close:hover {
          color: #333;
        }

        .search-input-wrapper {
          position: relative;
          padding: 20px 24px;
          border-bottom: 1px solid #eee;
        }

        .search-input {
          width: 100%;
          padding: 14px 45px 14px 16px;
          font-size: 16px;
          border: 2px solid #ddd;
          border-radius: 8px;
          outline: none;
          transition: border-color 0.2s;
          font-family: 'Public Sans', sans-serif;
        }

        .search-input:focus {
          border-color: #5A4679;
        }

        .search-icon-input {
          position: absolute;
          right: 36px;
          top: 50%;
          transform: translateY(-50%);
          width: 20px;
          height: 20px;
          pointer-events: none;
        }

        .search-results {
          overflow-y: auto;
          max-height: calc(80vh - 180px);
          padding: 16px 24px;
        }

        .search-result-item {
          display: flex;
          gap: 16px;
          padding: 12px;
          border-radius: 8px;
          cursor: pointer;
          transition: background-color 0.2s;
          margin-bottom: 8px;
        }

        .search-result-item:hover,
        .search-result-item:focus-visible {
          background-color: #f5f5f5;
          outline: none;
        }

        .search-result-image {
          width: 80px;
          height: 80px;
          border-radius: 8px;
          background-color: #D9D9D9;
          background-size: cover;
          background-position: center;
          flex-shrink: 0;
        }

        .search-result-info {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 6px;
        }

        .search-result-name {
          font-size: 16px;
          font-weight: 600;
          color: #333;
          font-family: 'Public Sans', sans-serif;
        }

        .search-result-price {
          font-size: 18px;
          font-weight: 700;
          color: #5A4679;
          font-family: 'Plus Jakarta Sans', sans-serif;
        }

        .no-results {
          text-align: center;
          padding: 40px 20px;
          color: #777;
        }

        .no-results p {
          font-size: 16px;
          margin: 0;
        }
      </style>
    `;

    document.head.insertAdjacentHTML("beforeend", styles);
  }

  document.addEventListener("DOMContentLoaded", initSearch);

  global.openSearchModal = openSearchModal;
  global.closeSearchModal = closeSearchModal;
  global.goToProductFromSearch = goToProductFromSearch;
})(window);