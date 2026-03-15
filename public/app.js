const state = {
  token: localStorage.getItem("token"),
  user: JSON.parse(localStorage.getItem("user") || "null"),
  cart: JSON.parse(localStorage.getItem("cart") || "[]"),
};

const main = document.getElementById("main");
const userInfo = document.getElementById("user-info");
const quickLogin = document.getElementById("quick-login");
const quickLogout = document.getElementById("quick-logout");
const searchBar = document.getElementById("search-bar");
const searchInput = document.getElementById("search-input");
const searchBtn = document.getElementById("search-btn");

let allProducts = [];

async function api(path, options = {}) {
  const headers = options.headers || {};
  headers["Content-Type"] = "application/json";
  if (state.token) {
    headers["Authorization"] = `Bearer ${state.token}`;
  }
  console.log(`API Request: ${options.method || 'GET'} /api${path}`);
  const res = await fetch(`/api${path}`, { ...options, headers });
  console.log(`API Response: ${res.status} for ${path}`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || res.statusText);
  }
  const data = await res.json();
  console.log(`API Data received for ${path}:`, data);
  return data;
}

function setUser(user, token) {
  state.user = user;
  state.token = token;
  localStorage.setItem("user", JSON.stringify(user));
  localStorage.setItem("token", token);
  localStorage.setItem("loginTime", Date.now());
  renderNav();
}

function logout() {
  state.user = null;
  state.token = null;
  localStorage.removeItem("user");
  localStorage.removeItem("token");
  localStorage.removeItem("loginTime");
  renderNav();
  renderHome();
}

function renderNav() {
  // Hide the top nav login button (we use a floating quick button instead)
  const loginNavBtn = document.getElementById("nav-login");
  const navLogoutBtn = document.getElementById("nav-logout");
  const adminNavBtn = document.getElementById("nav-admin");

  if (loginNavBtn) loginNavBtn.classList.add("hidden");
  if (navLogoutBtn) navLogoutBtn.classList.add("hidden");
  if (adminNavBtn) adminNavBtn.classList.add("hidden");

  userInfo.style.display = "none";
  userInfo.innerHTML = "";

  if (state.user) {
    quickLogin.classList.add("hidden");
    quickLogout.classList.remove("hidden");

    const navOrders = document.getElementById("nav-orders");
    if (navOrders) navOrders.style.display = "block";

    if (navLogoutBtn) navLogoutBtn.classList.remove("hidden");

    if (state.user.is_admin && adminNavBtn) {
      adminNavBtn.classList.remove("hidden");
    }
  } else {
    quickLogin.classList.remove("hidden");
    quickLogout.classList.add("hidden");

    const navOrders = document.getElementById("nav-orders");
    if (navOrders) navOrders.style.display = "none";
  }
}

function showError(message) {
  main.innerHTML = `<div class="card"><h2>Xato</h2><p>${message}</p></div>`;
}

function renderHome() {
  document.body.classList.add("home-bg");
  main.innerHTML = `
    <div class="hero-card">
      <h1>Onlayn dokonga xush kelibsiz</h1>
      <p class="hero-lead">Mahsulotlarni ko'ring, savatchaga qo'shing va buyurtma bering.</p>
      <div class="hero-buttons">
        <button class="primary hero-btn" onclick="renderProducts()">Mahsulotlar</button>
        <button class="secondary hero-btn" onclick="renderLogin()">Kirish</button>
      </div>
    </div>`;
  searchBar.classList.add("hidden");
}

async function renderProducts(params = {}) {
  try {
    const queryParams = new URLSearchParams(params).toString();
    const data = await api(`/products?${queryParams}`);
    allProducts = data.products || data; // Backward compatible
    populateCategoryFilter();
    renderProductList(allProducts);
    searchBar.classList.remove("hidden");
  } catch (err) {
    showError(err.message);
  }
}

function populateCategoryFilter() {
  const select = document.getElementById("category-filter");
  select.innerHTML = '<option value="">Barcha kategoriyalar</option>';
  const cats = [...new Set(allProducts.map(p => p.category_name).filter(Boolean))];
  cats.forEach(cat => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    select.append(opt);
  });
}

function applyFilters() {
  const query = document.getElementById("search-input").value.toLowerCase().trim();
  const priceMin = parseFloat(document.getElementById("price-min").value) || 0;
  const priceMax = parseFloat(document.getElementById("price-max").value) || Infinity;
  const catFilter = document.getElementById("category-filter").value;

  let filtered = allProducts.filter(p => 
    p.name.toLowerCase().includes(query) &&
    p.price >= priceMin &&
    p.price <= priceMax &&
    (!catFilter || p.category_name === catFilter)
  );
  renderProductList(filtered);
}

function renderProductList(products = []) {
  if (!Array.isArray(products)) {
    showError('Mahsulotlar ro\'yxati xatosi');
    return;
  }
  main.innerHTML = "";
  const list = document.createElement("div");
  products.forEach((product) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <h3>${product.name}</h3>
      ${product.image_url ? `<img src="${product.image_url}" alt="${product.name}" class="product-image" />` : ""}
      <p class="small">Kategoriya: ${product.category_name || "-"}</p>
      <p>${product.description || "Tavsif yo‘q"}</p>
      <p><strong>Narx:</strong> ${product.price}  | <strong>Omborda:</strong> ${product.quantity}</p>
    `;
    const btn = document.createElement("button");
    btn.className = "primary";
    btn.textContent = "Savatchaga qo‘shish";
    btn.disabled = product.quantity <= 0;
    btn.onclick = () => {
      addToCart(product);
    };
    card.append(btn);

    const reviewsBtn = document.createElement("button");
    reviewsBtn.className = "secondary small toggle-reviews";
    reviewsBtn.innerHTML = "▼ Reytinglar";
    reviewsBtn.onclick = () => toggleReviews(product.id, card, reviewsBtn);
    card.append(reviewsBtn);
    list.append(card);
  });

  main.append(list);
}

function addToCart(product) {
  const existing = state.cart.find((item) => item.product_id === product.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({ product_id: product.id, name: product.name, price: product.price, quantity: 1 });
  }
  localStorage.setItem("cart", JSON.stringify(state.cart));
  alert("Savatchaga qo‘shildi");
}

function renderCart() {
  const cart = state.cart;
  main.innerHTML = "";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = "<h2>Cart</h2>";

  if (!cart.length) {
    card.innerHTML += "<p>Savatcha bo‘sh.</p>";
    main.append(card);
    return;
  }

  const table = document.createElement("table");
  table.style.width = "100%";
  table.innerHTML = `
    <thead>
      <tr>
        <th>Mahsulot</th>
        <th>Soni</th>
        <th>Narxi</th>
        <th>Jami</th>
        <th></th>
      </tr>
    </thead>
    <tbody></tbody>
  `;

  const tbody = table.querySelector("tbody");
  let total = 0;

  cart.forEach((item, index) => {
    const row = document.createElement("tr");
    const itemTotal = item.price * item.quantity;
    total += itemTotal;
    row.innerHTML = `
      <td>${item.name}</td>
      <td>${item.quantity}</td>
      <td>${item.price}</td>
      <td>${itemTotal.toFixed(2)}</td>
      <td><button data-idx="${index}" class="small">Remove</button></td>
    `;
    tbody.append(row);
  });

  card.append(table);
  const summary = document.createElement("p");
  summary.innerHTML = `<strong>Jami:</strong> ${total.toFixed(2)}`;
  card.append(summary);

  const orderBtn = document.createElement("button");
  orderBtn.className = "primary";
  orderBtn.textContent = "Buyurtma berish";
  orderBtn.onclick = createOrder;
  card.append(orderBtn);

  main.append(card);

  card.querySelectorAll("button.small").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const idx = Number(e.target.dataset.idx);
      state.cart.splice(idx, 1);
      localStorage.setItem("cart", JSON.stringify(state.cart));
      renderCart();
    });
  });

  searchBar.classList.add("hidden");
}

async function createOrder() {
  if (!state.user) {
    alert("Buyurtma berish uchun avvalo tizimga kiring.");
    return;
  }

  try {
    const items = state.cart.map((item) => ({ product_id: item.product_id, quantity: item.quantity }));
    const order = await api("/orders", { method: "POST", body: JSON.stringify({ items }) });
    state.cart = [];
    localStorage.setItem("cart", JSON.stringify(state.cart));
    alert(`Buyurtma qabul qilindi (id: ${order.id})`);
    renderHome();
  } catch (err) {
    showError(err.message);
  }
}

function renderLogin() {
  main.innerHTML = "";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <h2>Kirish</h2>
    <label>Email</label>
    <input id="login-email" type="email" />
    <label>Parol</label>
    <input id="login-password" type="password" />
    <button id="login-btn" class="primary">Kirish</button>
    <hr />
    <h3>Ro‘yxatdan o‘tish</h3>
    <label>Ism</label>
    <input id="register-name" type="text" />
    <label>Email</label>
    <input id="register-email" type="email" />
    <label>Parol</label>
    <input id="register-password" type="password" />
    <button id="register-btn" class="primary">Ro‘yxatdan o‘tish</button>
  `;
  main.append(card);

  card.querySelector("#login-btn").onclick = login;
  card.querySelector("#register-btn").onclick = register;

  searchBar.classList.add("hidden");
}

async function login() {
  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;
  try {
    const res = await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    setUser(res.user, res.token);
    renderHome();
  } catch (err) {
    showError(err.message);
  }
}

async function register() {
  const name = document.getElementById("register-name").value;
  const email = document.getElementById("register-email").value;
  const password = document.getElementById("register-password").value;
  try {
    const res = await api("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
    setUser(res.user, res.token);
    renderHome();
  } catch (err) {
    showError(err.message);
  }
}

async function renderAdmin() {
  if (!state.user || !state.user.is_admin) {
    showError("Admin huquqi kerak. Admin sifatida kiring.");
    return;
  }
  try {
    const [products, categories] = await Promise.all([api("/products"), api("/categories")]);

    let editingProductId = null;

    main.innerHTML = "";
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <h2>Admin panel</h2>
      <p class="small">Mahsulot qo‘shish yoki tahrirlash:</p>
      <label>Nomi</label>
      <input id="admin-name" />
      <label>Narxi</label>
      <input id="admin-price" type="number" step="0.01" />
      <label>Kategoriya</label>
      <select id="admin-category"></select>
      <label>Ombordagi soni</label>
      <input id="admin-quantity" type="number" min="0" />
      <label>Tavsif</label>
      <input id="admin-description" />
      <label>Rasm URL</label>
      <input id="admin-image" placeholder="Masalan: /images/mahsulot.jpg" />
      <div class="admin-actions">
        <button id="admin-save" class="primary">Saqlash</button>
        <button id="admin-cancel" class="secondary">Bekor qilish</button>
      </div>
      <hr />
      <h3>Mavjud mahsulotlar</h3>
      <div id="admin-products"></div>
    `;

    main.append(card);

    const categorySelect = document.getElementById("admin-category");
    categories.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.name;
      categorySelect.append(opt);
    });

    function resetForm() {
      editingProductId = null;
      document.getElementById("admin-name").value = "";
      document.getElementById("admin-price").value = "";
      document.getElementById("admin-category").value = categories[0]?.id || "";
      document.getElementById("admin-quantity").value = "";
      document.getElementById("admin-description").value = "";
      document.getElementById("admin-image").value = "";
      document.getElementById("admin-save").textContent = "Saqlash";
    }

    async function saveProduct() {
      const name = document.getElementById("admin-name").value;
      const price = Number(document.getElementById("admin-price").value);
      const categoryValue = document.getElementById("admin-category").value;
      const category_id = categoryValue ? Number(categoryValue) : null;
      const quantity = Number(document.getElementById("admin-quantity").value);
      const description = document.getElementById("admin-description").value;
      const image_url = document.getElementById("admin-image").value;

      try {
        if (editingProductId) {
          const updated = await api(`/products/${editingProductId}`, {
            method: "PUT",
            body: JSON.stringify({ name, price, category_id, quantity, description, image_url }),
          });
          const idx = products.findIndex((p) => p.id === editingProductId);
          if (idx !== -1) products[idx] = { ...updated, category_name: categories.find((c) => c.id === updated.category_id)?.name };
          alert("Mahsulot yangilandi");
        } else {
          const newProduct = await api("/products", {
            method: "POST",
            body: JSON.stringify({ name, price, category_id, quantity, description, image_url }),
          });
          products.push({ ...newProduct, category_name: categories.find((c) => c.id === newProduct.category_id)?.name });
          alert("Mahsulot qo‘shildi");
        }

        resetForm();
        renderProductList();
      } catch (err) {
        showError(err.message);
      }
    }

    function renderProductList() {
      const list = document.getElementById("admin-products");
      list.innerHTML = "";
      products.forEach((p) => {
        const item = document.createElement("div");
        item.className = "card";
        item.innerHTML = `
          <strong>${p.name}</strong> (${p.category_name || "-"})<br />
          Narx: ${p.price} | Ombor: ${p.quantity}
          <div class="admin-item-actions">
            <button class="secondary admin-edit">Tahrirlash</button>
            <button class="danger admin-delete">O'chirish</button>
          </div>
        `;

        item.querySelector(".admin-edit").onclick = () => {
          editingProductId = p.id;
          document.getElementById("admin-name").value = p.name;
          document.getElementById("admin-price").value = p.price;
          document.getElementById("admin-category").value = p.category_id || categories[0]?.id;
          document.getElementById("admin-quantity").value = p.quantity;
          document.getElementById("admin-description").value = p.description || "";
          document.getElementById("admin-image").value = p.image_url || "";
          document.getElementById("admin-save").textContent = "Yangilash";
          window.scrollTo({ top: 0, behavior: "smooth" });
        };

        item.querySelector(".admin-delete").onclick = async () => {
          if (!confirm(`'${p.name}' ni o'chirishni hohlaysizmi?`)) return;
          try {
            await api(`/products/${p.id}`, { method: "DELETE" });
            const idx = products.findIndex((x) => x.id === p.id);
            if (idx !== -1) products.splice(idx, 1);
            renderProductList();
          } catch (err) {
            showError(err.message);
          }
        };

        list.append(item);
      });
    }

    document.getElementById("admin-save").onclick = saveProduct;
    document.getElementById("admin-cancel").onclick = resetForm;

    renderProductList();

    // Admin stats charts
    try {
      const stats = await api("/admin/stats");
      const statsHtml = `
        <div class="stats-section card">
          <h3>📊 Statistika</h3>
          <div class="kpi-cards">
            <div class="kpi-card">
              <h4>Jami daromad</h4>
              <p class="kpi-value">${stats.totalRevenue.toLocaleString()} so'm</p>
            </div>
            <div class="kpi-card">
              <h4>Jami buyurtmalar</h4>
              <p class="kpi-value">${stats.totalOrders}</p>
            </div>
          </div>
          <canvas id="dailyChart" height="250" style="max-height: 250px; margin: 1rem 0;"></canvas>
          <canvas id="topChart" height="250" style="max-height: 250px;"></canvas>
        </div>
      `;
      card.insertAdjacentHTML('afterend', statsHtml);

      // Daily revenue bar
      const dailyCtx = document.getElementById('dailyChart').getContext('2d');
      new Chart(dailyCtx, {
        type: 'bar',
        data: {
          labels: stats.dailyRevenue.map(d => d.date),
          datasets: [{
            label: 'Daromad',
            data: stats.dailyRevenue.map(d => parseFloat(d.revenue)),
            backgroundColor: 'rgba(34, 197, 94, 0.7)',
            borderColor: 'rgba(34, 197, 94, 1)',
            borderWidth: 2
          }]
        },
        options: {
          responsive: true,
          scales: { y: { beginAtZero: true } }
        }
      });

      // Top products pie
      const topCtx = document.getElementById('topChart').getContext('2d');
      new Chart(topCtx, {
        type: 'pie',
        data: {
          labels: stats.topProducts.map(p => p.name),
          datasets: [{
            data: stats.topProducts.map(p => parseFloat(p.revenue)),
            backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']
          }]
        },
        options: { responsive: true }
      });
    } catch (statsErr) {
      console.error('Stats chart error:', statsErr);
    }

  } catch (err) {
    showError(err.message);
  }

  searchBar.classList.add("hidden");
}

async function getReviews(productId) {
  try {
    return await api(`/products/${productId}/reviews`);
  } catch (err) {
    console.error('Reviews load error:', err);
    return [];
  }
}

function renderStars(rating) {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  let stars = '';
  for (let i = 0; i < 5; i++) {
    if (i < full) stars += '⭐';
    else if (i === full && half) stars += '⭐️';
    else stars += '☆';
  }
  return stars;
}

function toggleReviews(productId, container, btn) {
  let reviewsDiv = container.querySelector('.reviews-section');
  if (reviewsDiv) {
    const isHidden = reviewsDiv.style.display === 'none';
    reviewsDiv.style.display = isHidden ? 'block' : 'none';
    btn.innerHTML = isHidden ? '▲ Reytinglar' : '▼ Reytinglar';
  } else {
    renderReviews(productId, container);
  }
}

async function renderReviews(productId, container) {
  if (!state.user) return;
  const reviews = await getReviews(productId);
  const reviewsDiv = document.createElement('div');
  reviewsDiv.className = 'reviews-section';
  reviewsDiv.innerHTML = '<h4> Foydalanuvchi fikrlari </h4>';

  const avgRating = reviews.length ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1) : 'N/A';
  reviewsDiv.innerHTML += `<p class="avg-rating"><strong>Ortacha: ${renderStars(avgRating)} (${avgRating})</strong></p>`;

  // Form
  const form = document.createElement('div');
  form.className = 'review-form';
  form.innerHTML = `
    <label> Sizning reytingingiz: </label>
    <select id="review-rating-${productId}">
      <option value="">Tanlang</option>
      ${[1,2,3,4,5].map(r => `<option value="${r}">${renderStars(r)}</option>`).join('')}
    </select>
    <textarea id="review-comment-${productId}" placeholder="Ijobiy fikringizni yozing..." maxlength="500"></textarea>
    <button class="primary small" onclick="postReview(${productId})">Jo'natish</button>
  `;
  reviewsDiv.append(form);

  // List
  const list = document.createElement('div');
  reviews.forEach(r => {
    const item = document.createElement('div');
    item.className = 'review-item';
    item.innerHTML = `
      <div><strong>${r.user_name}</strong> ${renderStars(r.rating)}</div>
      ${r.comment ? `<p>${r.comment}</p>` : ''}
      <small>${new Date(r.created_at).toLocaleDateString('uz-UZ')}</small>
    `;
    list.append(item);
  });
  reviewsDiv.append(list);
  container.append(reviewsDiv);
}

async function postReview(productId) {
  const ratingEl = document.getElementById(`review-rating-${productId}`);
  const commentEl = document.getElementById(`review-comment-${productId}`);
  const rating = ratingEl.value;
  const comment = commentEl.value.trim();
  if (!rating) return alert('Reyting tanlang');
  try {
    await api(`/products/${productId}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment })
    });
    alert('Rahmat! Reyting qo\\u2018shildi.');
    ratingEl.value = '';
    commentEl.value = '';
    // Reload reviews
    const productCards = document.querySelectorAll('.product-card[data-id]');
    const card = Array.from(productCards).find(c => c.dataset.id == productId);
    if (card) {
      const container = card.querySelector('.reviews-container') || card;
      renderReviews(productId, container);
    }
    // Refresh products for avg
    allProducts = await api('/products');
    renderProductList(allProducts);
  } catch (err) {
    alert(err.message);
  }
}

function renderMyOrders() {
  if (!state.user) {
    showError('Buyurtmalarni ko\\u2019rish uchun kirish shart.');
    return;
  }
  main.innerHTML = '<div class="loading">Yuklanmoqda...</div>';
  api('/orders')
    .then(orders => {
      const div = document.createElement('div');
      div.className = 'orders-list';
      if (!orders.length) {
        div.innerHTML = '<p>Sizda buyurtmalar yo\\u2019q.</p>';
      } else {
        orders.forEach(order => {
          const card = document.createElement('div');
          card.className = 'card order-card';
          const statusClass = order.status === 'completed' ? 'success' : order.status === 'shipped' ? 'warning' : 'pending';
          card.innerHTML = `
            <h3>Buyurtma #${order.id}</h3>
            <p><strong>Jami:</strong> ${order.total_price} so\\u2019m</p>
            <p><strong>Holati:</strong> <span class="status ${statusClass}">${order.status === 'pending' ? 'Kutilmoqda' : order.status === 'shipped' ? 'Yetkazilmoqda' : 'Bajarildi'}</span></p>
            <p><small>${new Date(order.created_at).toLocaleString('uz-UZ')}</small></p>
          `;
          div.append(card);
        });
      }
      main.innerHTML = '';
      main.append(div);
    })
    .catch(showError);
  searchBar.classList.add('hidden');
}

function toggleTheme() {
  const isDark = document.body.classList.toggle("dark");
  const btn = document.getElementById("nav-theme");
  btn.textContent = isDark ? "☀️" : "🌙";
  localStorage.setItem("theme", isDark ? "dark" : "light");
}

function init() {
  // Theme
  const savedTheme = localStorage.getItem("theme") || "light";
  if (savedTheme === "dark") {
    document.body.classList.add("dark");
    document.getElementById("nav-theme").textContent = "☀️";
  }
  document.getElementById("nav-theme").onclick = toggleTheme;

  document.body.classList.add("home-bg");
  document.getElementById("nav-home").onclick = renderHome;
  document.getElementById("nav-products").onclick = renderProducts;
  document.getElementById("nav-cart").onclick = renderCart;
  document.getElementById("nav-admin").onclick = renderAdmin;
  quickLogin.onclick = renderLogin;
  quickLogout.onclick = logout;

  searchBtn.onclick = performSearch;
  searchInput.onkeyup = (e) => {
    if (e.key === "Enter") performSearch();
  };

  if (state.user) {
    const loginTime = localStorage.getItem("loginTime");
    if (loginTime && Date.now() - parseInt(loginTime) > 30 * 60 * 1000) {
      logout();
    }
  }

  renderNav();
  renderHome();
}

document.getElementById("nav-orders").onclick = renderMyOrders;

function performSearch() {
  const query = searchInput.value.toLowerCase().trim();
  if (!query) {
    renderProductList(allProducts);
    return;
  }
  const filtered = allProducts.filter(p => p.name.toLowerCase().includes(query));
  renderProductList(filtered);
}

init();

