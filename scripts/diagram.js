// Diagram module now uses SQLite database instead of localStorage
let transactions = [];

function normalizePaymentMethod(paymentMethod) {
  const normalized = String(paymentMethod || "").trim().toLowerCase();
  if (normalized === "card" || normalized.includes("карт")) return "card";
  return "cash";
}

// Global function to clear diagram data (called from logout)
window.clearDiagramData = function() {
  transactions = [];
  if (typeof paymentChart !== 'undefined' && paymentChart) {
    paymentChart.data.datasets[0].data = [0, 0, 0];
    paymentChart.update();
  }
  if (typeof timelineChart !== 'undefined' && timelineChart) {
    timelineChart.data.labels = [];
    timelineChart.data.datasets.forEach(ds => ds.data = []);
    timelineChart.update();
  }
  // Clear display values
  const cashTotal = document.getElementById('cashTotal');
  const cardTotal = document.getElementById('cardTotal');
  const foodTotal = document.getElementById('foodTotal');
  if (cashTotal) cashTotal.textContent = '0 ₽';
  if (cardTotal) cardTotal.textContent = '0 ₽';
  if (foodTotal) foodTotal.textContent = '0 ₽';
};

// Wait for database to be ready before loading transactions
function initDiagramPage() {
  if (window.db && window.db.initialized) {
    loadTransactionsFromDatabase();
  } else {
    setTimeout(initDiagramPage, 100);
  }
}

function loadTransactionsFromDatabase() {
  try {
    const today = new Date();
    const startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7).toISOString();
    const endDate = today.toISOString();

    const dbPayments = window.db.getPayments(startDate, endDate);
    // Преобразуем данные из БД в нужный формат
    transactions = dbPayments.map(p => {
      const paymentDate = new Date(p.payment_time);
      const paymentMethod = normalizePaymentMethod(p.payment_method);
      return {
        date: paymentDate.toISOString().split('T')[0],
        time: paymentDate.toTimeString().slice(0, 5),
        type: p.type === 'fridge_sale' ? 'food' : paymentMethod,
        amount: Number(p.amount)
      };
    });
    renderDiagrams();
  } catch (error) {
    console.error('Error loading transactions:', error);
  }
}

// Transactions are now loaded directly from database
function collectRealTransactions() {
  // Data is automatically collected from database in loadTransactionsFromDatabase
  console.log('Transactions loaded from database');
}

let paymentChart, timelineChart, categoryChart;

// Инициализация диаграмм
function initCharts() {
  // Диаграмма по способам оплаты
  const paymentCtx = document.getElementById('paymentChart').getContext('2d');
  paymentChart = new Chart(paymentCtx, {
    type: 'doughnut',
    data: {
      labels: ['Пополнения наличными', 'Оплаты картой', 'Продажи еды'],
      datasets: [{
        data: [0, 0, 0],
        backgroundColor: [
          '#4CAF50',
          '#2196F3',
          '#FF9800'
        ],
        borderWidth: 2,
        borderColor: '#fff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              return context.label + ': ' + context.parsed + ' ₽';
            }
          }
        }
      }
    }
  });

  // Диаграмма динамики по времени
  const timelineCtx = document.getElementById('timelineChart').getContext('2d');
  timelineChart = new Chart(timelineCtx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Пополнения наличными',
          data: [],
          borderColor: '#4CAF50',
          backgroundColor: 'rgba(76, 175, 80, 0.1)',
          tension: 0.4
        },
        {
          label: 'Оплаты картой',
          data: [],
          borderColor: '#2196F3',
          backgroundColor: 'rgba(33, 150, 243, 0.1)',
          tension: 0.4
        },
        {
          label: 'Продажи еды',
          data: [],
          borderColor: '#FF9800',
          backgroundColor: 'rgba(255, 152, 0, 0.1)',
          tension: 0.4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: function(value) {
              return value + ' ₽';
            }
          }
        }
      }
    }
  });

  // Сразу обновляем данные
  updateCharts();
}

// Обновление данных диаграмм
function updateCharts() {
  const today = new Date().toISOString().split('T')[0];
  const todayTransactions = transactions.filter(t => t.date === today);

  // Подсчет totals
  const cashTotal = todayTransactions
    .filter(t => t.type === 'cash')
    .reduce((sum, t) => sum + t.amount, 0);
  
  const cardTotal = todayTransactions
    .filter(t => t.type === 'card')
    .reduce((sum, t) => sum + t.amount, 0);
  
  const foodTotal = todayTransactions
    .filter(t => t.type === 'food')
    .reduce((sum, t) => sum + t.amount, 0);

  // Обновление карточек
  document.getElementById('cashTotal').textContent = cashTotal + ' ₽';
  document.getElementById('cardTotal').textContent = cardTotal + ' ₽';
  document.getElementById('foodTotal').textContent = foodTotal + ' ₽';

  // Обновление диаграммы способов оплаты
  paymentChart.data.datasets[0].data = [cashTotal, cardTotal, foodTotal];
  paymentChart.update();

  // Обновление диаграммы динамики
  const timeSlots = {};
  todayTransactions.forEach(t => {
    const hour = t.time.split(':')[0] + ':00';
    if (!timeSlots[hour]) {
      timeSlots[hour] = { cash: 0, card: 0, food: 0 };
    }
    timeSlots[hour][t.type] += t.amount;
  });

  const sortedHours = Object.keys(timeSlots).sort();
  timelineChart.data.labels = sortedHours;
  timelineChart.data.datasets[0].data = sortedHours.map(h => timeSlots[h].cash);
  timelineChart.data.datasets[1].data = sortedHours.map(h => timeSlots[h].card);
  timelineChart.data.datasets[2].data = sortedHours.map(h => timeSlots[h].food);
  timelineChart.update();
  
  console.log('Timeline data:', timeSlots); // Для отладки
}

// Initialize diagram page when database is ready
function renderDiagrams() {
  if (!paymentChart) {
    initCharts();
  } else {
    updateCharts();
  }
}

initDiagramPage();
