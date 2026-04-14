-- SQLite database schema for LAN Admin Panel

-- PCs table for managing workstations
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

-- Bookings table for PC reservations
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

-- Fridge items table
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

-- Fridge sales table
CREATE TABLE IF NOT EXISTS fridge_sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    total_price DECIMAL(10,2) NOT NULL,
    sale_time TEXT DEFAULT CURRENT_TIMESTAMP,
    customer_name TEXT,
    FOREIGN KEY (item_id) REFERENCES fridge_items(id)
);

-- PC sessions table for tracking usage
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

-- Daily reports table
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

-- Payment records table for diagram
CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK (type IN ('pc_session', 'fridge_sale', 'topup')),
    amount DECIMAL(10,2) NOT NULL,
    description TEXT,
    payment_time TEXT DEFAULT CURRENT_TIMESTAMP,
    reference_id INTEGER, -- ID of the related record
    customer_name TEXT,
    payment_method TEXT DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card'))
);

-- Users table for admin authentication
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'admin' CHECK (role IN ('admin', 'manager')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Insert default data - 21 PCs: 7 VIP, 7 Комфорт, 7 Стандарт
INSERT OR IGNORE INTO pcs (name, status, hourly_rate, tier) VALUES 
    ('PC-01', 'available', 120.00, 'VIP'),
    ('PC-02', 'available', 120.00, 'VIP'),
    ('PC-03', 'available', 120.00, 'VIP'),
    ('PC-04', 'available', 120.00, 'VIP'),
    ('PC-05', 'available', 120.00, 'VIP'),
    ('PC-06', 'available', 120.00, 'VIP'),
    ('PC-07', 'available', 120.00, 'VIP'),
    ('PC-08', 'available', 100.00, 'Комфорт'),
    ('PC-09', 'available', 100.00, 'Комфорт'),
    ('PC-10', 'available', 100.00, 'Комфорт'),
    ('PC-11', 'available', 100.00, 'Комфорт'),
    ('PC-12', 'available', 100.00, 'Комфорт'),
    ('PC-13', 'available', 100.00, 'Комфорт'),
    ('PC-14', 'available', 100.00, 'Комфорт'),
    ('PC-15', 'available', 80.00, 'Стандарт'),
    ('PC-16', 'available', 80.00, 'Стандарт'),
    ('PC-17', 'available', 80.00, 'Стандарт'),
    ('PC-18', 'available', 80.00, 'Стандарт'),
    ('PC-19', 'available', 80.00, 'Стандарт'),
    ('PC-20', 'available', 80.00, 'Стандарт'),
    ('PC-21', 'available', 80.00, 'Стандарт');

INSERT OR IGNORE INTO fridge_items (name, quantity, price, category, image) VALUES 
('Red Bull', 0, 180.00, 'drinks', 'pic/rb.jpg'),
    ('Adrenaline Rush', 0, 170.00, 'drinks', 'pic/adr.jpg'),
    ('Monster',  0, 190.00, 'drinks', 'pic/Monster.jpg'),
    ('Burn', 0, 165.00, 'drinks', 'pic/Burn.jpg'),
    ('Gorilla', 0, 160.00, 'drinks', 'pic/Gorilla.jpg'),
    ('Flash Up', 0, 150.00, 'drinks', 'pic/Flash Up.jpg'),
    ('Lit Energy', 0, 155.00, 'drinks', 'pic/Lit Energy.jpg'),
    ('Water 0.5', 0, 80.00, 'drinks', 'pic/Water.jpg'),
    ('Cola 0.5', 0, 120.00, 'drinks', 'pic/Cola.jpg'),
    ('Fanta 0.5', 0, 120.00, 'drinks', 'pic/Fanta.jpg'),
    ('Juice 0.33', 0, 110.00, 'drinks', 'pic/Juice.jpg'),
    ('Sandwich', 0, 220.00, 'food', 'pic/Cookie.jpg'),
    ('Snickers', 0, 110.00, 'snacks', 'pic/Snickers.png'),
    ('Twix', 0, 110.00, 'snacks', 'pic/Twix.jpg'),
    ('Mars', 0, 110.00, 'snacks', 'pic/Mars.jpg'),
    ('KitKat', 0, 120.00, 'snacks', 'pic/KitKat.jpg'),  
    ('Bounty', 0, 120.00, 'snacks', 'pic/Bounty.jpg'),
    ('Chips', 0, 140.00, 'snacks', 'pic/Chips.jpg'),
    ('Nuts', 0, 130.00, 'snacks', 'pic/Nuts.jpg'),
    ('Cookies', 0, 100.00, 'snacks', 'pic/Food.jpg');

-- Insert default admin user (password: admin123)
INSERT OR IGNORE INTO users (username, password, role) VALUES 
    ('admin', 'admin123', 'admin');