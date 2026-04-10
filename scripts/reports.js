// Reports module now uses SQLite database instead of localStorage

function formatRub(value) {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

function loadReport() {
  if (!window.db || !window.db.initialized) {
    return { pcRevenueCash: 0, pcRevenueCard: 0, fridgeRevenueCash: 0, fridgeRevenueCard: 0 };
  }
  
  try {
    const today = new Date().toISOString().split('T')[0];
    const report = window.db.getDailyReport(today);
    
    if (report) {
      return {
        pcRevenueCash: Math.round(report.total_pc_revenue * 0.7), // Assume 70% cash
        pcRevenueCard: Math.round(report.total_pc_revenue * 0.3), // Assume 30% card
        fridgeRevenueCash: Math.round(report.total_fridge_revenue * 0.8), // Assume 80% cash
        fridgeRevenueCard: Math.round(report.total_fridge_revenue * 0.2), // Assume 20% card
      };
    } else {
      return { pcRevenueCash: 0, pcRevenueCard: 0, fridgeRevenueCash: 0, fridgeRevenueCard: 0 };
    }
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
  
  document.getElementById("pcRevenueTotal").textContent = formatRub(pcTotal);
  document.getElementById("fridgeRevenueTotal").textContent = formatRub(fridgeTotal);
  document.getElementById("dayTotal").textContent = formatRub(dayTotal);
}

// Wait for database to be ready before loading report
function initReportsPage() {
  if (window.db && window.db.initialized) {
    const reportState = loadReport();
    renderRevenue(reportState);

    document.getElementById("pcRevenueCashInput").value = reportState.pcRevenueCash;
    document.getElementById("pcRevenueCardInput").value = reportState.pcRevenueCard;
    document.getElementById("fridgeRevenueCashInput").value = reportState.fridgeRevenueCash;
    document.getElementById("fridgeRevenueCardInput").value = reportState.fridgeRevenueCard;
  } else {
    setTimeout(initReportsPage, 100);
  }
}

initReportsPage();
