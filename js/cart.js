const STORAGE_KEY = "gunshop_cart_v1";

function safeParse(json, fallback) {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function getProducts() {
  return window.products || [];
}

function readCart() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  const parsed = safeParse(raw, []);
  return Array.isArray(parsed) ? parsed : [];
}

function writeCart(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function indexById(items) {
  const map = new Map();
  for (const item of items) {
    map.set(item.productId, item);
  }
  return map;
}

function formatCount(items) {
  return items.reduce((sum, it) => sum + it.qty, 0);
}

function getCartSummary() {
  const cart = readCart();
  const count = formatCount(cart);
  let subtotal = 0;
  for (const it of cart) {
    const p = getProducts().find((x) => x.id === it.productId);
    if (!p) continue;
    subtotal += p.priceUSD * it.qty;
  }
  return { cartItems: cart, count, subtotalUSD: subtotal };
}

function addToCart(productId, qty = 1) {
  const cart = readCart();
  const map = indexById(cart);
  const existing = map.get(productId);
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({ productId, qty });
  }
  writeCart(cart);
}

function setQty(productId, qty) {
  const cart = readCart();
  const next = [];
  for (const it of cart) {
    if (it.productId !== productId) {
      next.push(it);
      continue;
    }
    const n = Number(qty);
    if (!Number.isFinite(n) || n <= 0) continue;
    next.push({ productId, qty: Math.floor(n) });
  }
  writeCart(next);
}

function removeFromCart(productId) {
  const cart = readCart();
  const next = cart.filter((it) => it.productId !== productId);
  writeCart(next);
}

function clearCart() {
  localStorage.removeItem(STORAGE_KEY);
}

// 暴露到全域：避免 ES Module 造成的互動失效
window.getCartSummary = getCartSummary;
window.addToCart = addToCart;
window.setQty = setQty;
window.removeFromCart = removeFromCart;
window.clearCart = clearCart;

