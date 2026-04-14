// Reports module now uses SQLite database instead of localStorage

function formatRub(value) {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

function normalizePaymentMethod(paymentMethod) {
  const normalized = String(paymentMethod || "").trim().toLowerCase();
  if (normalized === "card" || normalized.includes("карт")) return "card";
  return "cash";
}

function loadReport() {
  if (!window.db || !window.db.initialized) {
    return { pcRevenueCash: 0, pcRevenueCard: 0, fridgeRevenueCash: 0, fridgeRevenueCard: 0 };
  }
  
  try {
    // Shift totals are accumulated from all current payment records.
    // These records are cleared on "Закрыть смену".
    const payments = window.db.query(
      `SELECT * FROM payments ORDER BY payment_time`
    );
    
    // Calculate totals by type and payment method
    let pcRevenueCash = 0;
    let pcRevenueCard = 0;
    let fridgeRevenueCash = 0;
    let fridgeRevenueCard = 0;
    
    payments.forEach(p => {
      const amount = Number(p.amount);
      const paymentMethod = normalizePaymentMethod(p.payment_method);
      if (p.type === 'pc_session') {
        if (paymentMethod === 'card') {
          pcRevenueCard += amount;
        } else {
          pcRevenueCash += amount;
        }
      } else if (p.type === 'fridge_sale' || p.type === 'topup') {
        if (paymentMethod === 'card') {
          fridgeRevenueCard += amount;
        } else {
          fridgeRevenueCash += amount;
        }
      }
    });
    
    return {
      pcRevenueCash,
      pcRevenueCard,
      fridgeRevenueCash,
      fridgeRevenueCard
    };
  } catch (error) {
    console.error('Error loading report:', error);
    return { pcRevenueCash: 0, pcRevenueCard: 0, fridgeRevenueCash: 0, fridgeRevenueCard: 0 };
  }
}

function saveReport(report) {
  // Reports are now automatically saved in database through payment records
  console.log('Report data saved to database');
}

function renderRevenue(report) {
  const pcTotal = report.pcRevenueCash + report.pcRevenueCard;
  const fridgeTotal = report.fridgeRevenueCash + report.fridgeRevenueCard;
  const dayTotal = pcTotal + fridgeTotal;
  
  document.getElementById("fridgeRevenueTotal").textContent = formatRub(fridgeTotal);
  document.getElementById("dayTotal").textContent = formatRub(dayTotal);
}

// Wait for database to be ready before loading report
function initReportsPage() {
  if (window.db && window.db.initialized) {
    const reportState = loadReport();
    renderRevenue(reportState);
    document.getElementById("fridgeRevenueCashInput").value = reportState.fridgeRevenueCash;
    document.getElementById("fridgeRevenueCardInput").value = reportState.fridgeRevenueCard;
  } else {
    setTimeout(initReportsPage, 100);
  }
}

initReportsPage();
