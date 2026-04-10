// Sales module now uses SQLite database instead of localStorage
let salesState = [];
const cart = {};

// Wait for database to be ready before loading stock
function initSalesPage() {
  if (window.db && window.db.initialized) {
    loadSalesFromDatabase();
  } else {
    setTimeout(initSalesPage, 100);
  }
}

function loadSalesFromDatabase() {
  try {
    salesState = window.db.getFridgeItems();
    console.log('Loaded fridge items from DB:', salesState);
    renderSales();
    renderPcSelect();
  } catch (error) {
    console.error('Error loading sales data:', error);
  }
}

function categoryOrder(category) {
  if (category === "drinks") return 1;
  if (category === "snacks") return 2;
  if (category === "food") return 3;
  return 4;
}

function categoryName(category) {
  if (category === "drinks") return "Напитки";
  if (category === "snacks") return "Снеки";
  if (category === "food") return "Еда";
  return category;
}

function formatRub(value) {
  return `${Number(value || 0).toLocaleString("ru-RU")} ₽`;
}

function updateReportFromSales(paymentMethod, foodTotal, topupAmount) {
  // Sales are now automatically recorded in database through createFridgeSale
  console.log(`Sales recorded: ${foodTotal} ₽ via ${paymentMethod}`);
  
  // Обновляем поля на странице отчета если она открыта
  if (document.getElementById('pcRevenueCashInput')) {
    document.getElementById('pcRevenueCashInput').value = report.pcRevenueCash;
    document.getElementById('pcRevenueCardInput').value = report.pcRevenueCard;
    document.getElementById('fridgeRevenueCashInput').value = report.fridgeRevenueCash;
    document.getElementById('fridgeRevenueCardInput').value = report.fridgeRevenueCard;
    
    // Обновляем отображение totals
    const pcTotal = report.pcRevenueCash + report.pcRevenueCard;
    const fridgeTotal = report.fridgeRevenueCash + report.fridgeRevenueCard;
    const dayTotal = pcTotal + fridgeTotal;
    
    document.getElementById("pcRevenueTotal").textContent = formatRub(pcTotal);
    document.getElementById("fridgeRevenueTotal").textContent = formatRub(fridgeTotal);
    document.getElementById("dayTotal").textContent = formatRub(dayTotal);
  }
}

function loadReport() {
  const raw = localStorage.getItem('lan-admin-report');
  if (!raw) return { pcRevenueCash: 0, pcRevenueCard: 0, fridgeRevenueCash: 0, fridgeRevenueCard: 0 };
  try {
    const parsed = JSON.parse(raw);
    return {
      pcRevenueCash: Number(parsed.pcRevenueCash || 0),
      pcRevenueCard: Number(parsed.pcRevenueCard || 0),
      fridgeRevenueCash: Number(parsed.fridgeRevenueCash || 0),
      fridgeRevenueCard: Number(parsed.fridgeRevenueCard || 0),
    };
  } catch (error) {
    return { pcRevenueCash: 0, pcRevenueCard: 0, fridgeRevenueCash: 0, fridgeRevenueCard: 0 };
  }
}

function saveReport(report) {
  localStorage.setItem('lan-admin-report', JSON.stringify(report));
}

function loadPcList() {
  if (!window.db || !window.db.initialized) return [];
  try {
    const pcs = window.db.query('SELECT * FROM pcs ORDER BY name');
    return pcs.map(pc => ({
      id: pc.name,
      tier: pc.tier || 'Стандарт'
    }));
  } catch (error) {
    console.error('Error loading PC list:', error);
    return [];
  }
}

function renderPcSelect() {
  const select = document.getElementById("topupPc");
  const pcs = loadPcList();
  select.innerHTML = `<option value="">Не пополнять</option>`;
  pcs.forEach((pc) => {
    const option = document.createElement("option");
    option.value = pc.id;
    option.textContent = `${pc.id} (${pc.tier || "ПК"})`;
    select.appendChild(option);
  });
}

function renderSales() {
  const root = document.getElementById("salesGroups");
  root.innerHTML = "";

  const categories = [...new Set(salesState.map((item) => item.category))].sort(
    (a, b) => categoryOrder(a) - categoryOrder(b)
  );

  categories.forEach((category) => {
    const section = document.createElement("section");
    section.className = "tier-section";
    section.innerHTML = `
      <div class="tier-header"><h3>${categoryName(category)}</h3></div>
      <div class="sales-grid" id="sales-${category}"></div>
    `;
    root.appendChild(section);

    const grid = document.getElementById(`sales-${category}`);
    salesState.forEach((item, index) => {
      if (item.category !== category) return;
      const itemCard = document.createElement("article");
      itemCard.className = "sale-card";
      itemCard.innerHTML = `
        <img src="${item.image}" alt="${item.name}" class="sale-photo" />
        <h4>${item.name}</h4>
        <p>Цена: <strong>${item.price} ₽</strong></p>
        <p>Остаток: <strong>${item.quantity} шт.</strong></p>
        <div class="sale-controls">
          <input type="number" min="1" max="${item.quantity}" value="1" data-index="${index}" class="sale-qty" />
          <button data-index="${index}" class="add-cart-btn" ${item.quantity <= 0 ? "disabled" : ""}>В чек</button>
        </div>
      `;
      grid.appendChild(itemCard);
    });
  });

  document.querySelectorAll(".add-cart-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.index);
      const item = salesState[index];
      const qtyInput = document.querySelector(`.sale-qty[data-index="${index}"]`);
      const qty = Math.max(1, Number(qtyInput.value || 1));
      if (item.quantity <= 0) return;
      if (qty > item.quantity) return;
      cart[index] = Number(cart[index] || 0) + qty;
      renderCart();
    });
  });
}

function renderCart() {
  const root = document.getElementById("cartItems");
  root.innerHTML = "";
  let foodTotal = 0;
  Object.entries(cart).forEach(([index, qty]) => {
    const item = salesState[Number(index)];
    if (!item || qty <= 0) return;
    const sum = qty * item.price;
    foodTotal += sum;
    const row = document.createElement("div");
    row.className = "cart-row";
    row.innerHTML = `
      <span>${item.name} × ${qty}</span>
      <span>${formatRub(sum)}</span>
    `;
    root.appendChild(row);
  });

  if (!root.innerHTML) root.innerHTML = "<p class='hint'>Товары не выбраны.</p>";

  const topupAmount = Number(document.getElementById("topupAmount").value || 0);
  document.getElementById("foodTotal").textContent = formatRub(foodTotal);
  document.getElementById("topupTotal").textContent = formatRub(topupAmount);
  document.getElementById("grandTotal").textContent = formatRub(foodTotal + topupAmount);
}

function checkout() {
  const note = document.getElementById("checkoutNote");
  const paymentMethod = document.getElementById("paymentMethod").value;
  const topupAmount = Number(document.getElementById("topupAmount").value || 0);
  const topupPc = document.getElementById("topupPc").value;
  const cartEntries = Object.entries(cart);
  
  if (!window.db || !window.db.initialized) {
    note.textContent = "База данных не готова. Попробуйте позже.";
    return;
  }

  if (topupAmount > 0 && !topupPc) {
    note.textContent = "Выберите ПК для пополнения.";
    return;
  }

  let foodTotal = 0;
  for (const [indexRaw, qty] of cartEntries) {
    const index = Number(indexRaw);
    const item = salesState[index];
    if (!item || qty <= 0) continue;
    if (item.quantity < qty) {
      note.textContent = `Недостаточно остатка: ${item.name}`;
      return;
    }
    foodTotal += qty * item.price;
  }

  if (foodTotal <= 0 && topupAmount <= 0) {
    note.textContent = "Добавьте товары или сумму пополнения.";
    return;
  }

  try {
    // Process sales through database
    for (const [indexRaw, qty] of cartEntries) {
      const index = Number(indexRaw);
      const item = salesState[index];
      console.log('Processing cart item:', { index, itemId: item?.id, itemName: item?.name, qty, item });
      if (!item || qty <= 0) continue;
      if (!item.id) {
        console.error('Item has no ID:', item);
        note.textContent = `Ошибка: товар "${item.name}" не имеет ID`;
        return;
      }
      
      // Create sale record in database
      window.db.createFridgeSale(item.id, qty, 'Customer');
    }

    if (topupAmount > 0 && topupPc) {
      // Get PC ID and update balance
      const dbPc = window.db.query('SELECT * FROM pcs WHERE name = ?', [topupPc])[0];
      if (dbPc) {
        window.db.topupPcBalance(dbPc.id, topupAmount);
      }
    }
  } catch (error) {
    console.error('Error processing checkout:', error);
    note.textContent = "Ошибка при обработке продажи.";
    return;
  }
  // Clear cart and refresh
  Object.keys(cart).forEach((key) => delete cart[key]);
  document.getElementById("topupAmount").value = "0";
  const total = foodTotal + topupAmount;
  note.textContent = `Оплата проведена (${paymentMethod}). Итого: ${formatRub(total)}.`;
  
  updateReportFromSales(paymentMethod, foodTotal, topupAmount);
}

document.getElementById("topupAmount").addEventListener("input", renderCart);
document.getElementById("checkoutBtn").addEventListener("click", checkout);

// Initialize sales page when database is ready
function initSalesModule() {
  if (window.db && window.db.initialized) {
    renderPcSelect();
    loadSalesFromDatabase();
    renderCart();
  } else {
    setTimeout(initSalesModule, 100);
  }
}

initSalesModule();
