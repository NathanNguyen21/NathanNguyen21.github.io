// Shared Fiori Product Catalog and Utility Helpers
(function (global) {
  const DEFAULT_DELIVERY =
    "Free same-day delivery available for orders placed before 2 PM. Standard delivery takes 2-4 hours within Staten Island. We ensure your flowers arrive fresh and beautifully presented.";

  const FIORI_PRODUCTS = {
    "1": {
      id: "1",
      name: "Dark Fuchsia Bouquet",
      price: 55,
      reviews: 18,
      description:
        "Our Dark Fuchsia Bouquet features a stunning arrangement of deep magenta blooms that bring elegance and sophistication to any space. Hand-selected flowers are expertly arranged to create a perfect balance of color and texture.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "With proper care, your Dark Fuchsia Bouquet will last 7-10 days. Keep flowers in fresh water, trim stems every 2-3 days, and place in a cool location away from direct sunlight.",
      image: "../png/3.png"
    },
    "2": {
      id: "2",
      name: "Autumn Sunflower Bouquet",
      price: 65,
      reviews: 24,
      description:
        "Bright and cheerful sunflowers combined with seasonal autumn blooms create a warm and inviting arrangement. Perfect for bringing sunshine into any room.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "Sunflowers typically last 7-12 days with proper care. Change water daily and keep away from direct heat sources.",
      image: "../png/4.png"
    },
    "3": {
      id: "3",
      name: "Red Assorted Bouquet",
      price: 45,
      reviews: 15,
      description:
        "A passionate mix of red blooms featuring roses, carnations, and seasonal flowers. Perfect for expressing love and admiration.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "This bouquet will last 5-8 days with proper care. Trim stems at an angle and change water every 2 days.",
      image: "../png/5.png"
    },
    "4": {
      id: "4",
      name: "Spring Garden Mix",
      price: 50,
      reviews: 12,
      description:
        "A delightful collection of spring blooms including tulips, daffodils, and hyacinths that capture the essence of the season.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "Spring flowers last 5-7 days. Keep in cool water and away from direct sunlight.",
      image: "../png/spring-mix.png"
    },
    "5": {
      id: "5",
      name: "White Rose Elegance",
      price: 70,
      reviews: 28,
      description:
        "Timeless and elegant, this arrangement features premium white roses accented with delicate greenery. Perfect for weddings and special occasions.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "White roses last 7-10 days with proper care. Remove any leaves below water line and change water every 2-3 days.",
      image: "../png/whiterose.jfif"
    },
    "6": {
      id: "6",
      name: "Tropical Paradise",
      price: 85,
      reviews: 20,
      description:
        "Exotic tropical flowers including birds of paradise, orchids, and anthuriums create a stunning, bold arrangement.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "Tropical flowers are long-lasting, typically 10-14 days. Mist daily and keep in a warm location.",
      image: "../png/tropical.png"
    },
    "7": {
      id: "7",
      name: "Lavender Dreams",
      price: 60,
      reviews: 16,
      description:
        "Soothing lavender blooms combined with purple and white flowers create a calming and aromatic arrangement.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "Lavender arrangements last 7-9 days. Keep in cool water and enjoy the natural aromatherapy benefits.",
      image: "../png/lavender.jpg"
    },
    "8": {
      id: "8",
      name: "Pink Peony Collection",
      price: 75,
      reviews: 31,
      description:
        "Luxurious peonies in soft pink shades create a romantic and elegant display. A customer favorite for its beauty and fragrance.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "Peonies last 5-7 days. They prefer cool temperatures and fresh water changes every 2 days.",
      image: "../png/peony.jfif"
    },
    "9": {
      id: "9",
      name: "Wildflower Medley",
      price: 40,
      reviews: 10,
      description:
        "A charming mix of wildflowers and meadow blooms that bring a rustic, natural beauty to any space.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "Wildflowers last 5-7 days. Keep stems trimmed and water fresh for best results.",
      image: "../png/wild.jfif"
    },
    "10": {
      id: "10",
      name: "Classic Red Roses",
      price: 80,
      reviews: 42,
      description:
        "A timeless arrangement of premium long-stem red roses. The perfect way to express love and romance.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "Red roses last 7-10 days with proper care. Remove thorns carefully and change water every 2-3 days.",
      image: "../png/rose.jfif"
    },
    "11": {
      id: "11",
      name: "Sunset Bouquet",
      price: 55,
      reviews: 14,
      description:
        "Warm orange and yellow blooms reminiscent of a beautiful sunset. Features roses, gerberas, and lilies.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "This arrangement lasts 7-9 days. Keep in indirect sunlight and change water regularly.",
      image: "../png/sunset.jfif"
    },
    "12": {
      id: "12",
      name: "Garden Romance",
      price: 65,
      reviews: 19,
      description:
        "A romantic garden-style arrangement with roses, ranunculus, and lisianthus in soft pastel shades.",
      delivery: DEFAULT_DELIVERY,
      vaseLife:
        "Garden flowers last 6-9 days. Trim stems at an angle and keep water fresh.",
      image: "../png/garden.jfif"
    }
  };

  function safeJsonParse(raw, fallback) {
    if (!raw || typeof raw !== "string") return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function parsePrice(value) {
    if (typeof value === "number") {
      return Number.isFinite(value) && value >= 0 ? value : 0;
    }
    if (typeof value === "string") {
      const cleaned = parseFloat(value.replace(/[^0-9.-]+/g, ""));
      return Number.isFinite(cleaned) && cleaned >= 0 ? cleaned : 0;
    }
    return 0;
  }

  function formatPrice(value) {
    return `$${parsePrice(value).toFixed(2)}`;
  }

  function getStoredUser() {
    const user = safeJsonParse(localStorage.getItem("fioriUser"), null);
    return user && typeof user === "object" ? user : null;
  }

  function setStoredUser(user) {
    localStorage.setItem("fioriUser", JSON.stringify(user));
  }

  function clearStoredUser() {
    localStorage.removeItem("fioriUser");
  }

  function parseAddress(address) {
    const empty = { street: "", city: "", state: "", postal: "", country: "" };
    if (!address) return empty;

    if (typeof address === "object") {
      return {
        street: String(address.street || "").trim(),
        city: String(address.city || "").trim(),
        state: String(address.state || "").trim(),
        postal: String(address.postal || "").trim(),
        country: String(address.country || "").trim()
      };
    }

    if (typeof address === "string") {
      const parts = address.split(",").map((s) => s.trim());
      const street = parts[0] || "";
      const city = parts[1] || "";
      let state = "";
      let postal = "";

      if (parts[2]) {
        const match = parts[2].match(/^(.*?)\s+(\S+)$/);
        if (match) {
          state = match[1].trim();
          postal = match[2].trim();
        } else {
          state = parts[2].trim();
        }
      }

      const country = parts.slice(3).join(", ").trim();
      return { street, city, state, postal, country };
    }

    return empty;
  }

  function formatAddressString(addr) {
    const street = String(addr.street || "").trim();
    const city = String(addr.city || "").trim();
    const state = String(addr.state || "").trim();
    const postal = String(addr.postal || "").trim();
    const country = String(addr.country || "").trim();
    const statePostal = [state, postal].filter(Boolean).join(" ");
    return [street, city, statePostal, country].filter(Boolean).join(", ");
  }

  function resolveHtmlPath(page) {
    if (/\/html\//i.test(window.location.pathname)) {
      return page;
    }
    return `html/${page}`;
  }

  function resolveProductImage(image) {
    if (!image || typeof image !== "string") return "";
    if (/^(https?:)?\/\//i.test(image) || image.startsWith("../") || image.startsWith("/")) {
      return image;
    }
    return `../png/${image}`;
  }

  let toastTimer = null;
  function showToast(message, type = "info") {
    const existing = document.querySelector(".fiori-toast");
    if (existing) existing.remove();
    if (toastTimer) clearTimeout(toastTimer);

    const toast = document.createElement("div");
    toast.className = `fiori-toast ${type}`;
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.textContent = message;
    document.body.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add("show"));
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  global.FIORI_PRODUCTS = FIORI_PRODUCTS;
  global.FioriUtils = {
    safeJsonParse,
    parsePrice,
    formatPrice,
    getStoredUser,
    setStoredUser,
    clearStoredUser,
    parseAddress,
    formatAddressString,
    resolveHtmlPath,
    resolveProductImage,
    showToast
  };
})(window);
