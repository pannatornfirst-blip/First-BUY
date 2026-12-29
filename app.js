const KEYS = {
  products: "shop_products_v1",
  cart: "shop_cart_v1",
  orders: "shop_orders_v1"
};

// ถ้ามี Webhook (เช่น Google Apps Script Web App) ให้วาง URL ที่นี่เพื่อให้ออเดอร์เด้งเข้าชีต/แจ้งเตือน
const ORDER_WEBHOOK_URL = "";

const DEFAULT_PRODUCTS = [
  {
    id: "p1",
    name: "เสื้อยืดคอกลมผ้าคอตตอน",
    price: 250,
    sizes: ["S", "M", "L", "XL"],
    stock: 20,
    img: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600"
  }
];

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

function getProducts() {
  const existing = load(KEYS.products, null);
  if (!existing) {
    save(KEYS.products, DEFAULT_PRODUCTS);
    return DEFAULT_PRODUCTS;
  }
  return existing;
}

function copyStoreLink() {
  const url = location.href.replace(/admin\.html.*$/, "index.html");
  navigator.clipboard?.writeText(url);
  alert("คัดลอกลิงก์ร้านแล้ว: " + url);
}

function renderStore() {
  const products = getProducts();
  const grid = document.getElementById("productGrid");
  if (!grid) return;

  grid.innerHTML = products.map(p => `
    <div class="card">
      <img src="${p.img || ""}" alt="${p.name}" />
      <div class="card-body">
        <strong>${p.name}</strong>
        <div class="price">${Number(p.price).toLocaleString()} บาท</div>
        <div style="font-size:13px;color:#555;">คงเหลือ: ${p.stock} ชิ้น</div>
        <select id="size-${p.id}">
          ${(p.sizes || ["Free"]).map(s => `<option value="${s}">ไซซ์ ${s}</option>`).join("")}
        </select>
        <button ${p.stock <= 0 ? "disabled" : ""} onclick="addToCart('${p.id}')">
          ${p.stock <= 0 ? "สินค้าหมด" : "หยิบใส่ตะกร้า"}
        </button>
      </div>
    </div>
  `).join("");
}

function addToCart(productId) {
  const products = getProducts();
  const p = products.find(x => x.id === productId);
  if (!p || p.stock <= 0) return;

  const size = document.getElementById(`size-${productId}`)?.value || "Free";
  const cart = load(KEYS.cart, []);
  const item = cart.find(x => x.id === productId && x.size === size);
  if (item) item.qty += 1;
  else cart.push({ id: p.id, name: p.name, price: p.price, size, qty: 1 });

  save(KEYS.cart, cart);
  renderCart();
}

function renderCart() {
  const cart = load(KEYS.cart, []);
  const el = document.getElementById("cartItems");
  const countEl = document.getElementById("cartCount");
  const totalEl = document.getElementById("cartTotal");
  if (!el) return;

  const count = cart.reduce((s, x) => s + x.qty, 0);
  const total = cart.reduce((s, x) => s + x.qty * x.price, 0);
  countEl.textContent = count;
  totalEl.textContent = total.toLocaleString();

  el.innerHTML = cart.length
    ? cart.map((x, i) => `
      <div class="row">
        <div>${x.name} (${x.size}) x ${x.qty}</div>
        <div>
          ${(x.price * x.qty).toLocaleString()} บ.
          <button class="secondary" style="padding:4px 8px;" onclick="removeCartItem(${i})">ลบ</button>
        </div>
      </div>
    `).join("")
    : "<p style='color:#666;'>ยังไม่มีสินค้าในตะกร้า</p>";
}

function removeCartItem(index) {
  const cart = load(KEYS.cart, []);
  cart.splice(index, 1);
  save(KEYS.cart, cart);
  renderCart();
}

async function checkout() {
  const cart = load(KEYS.cart, []);
  const name = document.getElementById("custName").value.trim();
  const phone = document.getElementById("custPhone").value.trim();
  const address = document.getElementById("custAddress").value.trim();
  const slipRef = document.getElementById("slipRef").value.trim();

  if (!cart.length) return alert("กรุณาเลือกสินค้าก่อนครับ");
  if (!name || !phone || !address) return alert("กรุณากรอกชื่อ เบอร์โทร และที่อยู่ให้ครบครับ");

  const products = getProducts();
  for (const item of cart) {
    const p = products.find(x => x.id === item.id);
    if (!p || p.stock < item.qty) return alert(`สต็อก ${item.name} ไม่พอครับ`);
  }
  for (const item of cart) {
    const p = products.find(x => x.id === item.id);
    p.stock -= item.qty;
  }
  save(KEYS.products, products);

  const total = cart.reduce((s, x) => s + x.qty * x.price, 0);
  const order = {
    id: "ORD-" + Date.now(),
    createdAt: new Date().toISOString(),
    customer: { name, phone, address, slipRef },
    items: cart,
    total,
    status: "รอตรวจสลิป"
  };

  const orders = load(KEYS.orders, []);
  orders.unshift(order);
  save(KEYS.orders, orders);
  save(KEYS.cart, []);

  if (ORDER_WEBHOOK_URL) {
    try {
      await fetch(ORDER_WEBHOOK_URL, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify(order)
      });
    } catch (e) {
      console.warn("Webhook error:", e);
    }
  }

  document.getElementById("orderStatus").textContent = `สั่งซื้อสำเร็จ! เลขออเดอร์ ${order.id}`;
  renderStore();
  renderCart();
}

function addProduct() {
  const name = document.getElementById("pName").value.trim();
  const price = Number(document.getElementById("pPrice").value);
  const sizes = (document.getElementById("pSizes").value || "Free").split(",").map(s => s.trim()).filter(Boolean);
  const stock = Number(document.getElementById("pStock").value || 0);
  const img = document.getElementById("pImg").value.trim();

  if (!name || !price) return alert("กรอกชื่อสินค้าและราคาให้ครบครับ");

  const products = getProducts();
  products.unshift({ id: "p-" + Date.now(), name, price, sizes, stock, img });
  save(KEYS.products, products);
  renderAdmin();
}

function deleteProduct(id) {
  const products = getProducts().filter(p => p.id !== id);
  save(KEYS.products, products);
  renderAdmin();
}

function updateOrderStatus(orderId, status) {
  const orders = load(KEYS.orders, []);
  const o = orders.find(x => x.id === orderId);
  if (o) {
    o.status = status;
    save(KEYS.orders, orders);
    renderAdmin();
  }
}

function renderAdmin() {
  const products = getProducts();
  const orders = load(KEYS.orders, []);

  const now = new Date();
  const todayKey = now.toISOString().slice(0, 10);
  const monthKey = now.toISOString().slice(0, 7);

  const todaySales = orders
    .filter(o => o.createdAt.slice(0, 10) === todayKey && o.status !== "ยกเลิก")
    .reduce((s, o) => s + o.total, 0);

  const monthSales = orders
    .filter(o => o.createdAt.slice(0, 7) === monthKey && o.status !== "ยกเลิก")
    .reduce((s, o) => s + o.total, 0);

  document.getElementById("todaySales").textContent = todaySales.toLocaleString();
  document.getElementById("monthSales").textContent = monthSales.toLocaleString();
  document.getElementById("orderCount").textContent = orders.length;

  document.getElementById("adminProducts").innerHTML = `
    <table>
      <thead><tr><th>สินค้า</th><th>ราคา</th><th>ไซซ์</th><th>สต็อก</th><th>จัดการ</th></tr></thead>
      <tbody>
        ${products.map(p => `
          <tr>
            <td>${p.name}</td>
            <td>${Number(p.price).toLocaleString()}</td>
            <td>${(p.sizes || []).join(", ")}</td>
            <td>${p.stock}</td>
            <td><button class="danger" onclick="deleteProduct('${p.id}')">ลบ</button></td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  document.getElementById("adminOrders").innerHTML = `
    <table>
      <thead><tr><th>เลขออเดอร์</th><th>ลูกค้า</th><th>ยอดรวม</th><th>สถานะ</th></tr></thead>
      <tbody>
        ${orders.map(o => `
          <tr>
            <td>${o.id}<br><small>${new Date(o.createdAt).toLocaleString("th-TH")}</small></td>
            <td>${o.customer.name} (${o.customer.phone})<br><small>${o.customer.address}</small></td>
            <td>${Number(o.total).toLocaleString()} บ.</td>
            <td>
              <select onchange="updateOrderStatus('${o.id}', this.value)">
                ${["รอตรวจสลิป", "เตรียมส่ง", "ส่งแล้ว", "ยกเลิก"].map(st =>
                  `<option value="${st}" ${o.status === st ? "selected" : ""}>${st}</option>`
                ).join("")}
              </select>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function exportOrdersCSV() {
  const orders = load(KEYS.orders, []);
  const rows = [
    ["order_id", "created_at", "customer_name", "phone", "address", "total", "status"],
    ...orders.map(o => [
      o.id, o.createdAt, o.customer.name, o.customer.phone,
      `"${(o.customer.address || "").replace(/"/g, '""')}"`, o.total, o.status
    ])
  ];
  const csv = "\uFEFF" + rows.map(r => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}
