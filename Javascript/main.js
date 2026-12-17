// Shared Navigation, Account Header, and Interactive Controls across Fiori pages
(function (global) {
  function navigateTo(section) {
    const resolve = global.FioriUtils
      ? global.FioriUtils.resolveHtmlPath
      : (p) => p;

    if (section === "catalog") {
      window.location.href = resolve("catalogue.html");
      return;
    }

    if (section === "home") {
      window.location.href = resolve("flower_homepage.html");
      return;
    }

    if (global.FioriUtils) {
      global.FioriUtils.showToast("DIY Bouquets coming soon! Explore our Full Catalog in the meantime.");
    }
  }

  function goToProduct(productId) {
    const resolve = global.FioriUtils
      ? global.FioriUtils.resolveHtmlPath
      : (p) => p;
    window.location.href = `${resolve("product-detail.html")}?id=${encodeURIComponent(productId)}`;
  }

  document.addEventListener("DOMContentLoaded", () => {
    const utils = global.FioriUtils;
    const currentUser = utils ? utils.getStoredUser() : null;

    // Populate account label and wire single click handler
    const accountText = document.getElementById("account-text");
    if (accountText && currentUser && currentUser.name) {
      accountText.textContent = currentUser.name;
    }

    const accountWrapper = document.querySelector(".account-wrapper");
    if (accountWrapper && !accountWrapper.dataset.accountBound) {
      accountWrapper.dataset.accountBound = "true";
      accountWrapper.addEventListener("click", () => {
        const user = utils ? utils.getStoredUser() : null;
        const resolve = utils ? utils.resolveHtmlPath : (p) => p;
        window.location.href = user ? resolve("account.html") : resolve("sign_in.html");
      });
    }

    // Wire newsletter forms across pages
    document.querySelectorAll(".newsletter-form").forEach((form) => {
      const input = form.querySelector(".email-input");
      const button = form.querySelector(".signup-button");
      if (!input || !button) return;

      const handleSubscribe = (e) => {
        if (e) e.preventDefault();
        const email = input.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          if (utils) utils.showToast("Please enter a valid email address.", "error");
          input.focus();
          return;
        }
        input.value = "";
        if (utils) utils.showToast("Thanks for subscribing to Fiori updates!", "success");
      };

      if (form.tagName === "FORM") {
        form.addEventListener("submit", handleSubscribe);
      } else {
        button.addEventListener("click", handleSubscribe);
      }
    });

    // Wire social follow buttons
    document.querySelectorAll(".follow-button").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (utils) utils.showToast("Thanks for following Fiori on social media!", "success");
      });
    });
  });

  global.navigateTo = navigateTo;
  global.goToProduct = goToProduct;
})(window);
