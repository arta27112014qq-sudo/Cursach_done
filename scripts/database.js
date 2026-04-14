// Database manager for LAN Admin Panel using sql.js
const DB_SCHEMA_VERSION = '13';
class DatabaseManager {
    constructor() {
        this.db = null;
        this.initialized = false;
    }

    async init() {
        if (this.initialized) return;

        try {
            // Initialize sql.js
            const SQL = await initSqlJs({
                locateFile: (file) => `/${file}`
            });

            // Check schema version
            const savedVersion = localStorage.getItem('lanAdminDbVersion');
            const savedDb = localStorage.getItem('lanAdminDb');

            if (savedDb && savedVersion === DB_SCHEMA_VERSION) {
                // Load existing database
                const u8array = new Uint8Array(JSON.parse(savedDb));
                this.db = new SQL.Database(u8array);
            } else {
                // Create new database (clear old if exists)
                localStorage.removeItem('lanAdminDb');
                this.db = new SQL.Database();
                await this.initFromSqlFile();
                localStorage.setItem('lanAdminDbVersion', DB_SCHEMA_VERSION);
            }

            this.ensureSchema();

            this.initialized = true;
            console.log('Database initialized successfully');
        } catch (error) {
            console.error('Database initialization error:', error);
            throw error;
        }
    }

    async initFromSqlFile() {
        try {
            // Add cache-busting parameter to force reload SQL file when version changes
            const response = await fetch(`database.sql?v=${DB_SCHEMA_VERSION}`);
            if (!response.ok) {
                throw new Error(`Failed to load database.sql: ${response.status}`);
            }
            const sql = await response.text();
            this.db.exec(sql);
            console.log('Database initialized from database.sql (v' + DB_SCHEMA_VERSION + ')');
        } catch (error) {
            console.error('Error loading SQL file:', error);
            // Fallback: create empty tables if SQL file not found
            this.createEmptyTables();
        }
    }

    createEmptyTables() {
        const tables = `
            CREATE TABLE IF NOT EXISTS pcs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                status TEXT DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'maintenance')),
                current_user TEXT,
                session_start_time TEXT,
                hourly_rate DECIMAL(10,2) DEFAULT 100.00,
                tier TEXT DEFAULT 'Стандарт' CHECK (tier IN ('VIP', 'Комфорт', 'Стандарт')),
                balance DECIMAL(10,2) DEFAULT 0.00
            );
            CREATE TABLE IF NOT EXISTS bookings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pc_id INTEGER NOT NULL,
                user_name TEXT NOT NULL,
                start_time TEXT NOT NULL,
                end_time TEXT NOT NULL,
                status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
                total_cost DECIMAL(10,2),
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (pc_id) REFERENCES pcs(id)
            );
            CREATE TABLE IF NOT EXISTS fridge_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                quantity INTEGER DEFAULT 0,
                price DECIMAL(10,2) NOT NULL,
                category TEXT DEFAULT 'other',
                min_stock_level INTEGER DEFAULT 5,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                image TEXT DEFAULT ''
            );
            CREATE TABLE IF NOT EXISTS fridge_sales (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_id INTEGER NOT NULL,
                quantity INTEGER NOT NULL,
                total_price DECIMAL(10,2) NOT NULL,
                sale_time TEXT DEFAULT CURRENT_TIMESTAMP,
                customer_name TEXT,
                FOREIGN KEY (item_id) REFERENCES fridge_items(id)
            );
            CREATE TABLE IF NOT EXISTS pc_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pc_id INTEGER NOT NULL,
                user_name TEXT NOT NULL,
                start_time TEXT NOT NULL,
                end_time TEXT,
                duration_minutes INTEGER,
                total_cost DECIMAL(10,2),
                status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed')),
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (pc_id) REFERENCES pcs(id)
            );
            CREATE TABLE IF NOT EXISTS daily_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_date TEXT UNIQUE NOT NULL,
                total_pc_revenue DECIMAL(10,2) DEFAULT 0,
                total_fridge_revenue DECIMAL(10,2) DEFAULT 0,
                total_revenue DECIMAL(10,2) DEFAULT 0,
                pc_sessions_count INTEGER DEFAULT 0,
                fridge_sales_count INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS payments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                type TEXT NOT NULL CHECK (type IN ('pc_session', 'fridge_sale', 'topup')),
                amount DECIMAL(10,2) NOT NULL,
                description TEXT,
                payment_time TEXT DEFAULT CURRENT_TIMESTAMP,
                reference_id INTEGER,
                customer_name TEXT,
                payment_method TEXT DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card'))
            );
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                password TEXT NOT NULL,
                role TEXT DEFAULT 'admin' CHECK (role IN ('admin', 'manager')),
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
        `;
        this.db.exec(tables);
    }

    ensureSchema() {
        const paymentColumns = this.query('PRAGMA table_info(payments)');
        const hasPaymentMethod = paymentColumns.some((col) => col.name === 'payment_method');
        if (!hasPaymentMethod) {
            this.run(`
                ALTER TABLE payments
                ADD COLUMN payment_method TEXT DEFAULT 'cash'
            `);
        }
    }

    save() {
        if (!this.db) return;
        
        const data = this.db.export();
        localStorage.setItem('lanAdminDb', JSON.stringify(Array.from(data)));
    }

    query(sql, params = []) {
        if (!this.db) throw new Error('Database not initialized');
        
        try {
            const stmt = this.db.prepare(sql);
            if (params.length > 0) {
                stmt.bind(params);
            }
            const result = [];
            
            while (stmt.step()) {
                const row = stmt.getAsObject();
                result.push(row);
            }
            
            stmt.free();
            return result;
        } catch (error) {
            console.error('Query error:', error, 'SQL:', sql, 'Params:', params);
            throw error;
        }
    }

    run(sql, params = []) {
        if (!this.db) throw new Error('Database not initialized');
        
        try {
            this.db.run(sql, params);
            this.save();
        } catch (error) {
            console.error('Run error:', error, 'SQL:', sql, 'Params:', params);
            throw error;
        }
    }

    normalizePaymentMethod(paymentMethod) {
        if (typeof paymentMethod !== 'string') return 'cash';
        const normalized = paymentMethod.trim().toLowerCase();
        if (normalized === 'card' || normalized.includes('карт')) return 'card';
        return 'cash';
    }

    // PC Management
    getPcs() {
        return this.query('SELECT * FROM pcs ORDER BY name');
    }

    updatePcStatus(id, status, userName = null) {
        const sql = status === 'available' 
            ? 'UPDATE pcs SET status = ?, current_user = NULL, session_start_time = NULL WHERE id = ?'
            : 'UPDATE pcs SET status = ?, current_user = ?, session_start_time = ? WHERE id = ?';
        
        const params = status === 'available' 
            ? [status, id]
            : [status, userName, new Date().toISOString(), id];
        
        this.run(sql, params);
    }

    topupPcBalance(pcId, amount, paymentMethod = 'cash') {
        if (amount <= 0) throw new Error('Amount must be positive');
        const normalizedPaymentMethod = this.normalizePaymentMethod(paymentMethod);
        
        // Update PC balance
        this.run('UPDATE pcs SET balance = balance + ? WHERE id = ?', [amount, pcId]);
        
        // Add payment record
        this.run(`
            INSERT INTO payments (type, amount, description, reference_id, customer_name, payment_method)
            VALUES (?, ?, ?, ?, ?, ?)
        `, ['topup', amount, `PC balance topup: +${amount} ₽`, pcId, 'Customer', normalizedPaymentMethod]);
    }

    getPcBalance(pcId) {
        const result = this.query('SELECT balance FROM pcs WHERE id = ?', [pcId]);
        return result.length > 0 ? result[0].balance : 0;
    }

    // Booking Management
    getBookings() {
        return this.query(`
            SELECT b.*, p.name as pc_name 
            FROM bookings b 
            JOIN pcs p ON b.pc_id = p.id 
            ORDER BY b.start_time
        `);
    }

    createBooking(pcId, userName, startTime, endTime) {
        const sql = `
            INSERT INTO bookings (pc_id, user_name, start_time, end_time, total_cost)
            VALUES (?, ?, ?, ?, ?)
        `;
        
        // Calculate cost (simplified - 100 rubles per hour)
        const start = new Date(startTime);
        const end = new Date(endTime);
        const hours = (end - start) / (1000 * 60 * 60);
        const totalCost = Math.round(hours * 100);
        
        this.run(sql, [pcId, userName, startTime, endTime, totalCost]);
        
        // Update PC status
        this.updatePcStatus(pcId, 'occupied', userName);
    }

    // Fridge Management
    getFridgeItems() {
        return this.query('SELECT * FROM fridge_items ORDER BY category, name');
    }

    updateFridgeItem(id, quantity, price) {
        this.run('UPDATE fridge_items SET quantity = ?, price = ? WHERE id = ?', [quantity, price, id]);
    }

    createFridgeSale(itemId, quantity, customerName, paymentMethod = 'cash') {
        const normalizedPaymentMethod = this.normalizePaymentMethod(paymentMethod);
        // Get item info - ensure itemId is integer
        const id = parseInt(itemId, 10);
        console.log('Creating fridge sale:', { itemId, id, quantity, customerName, originalType: typeof itemId });
        if (isNaN(id)) throw new Error('Invalid item ID: ' + itemId);
        const items = this.query('SELECT * FROM fridge_items WHERE id = ?', [id]);
        console.log('Query result:', items);
        if (items.length === 0) throw new Error('Item not found with ID: ' + id + ' (original: ' + itemId + ')');
        
        const item = items[0];
        const totalPrice = item.price * quantity;
        
        // Create sale record
        this.run(`
            INSERT INTO fridge_sales (item_id, quantity, total_price, customer_name)
            VALUES (?, ?, ?, ?)
        `, [id, quantity, totalPrice, customerName]);
        
        // Update item quantity
        this.run('UPDATE fridge_items SET quantity = quantity - ? WHERE id = ?', [quantity, id]);
        
        // Add payment record
        this.run(`
            INSERT INTO payments (type, amount, description, reference_id, customer_name, payment_method)
            VALUES (?, ?, ?, ?, ?, ?)
        `, ['fridge_sale', totalPrice, `Sale: ${item.name} x${quantity}`, this.getLastInsertId(), customerName, normalizedPaymentMethod]);
    }

    // Reports
    getDailyReport(date) {
        const reports = this.query('SELECT * FROM daily_reports WHERE report_date = ?', [date]);
        return reports.length > 0 ? reports[0] : null;
    }

    getPayments(startDate, endDate) {
        return this.query(`
            SELECT * FROM payments 
            WHERE payment_time BETWEEN ? AND ? 
            ORDER BY payment_time
        `, [startDate, endDate]);
    }

    getLastInsertId() {
        const result = this.query('SELECT last_insert_rowid() as id');
        return result[0].id;
    }

    // User Authentication
    verifyUser(username, password) {
        const result = this.query('SELECT * FROM users WHERE username = ? AND password = ?', [username, password]);
        return result.length > 0 ? result[0] : null;
    }

    getCurrentUser() {
        const userData = localStorage.getItem('lanAdminCurrentUser');
        return userData ? JSON.parse(userData) : null;
    }

    setCurrentUser(user) {
        if (user) {
            localStorage.setItem('lanAdminCurrentUser', JSON.stringify(user));
        } else {
            localStorage.removeItem('lanAdminCurrentUser');
        }
    }

    logout() {
        localStorage.removeItem('lanAdminCurrentUser');
        // Clear diagram data if function exists
        if (typeof window.clearDiagramData === 'function') {
            window.clearDiagramData();
        }
    }

    closeShift() {
        this.run('DELETE FROM payments');
    }

    // Sessions
    createPcSession(pcId, userName) {
        const sql = `
            INSERT INTO pc_sessions (pc_id, user_name, start_time)
            VALUES (?, ?, ?)
        `;
        this.run(sql, [pcId, userName, new Date().toISOString()]);
        return this.getLastInsertId();
    }

    endPcSession(sessionId) {
        const endTime = new Date().toISOString();
        const sessions = this.query('SELECT * FROM pc_sessions WHERE id = ?', [sessionId]);
        
        if (sessions.length > 0) {
            const session = sessions[0];
            const start = new Date(session.start_time);
            const end = new Date(endTime);
            const duration = Math.round((end - start) / (1000 * 60)); // minutes
            const cost = Math.round((duration / 60) * 100); // 100 rubles per hour
            
            this.run(`
                UPDATE pc_sessions 
                SET end_time = ?, duration_minutes = ?, total_cost = ?, status = 'completed'
                WHERE id = ?
            `, [endTime, duration, cost, sessionId]);
            
            // Add payment record
            this.run(`
                INSERT INTO payments (type, amount, description, reference_id, customer_name, payment_method)
                VALUES (?, ?, ?, ?, ?, ?)
            `, ['pc_session', cost, `PC Session: ${duration} minutes`, sessionId, session.user_name, 'cash']);
            
            // Update PC status to available
            this.run('UPDATE pcs SET status = ?, current_user = NULL, session_start_time = NULL WHERE id = ?', 
                    ['available', session.pc_id]);
        }
    }
}

// Global database instance
window.db = new DatabaseManager();

// Initialize database when page loads
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await window.db.init();
    } catch (error) {
        console.error('Failed to initialize database:', error);
    }
});
