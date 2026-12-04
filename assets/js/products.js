/**
 * Products catalogue + quote list (products.html)
 *
 * Products come from assets/data/products.json. Visitors add products to a
 * quote list (kept in localStorage), enter quantities and their details, and
 * the request is emailed through the contact endpoint (sendContactEmail in
 * assets/js/main.js), with company, pincode and items in the message body.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "zippmat-quote-list";

  const listEl = document.getElementById("catalogList");
  const pillsEl = document.getElementById("categoryPills");
  const searchEl = document.getElementById("productSearch");
  const countEl = document.getElementById("quoteCount");
  const itemsEl = document.getElementById("quoteItems");
  const emptyEl = document.getElementById("quoteEmpty");
  const form = document.getElementById("rfqForm");
  const statusEl = document.getElementById("rfqStatus");
  const submitBtn = document.getElementById("rfqSubmit");

  let products = [];
  let categories = [];
  let activeCategory = "All";
  let quote = loadQuote(); // [{ name, category, qty }]

  // ---------- storage ----------
  function loadQuote() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveQuote() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quote));
    } catch (e) {
      /* storage unavailable: list just won't persist */
    }
  }

  // ---------- helpers ----------
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else node.setAttribute(k, v);
    });
    (children || []).forEach((c) => c && node.appendChild(c));
    return node;
  }

  function categoryLabel(p) {
    return p.subcategory ? `${p.category} › ${p.subcategory}` : p.category;
  }

  function inQuote(name) {
    return quote.some((q) => q.name === name);
  }

  // ---------- catalogue ----------
  function renderPills() {
    pillsEl.innerHTML = "";
    ["All", ...categories].forEach((cat) => {
      const btn = el("button", {
        type: "button",
        class: cat === activeCategory ? "active" : "",
        text: cat
      });
      btn.addEventListener("click", () => {
        activeCategory = cat;
        renderPills();
        renderCatalog();
      });
      pillsEl.appendChild(btn);
    });
  }

  function productCard(p) {
    const added = inQuote(p.name);
    // loading must be set before src, or the browser starts downloading immediately
    const img = el("img", { loading: "lazy", decoding: "async", alt: p.name, src: p.image });
    const nameNode = p.link
      ? el("a", { href: p.link, target: p.link.startsWith("http") ? "_blank" : "_self", text: p.name })
      : document.createTextNode(p.name);

    const btn = el("button", {
      type: "button",
      class: "btn-add" + (added ? " added" : ""),
      "aria-pressed": String(added)
    });
    btn.innerHTML = added
      ? '<i class="bi bi-check-lg"></i> Added to quote'
      : '<i class="bi bi-plus-lg"></i> Add to quote';
    btn.addEventListener("click", () => toggleQuote(p));

    return el("div", { class: "col-6 col-md-4 col-lg-3" }, [
      el("div", { class: "product-card" }, [
        el("div", { class: "img-wrap" }, [img]),
        el("div", { class: "body" }, [
          p.subcategory ? el("div", { class: "subcat", text: p.subcategory }) : null,
          el("div", { class: "name" }, [nameNode]),
          el("div", { class: "actions" }, [btn])
        ])
      ])
    ]);
  }

  function renderCatalog() {
    const term = searchEl.value.trim().toLowerCase();
    const matches = products.filter((p) => {
      if (activeCategory !== "All" && p.category !== activeCategory) return false;
      if (!term) return true;
      return `${p.name} ${p.category} ${p.subcategory || ""}`.toLowerCase().includes(term);
    });

    listEl.innerHTML = "";
    if (!matches.length) {
      listEl.appendChild(
        el("p", {
          class: "catalog-empty",
          text: "No products match your search. Can't find what you need? Add a note in your quote request and we'll source it."
        })
      );
      return;
    }

    categories.forEach((cat) => {
      const items = matches.filter((p) => p.category === cat);
      if (!items.length) return;
      listEl.appendChild(
        el("div", { class: "catalog-category" }, [
          el("h4", { text: cat }),
          el("div", { class: "row g-3" }, items.map(productCard))
        ])
      );
    });
  }

  // ---------- quote list ----------
  function toggleQuote(p) {
    if (inQuote(p.name)) {
      quote = quote.filter((q) => q.name !== p.name);
    } else {
      quote.push({ name: p.name, category: categoryLabel(p), qty: "" });
    }
    saveQuote();
    renderQuote();
    renderCatalog();
  }

  function renderQuote() {
    countEl.textContent = quote.length;
    emptyEl.style.display = quote.length ? "none" : "block";
    itemsEl.innerHTML = "";

    quote.forEach((item, i) => {
      const qtyId = `rfqQty${i}`;
      const qty = el("input", {
        type: "text",
        id: qtyId,
        class: "form-control form-control-sm",
        placeholder: "Quantity, e.g. 20 MT or 500 bags",
        required: "",
        "aria-label": `Quantity for ${item.name}`
      });
      qty.value = item.qty || "";
      qty.addEventListener("input", () => {
        item.qty = qty.value;
        saveQuote();
      });

      const remove = el("button", {
        type: "button",
        class: "btn-remove",
        "aria-label": `Remove ${item.name}`,
        title: "Remove"
      });
      remove.innerHTML = '<i class="bi bi-x"></i>';
      remove.addEventListener("click", () => {
        quote = quote.filter((q) => q.name !== item.name);
        saveQuote();
        renderQuote();
        renderCatalog();
      });

      itemsEl.appendChild(
        el("li", {}, [
          el("div", { class: "item-head" }, [
            el("div", {}, [
              el("div", { class: "item-name", text: item.name }),
              el("div", { class: "item-cat", text: item.category })
            ]),
            remove
          ]),
          qty
        ])
      );
    });
  }

  // ---------- submit ----------
  function showStatus(type, text) {
    statusEl.className = `form-status ${type}`;
    statusEl.textContent = text;
  }

  function buildMessage(data) {
    const lines = [
      "RFQ from website (zippmat.com/products)",
      "",
      `Company: ${data.company}`,
      `Delivery pincode: ${data.pincode}`,
      "",
      `Items (${quote.length}):`
    ];
    quote.forEach((q, i) => {
      lines.push(`${i + 1}. ${q.name} [${q.category}]: ${q.qty.trim()}`);
    });
    if (data.message) {
      lines.push("", "Additional details:", data.message);
    }
    return lines.join("\n");
  }

  function validate(data) {
    if (!quote.length) return "Please add at least one product to your quote list.";
    const missingQty = quote.find((q) => !(q.qty || "").trim());
    if (missingQty) return `Please enter a quantity for ${missingQty.name}.`;
    if (data.name.length < 2) return "Please enter your name.";
    if (!data.company) return "Please enter your company name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return "Please enter a valid email address.";
    if (data.phone.replace(/\D/g, "").length < 10) return "Please enter a valid phone number.";
    if (!/^\d{6}$/.test(data.pincode)) return "Please enter a valid 6-digit pincode.";
    return null;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const data = {
      name: form.elements.name.value.trim(),
      company: form.elements.company.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      pincode: form.elements.pincode.value.trim(),
      message: form.elements.message.value.trim()
    };

    const error = validate(data);
    if (error) {
      showStatus("error", error);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";
    statusEl.className = "form-status";

    sendContactEmail({
      name: data.name,
      email: data.email,
      phone: data.phone,
      message: buildMessage(data)
    })
      .then(() => {
        if (typeof gtag === "function") {
          gtag("event", "rfq_submit", { items: quote.length });
        }
        quote = [];
        saveQuote();
        form.reset();
        renderQuote();
        renderCatalog();
        showStatus("success", "Thank you! Your quote request has been sent. Our team will get back to you shortly.");
      })
      .catch((err) => {
        console.error(err);
        showStatus(
          "error",
          "Sorry, your request could not be sent. Please try again, or email us at contact@zippmat.com or call +91 63615 29249."
        );
      })
      .finally(() => {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send quote request";
      });
  });

  // ---------- init ----------
  searchEl.addEventListener("input", renderCatalog);
  renderQuote();

  fetch("assets/data/products.json")
    .then((r) => {
      if (!r.ok) throw new Error(`products.json returned ${r.status}`);
      return r.json();
    })
    .then((data) => {
      products = data.products || [];
      const used = new Set(products.map((p) => p.category));
      categories = (data.categories || []).filter((c) => used.has(c));
      // include any category used by a product but missing from the order list
      used.forEach((c) => !categories.includes(c) && categories.push(c));
      // drop quote items for products that no longer exist
      const names = new Set(products.map((p) => p.name));
      quote = quote.filter((q) => names.has(q.name));
      saveQuote();
      renderQuote();
      renderPills();
      renderCatalog();
    })
    .catch((err) => {
      console.error(err);
      listEl.innerHTML = "";
      listEl.appendChild(
        el("p", {
          class: "catalog-empty",
          text: "Sorry, the catalogue could not be loaded. Please email contact@zippmat.com with your requirements."
        })
      );
    });
})();
