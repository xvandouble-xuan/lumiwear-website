const API_URL = "https://lumiwear-mock-api.onrender.com/api/products";

const money = (value, currency = "USD") => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency,
  maximumFractionDigits: 0,
}).format(value);

const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
}[char]));

async function requestProducts(path = "") {
  const response = await fetch(`${API_URL}${path}`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`The product service returned ${response.status}.`);
  return response.json();
}

function totalStock(product) {
  return product.skus.reduce((sum, sku) => sum + Number(sku.stock || 0), 0);
}

function productCard(product) {
  const stock = totalStock(product);
  return `
    <a class="product-card" href="product.html?id=${encodeURIComponent(product.productId)}">
      <div class="product-image">
        <img src="${escapeHtml(product.imagePath)}" alt="${escapeHtml(product.name)}" loading="lazy">
        ${stock <= 10 ? `<span class="stock-badge">${stock ? "LOW STOCK" : "SOLD OUT"}</span>` : ""}
      </div>
      <div class="product-meta">
        <h3>${escapeHtml(product.name)}</h3>
        <p>${escapeHtml(product.category)} · ${new Set(product.skus.map((sku) => sku.color)).size} colors</p>
        <strong>${money(product.price, product.currency)}</strong>
      </div>
    </a>`;
}

async function initCatalog() {
  const grid = document.querySelector("[data-product-grid]");
  const status = document.querySelector("[data-status]");
  const search = document.querySelector("[data-search]");
  let products = [];
  let category = "";

  const render = () => {
    const query = search.value.trim().toLowerCase();
    const visible = products.filter((product) =>
      (!category || product.category === category) &&
      (!query || `${product.productId} ${product.name} ${product.category}`.toLowerCase().includes(query))
    );
    grid.innerHTML = visible.map(productCard).join("");
    status.textContent = visible.length ? "" : "No products match this search.";
  };

  try {
    const data = await requestProducts();
    products = data.products || [];
    render();
  } catch (error) {
    status.innerHTML = `We couldn't load the collection. The demo API may be waking up. <button class="filter" type="button" data-retry>Try again</button>`;
    status.querySelector("[data-retry]")?.addEventListener("click", initCatalog, { once: true });
  }

  document.querySelectorAll("[data-category]").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll("[data-category]").forEach((item) => item.classList.remove("is-active"));
    button.classList.add("is-active");
    category = button.dataset.category;
    render();
  }));
  search.addEventListener("input", render);
}

function optionButton(label, type, selected = false) {
  return `<button type="button" class="option${selected ? " is-selected" : ""}" data-option="${type}" data-value="${escapeHtml(label)}">${escapeHtml(label)}</button>`;
}

async function initProduct() {
  const detail = document.querySelector("[data-product-detail]");
  const status = document.querySelector("[data-status]");
  const id = new URLSearchParams(location.search).get("id") || "LW-TOP-001";
  try {
    const data = await requestProducts(`/${encodeURIComponent(id)}`);
    const product = data.product;
    const colors = [...new Set(product.skus.map((sku) => sku.color))];
    const sizes = [...new Set(product.skus.map((sku) => sku.size))];
    detail.innerHTML = `
      <div class="detail-image"><img src="${escapeHtml(product.imagePath)}" alt="${escapeHtml(product.name)}"></div>
      <div class="detail-info">
        <p class="eyebrow">${escapeHtml(product.category)} · ${escapeHtml(product.productId)}</p>
        <h1>${escapeHtml(product.name)}</h1>
        <p class="detail-price">${money(product.price, product.currency)}</p>
        <p class="detail-description">${escapeHtml(product.description)}</p>
        <div class="option-group"><div class="option-title"><span>Color</span><small data-color-label>${escapeHtml(colors[0])}</small></div><div class="swatches">${colors.map((color, index) => optionButton(color, "color", index === 0)).join("")}</div></div>
        <div class="option-group"><div class="option-title"><span>Size</span><a href="policy.html">Size & returns</a></div><div class="size-options">${sizes.map((size, index) => optionButton(size, "size", index === 0)).join("")}</div></div>
        <p class="inventory-note" data-inventory></p>
        <button class="add-button" type="button" data-demo-add>Add to demo bag</button>
        <ul class="detail-facts"><li><span>Material</span>${escapeHtml(product.material)}</li><li><span>Fit</span>${escapeHtml(product.fit)}</li><li><span>Care</span>${escapeHtml(product.careInstructions)}</li></ul>
      </div>`;
    detail.hidden = false;
    status.textContent = "";
    document.title = `${product.name} — LumiWear`;

    let color = colors[0];
    let size = sizes[0];
    const updateInventory = () => {
      const sku = product.skus.find((item) => item.color === color && item.size === size);
      const note = detail.querySelector("[data-inventory]");
      note.textContent = !sku ? "This combination is unavailable." : sku.stock > 10 ? "In stock and ready to ship." : sku.stock > 0 ? `Low stock — ${sku.stock} remaining.` : "Currently out of stock.";
    };
    detail.querySelectorAll("[data-option]").forEach((button) => button.addEventListener("click", () => {
      const type = button.dataset.option;
      detail.querySelectorAll(`[data-option="${type}"]`).forEach((item) => item.classList.remove("is-selected"));
      button.classList.add("is-selected");
      if (type === "color") { color = button.dataset.value; detail.querySelector("[data-color-label]").textContent = color; }
      if (type === "size") size = button.dataset.value;
      updateInventory();
    }));
    updateInventory();
    detail.querySelector("[data-demo-add]").addEventListener("click", showToast);
  } catch (error) {
    status.textContent = "We couldn't load this product. Check the product link or try again when the demo API is awake.";
  }
}

function showToast(message = "This is a demo store—no real purchase will be created.") {
  const toast = document.querySelector("[data-toast]");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3500);
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page === "catalog") initCatalog();
  if (document.body.dataset.page === "product") initProduct();
  document.querySelectorAll("[data-demo-help]").forEach((button) => button.addEventListener("click", () => showToast("Sobot chat will be connected in the next setup step.")));
});
