const $ = (sel) => document.querySelector(sel);

const els = {
  productsGrid: $("#productsGrid"),
  emptyState: $("#emptyState"),
  categorySelect: $("#categorySelect"),
  searchInput: $("#searchInput"),
  openCartBtn: $("#openCartBtn"),
  cartCountBadge: $("#cartCountBadge"),
  cartDrawer: $("#cartDrawer"),
  cartBackdrop: $("#cartBackdrop"),
  closeCartBtn: $("#closeCartBtn"),
  cartItemsCount: $("#cartItemsCount"),
  cartItems: $("#cartItems"),
  cartEmpty: $("#cartEmpty"),
  cartSubtotal: $("#cartSubtotal"),
  checkoutBtn: $("#checkoutBtn"),
};

let activeCategoryId = "all";
let searchTerm = "";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function getCategories() {
  return window.categories || [];
}

function getProducts() {
  return window.products || [];
}

function clampText(str, max) {
  const s = String(str ?? "");
  if (s.length <= max) return s;
  return s.slice(0, Math.max(0, max - 1)) + "…";
}

function makeProductImageDataUri({ title, hue, icon, tag }) {
  // 用 SVG 動態生成“圖片”（避免外部圖片來源不穩定/跨域問題）
  const safeTitle = escapeHtml(clampText(title, 20));
  const safeIcon = escapeHtml(clampText(icon, 8));
  const safeTag = escapeHtml(clampText(tag ?? "", 16));
  const h = Number.isFinite(Number(hue)) ? Number(hue) : 210;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="hsl(${h} 80% 60%)" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="hsl(${h + 30} 75% 45%)" stop-opacity="0.95"/>
        </linearGradient>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="18" flood-color="#000" flood-opacity="0.35"/>
        </filter>
      </defs>
      <rect width="800" height="400" fill="url(#g)"/>
      <circle cx="640" cy="80" r="110" fill="rgba(255,255,255,0.14)"/>
      <circle cx="120" cy="300" r="160" fill="rgba(0,0,0,0.12)"/>
      <rect x="38" y="54" width="724" height="292" rx="26" fill="rgba(11,18,32,0.22)" stroke="rgba(255,255,255,0.22)" filter="url(#shadow)"/>
      <text x="70" y="150" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial" font-size="18" fill="rgba(255,255,255,0.88)">${safeTag}</text>
      <text x="70" y="220" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial" font-size="34" font-weight="800" fill="#ffffff">${safeTitle}</text>
      <g transform="translate(70 245)">
        <rect x="0" y="30" width="250" height="68" rx="18" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.28)"/>
        <text x="18" y="78" font-family="ui-sans-serif, system-ui" font-size="24" font-weight="900" fill="#ffffff">${safeIcon}</text>
      </g>
      <text x="70" y="320" font-family="ui-sans-serif, system-ui" font-size="14" fill="rgba(255,255,255,0.85)">USD 價格 • 可加入購物車</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeHtml(input) {
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function cartOpen() {
  els.cartDrawer.hidden = false;
  els.cartBackdrop.hidden = false;
  els.cartDrawer.setAttribute("aria-hidden", "false");
}

function cartClose() {
  els.cartDrawer.hidden = true;
  els.cartBackdrop.hidden = true;
  els.cartDrawer.setAttribute("aria-hidden", "true");
}

function applyFilters() {
  const term = searchTerm.trim().toLowerCase();
  return getProducts().filter((p) => {
    const okCategory = activeCategoryId === "all" ? true : p.categoryId === activeCategoryId;
    const okSearch = term ? p.name.toLowerCase().includes(term) || (p.desc ?? "").toLowerCase().includes(term) : true;
    return okCategory && okSearch;
  });
}

function renderProducts() {
  const list = applyFilters();
  els.productsGrid.innerHTML = "";

  if (list.length === 0) {
    els.emptyState.hidden = false;
    return;
  }
  els.emptyState.hidden = true;

  for (const p of list) {
    const imgSrc = makeProductImageDataUri({
      title: p.name,
      hue: p.hue,
      icon: p.icon,
      tag: p.tag,
    });

    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <img class="card__img" src="${imgSrc}" alt="${escapeHtml(p.name)}" />
      <div class="card__body">
        <div class="card__name">${p.name}</div>
        <div class="card__desc">${escapeHtml(p.desc)}</div>
        <div class="card__meta">
          <div class="price">${currency.format(p.priceUSD)}</div>
          <div class="tag">${escapeHtml(p.tag)}</div>
        </div>
        <div class="card__actions">
          <button class="addBtn" type="button" data-action="add" data-product-id="${p.id}">
            加入購物車
          </button>
        </div>
      </div>
    `;
    els.productsGrid.appendChild(card);
  }
}

function refreshCartUi() {
  const summary = window.getCartSummary();
  els.cartCountBadge.textContent = String(summary.count);
  els.cartItemsCount.textContent = String(summary.count);
  els.cartSubtotal.textContent = currency.format(summary.subtotalUSD);

  if (summary.cartItems.length === 0) {
    els.cartEmpty.hidden = false;
    els.cartItems.innerHTML = "";
    return;
  }

  els.cartEmpty.hidden = true;
  els.cartItems.innerHTML = "";

  for (const it of summary.cartItems) {
    const p = getProducts().find((x) => x.id === it.productId);
    if (!p) continue;
    const imgSrc = makeProductImageDataUri({
      title: p.name,
      hue: p.hue,
      icon: p.icon,
      tag: p.tag,
    });

    const row = document.createElement("div");
    row.className = "cartItem";
    row.innerHTML = `
      <img class="cartItem__thumb" src="${imgSrc}" alt="${escapeHtml(p.name)}" />
      <div class="cartItem__main">
        <div class="cartItem__rowTop">
          <div class="cartItem__name">${p.name}</div>
          <div class="cartItem__price">${currency.format(p.priceUSD * it.qty)}</div>
        </div>
        <div class="cartItem__controls">
          <div class="qtyGroup" aria-label="數量控制">
            <button class="qtyBtn" type="button" data-action="dec" data-product-id="${p.id}" data-qty="${it.qty}" aria-label="減少數量">-</button>
            <div class="qtyVal" aria-live="polite">${it.qty}</div>
            <button class="qtyBtn" type="button" data-action="inc" data-product-id="${p.id}" aria-label="增加數量">+</button>
          </div>
          <button class="removeBtn" type="button" data-action="remove" data-product-id="${p.id}">
            移除
          </button>
        </div>
      </div>
    `;
    els.cartItems.appendChild(row);
  }
}

function wireEvents() {
  els.openCartBtn.addEventListener("click", () => {
    refreshCartUi();
    cartOpen();
  });

  els.closeCartBtn.addEventListener("click", cartClose);
  els.cartBackdrop.addEventListener("click", cartClose);

  // 商品加入購物車
  els.productsGrid.addEventListener("click", (e) => {
    const target = e.target;
    if (!target || !target.closest) return;
    const btn = target.closest('button[data-action="add"]');
    if (!btn) return;

    const productId = btn.getAttribute("data-product-id");
    if (!productId) return;

    window.addToCart(productId, 1);
    // 若購物車已打開，立即刷新；否則只更新 badge
    if (!els.cartDrawer.hidden) refreshCartUi();
    else {
      const summary = window.getCartSummary();
      els.cartCountBadge.textContent = String(summary.count);
    }
  });

  // 購物車內操作
  els.cartItems.addEventListener("click", (e) => {
    const target = e.target;
    if (!target || !target.closest) return;
    const btn = target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.getAttribute("data-action");
    const productId = btn.getAttribute("data-product-id");
    if (!action || !productId) return;

    if (action === "inc") {
      window.addToCart(productId, 1);
    } else if (action === "dec") {
      const currentQty = Number(btn.getAttribute("data-qty") ?? "1");
      window.setQty(productId, currentQty - 1);
    } else if (action === "remove") {
      window.removeFromCart(productId);
    }

    refreshCartUi();
  });

  // 結帳（示範）
  els.checkoutBtn.addEventListener("click", () => {
    const summary = window.getCartSummary();
    if (summary.count === 0) {
      alert("購物車目前是空的。");
      return;
    }
    alert(`示範結帳完成！本次總計：${currency.format(summary.subtotalUSD)}（未連結支付）。`);
    window.clearCart();
    refreshCartUi();
    cartClose();
  });

  // 篩選/搜尋
  els.categorySelect.addEventListener("change", (e) => {
    activeCategoryId = e.target.value;
    renderProducts();
  });
  els.searchInput.addEventListener("input", (e) => {
    searchTerm = e.target.value;
    renderProducts();
  });
}

function initCategorySelect() {
  els.categorySelect.innerHTML = "";

  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = "全部分類";
  els.categorySelect.appendChild(allOpt);

  for (const c of getCategories()) {
    const opt = document.createElement("option");
    opt.value = c.id;
    opt.textContent = c.name;
    els.categorySelect.appendChild(opt);
  }
}

function start() {
  if (!els.productsGrid) return;
  initCategorySelect();
  wireEvents();
  renderProducts();
  refreshCartUi();
}

start();

