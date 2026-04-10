// Fridge management module now uses SQLite database instead of localStorage
let stockState = [];

function categoryName(category) {
  if (category === "drinks") return "Напитки";
  if (category === "snacks") return "Снеки";
  if (category === "food") return "Еда";
  return category;
}

// Wait for database to be ready before loading stock
function initFridgePage() {
  if (window.db && window.db.initialized) {
    loadStockFromDatabase();
  } else {
    setTimeout(initFridgePage, 100);
  }
}

function loadStockFromDatabase() {
  try {
    stockState = window.db.getFridgeItems();
    renderStock();
  } catch (error) {
    console.error('Error loading stock:', error);
  }
}

function renderStock() {
  const body = document.getElementById("stockTableBody");
  body.innerHTML = "";

  stockState.forEach((item, index) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${item.name}</td>
      <td>${categoryName(item.category)}</td>
      <td class="value-positive">${item.quantity} шт.</td>
      <td>${item.price} ₽</td>
      <td><input id="add-${index}" type="number" min="0" value="0" /></td>
      <td><button data-index="${index}" class="add-stock-btn">Добавить</button></td>
    `;
    body.appendChild(row);
  });

  document.querySelectorAll(".add-stock-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.index);
      const input = document.getElementById(`add-${index}`);
      const addCount = Number(input.value || 0);
      if (addCount > 0) {
        try {
          window.db.updateFridgeItem(stockState[index].id, stockState[index].quantity + addCount, stockState[index].price);
          loadStockFromDatabase(); // Reload from database
        } catch (error) {
          console.error('Error adding stock:', error);
        }
      }
    });
  });
}

initFridgePage();
