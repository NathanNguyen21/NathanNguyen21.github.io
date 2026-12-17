const crypto = require('crypto');
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '100kb' }));

// MySQL Connection Pool (handles reconnection & concurrent requests safely)
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'sannmedata_base',
  user: process.env.DB_USER || 'server_name',
  password: process.env.DB_PASSWORD || 'someweakpassword',
  database: process.env.DB_NAME || 'hehe',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

const db = pool.promise();

// Password hashing helpers using Node's built-in scrypt (zero extra dependencies)
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

function verifyPassword(password, storedPassword) {
  if (typeof storedPassword !== 'string') return false;

  const parts = storedPassword.split(':');
  if (
    parts.length === 2 &&
    /^[0-9a-f]{32}$/i.test(parts[0]) &&
    /^[0-9a-f]{128}$/i.test(parts[1])
  ) {
    const [salt, keyHex] = parts;
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    return derivedBuf.length === keyBuf.length && crypto.timingSafeEqual(derivedBuf, keyBuf);
  }

  // Backward-compatible constant-time check for legacy plaintext rows
  const a = Buffer.from(password);
  const b = Buffer.from(storedPassword);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function generateId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

// ============= API ENDPOINTS =============

// GET all products
app.get('/api/products', async (req, res) => {
  try {
    const [results] = await db.query('SELECT * FROM Products ORDER BY product_id');
    res.json(results);
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// GET single product by ID
app.get('/api/products/:id', async (req, res) => {
  const productId = Number(req.params.id);
  if (!Number.isInteger(productId) || productId < 1) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  try {
    const [results] = await db.query('SELECT * FROM Products WHERE product_id = ?', [productId]);
    if (results.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(results[0]);
  } catch (err) {
    console.error('Error fetching product:', err);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// GET predesigned bouquet with product details
app.get('/api/bouquets/:productId', async (req, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId) || productId < 1) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  const query = `
    SELECT b.*, p.name, p.price, p.stock, p.image, p.description
    FROM Predesigned_Bouquet b
    JOIN Products p ON b.product_id = p.product_id
    WHERE p.product_id = ?
  `;

  try {
    const [results] = await db.query(query, [productId]);
    if (results.length === 0) {
      return res.status(404).json({ error: 'Bouquet not found' });
    }
    res.json(results[0]);
  } catch (err) {
    console.error('Error fetching bouquet:', err);
    res.status(500).json({ error: 'Failed to fetch bouquet' });
  }
});

// ============= SAVE ORDER ENDPOINT (Transactional Checkout) =============
app.post('/api/orders', async (req, res) => {
  const { customerId, items, total } = req.body || {};

  if (typeof customerId !== 'string' || !customerId.trim()) {
    return res.status(400).json({ error: 'Valid customerId is required' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must include at least one item' });
  }

  const parsedTotal = Number(total);
  if (!Number.isFinite(parsedTotal) || parsedTotal < 0) {
    return res.status(400).json({ error: 'Valid order total is required' });
  }

  for (const item of items) {
    const pid = Number(item && item.id);
    const qty = Number(item && item.quantity);
    if (!Number.isInteger(pid) || pid < 1 || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ error: 'Each order item requires a valid id and positive integer quantity' });
    }
  }

  const orderId = generateId('ORD');
  const orderDate = new Date().toISOString().slice(0, 10);
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    await conn.query(
      'INSERT INTO Orders (order_id, customer_id, order_date, total_amount, status) VALUES (?, ?, ?, ?, ?)',
      [orderId, customerId.trim(), orderDate, Number(parsedTotal.toFixed(2)), 'Pending']
    );

    for (const item of items) {
      const pid = Number(item.id);
      const qty = Number(item.quantity);

      // Atomically decrement stock if sufficient inventory exists
      const [stockResult] = await conn.query(
        'UPDATE Products SET stock = stock - ? WHERE product_id = ? AND stock >= ?',
        [qty, pid, qty]
      );
      if (stockResult.affectedRows === 0) {
        await conn.rollback();
        return res.status(400).json({ error: `Insufficient stock for product ${pid}` });
      }

      await conn.query(
        'INSERT INTO Order_Product (order_id, product_id, quantity) VALUES (?, ?, ?)',
        [orderId, pid, qty]
      );
    }

    await conn.commit();
    res.status(201).json({ message: 'Order placed', orderId });
  } catch (err) {
    await conn.rollback();
    console.error('Error creating order:', err);
    res.status(500).json({ error: 'Failed to place order' });
  } finally {
    conn.release();
  }
});

// ============= GET ORDER HISTORY ENDPOINT =============
app.get('/api/orders/:customerId', async (req, res) => {
  const customerId = (req.params.customerId || '').trim();
  if (!customerId) {
    return res.status(400).json({ error: 'Valid customerId is required' });
  }

  const query = `
    SELECT o.order_id, o.order_date, o.total_amount, o.status,
           p.name AS product_name, p.price, op.quantity
    FROM Orders o
    JOIN Order_Product op ON o.order_id = op.order_id
    JOIN Products p ON op.product_id = p.product_id
    WHERE o.customer_id = ?
    ORDER BY o.order_date DESC, o.order_id DESC
  `;

  try {
    const [results] = await db.query(query, [customerId]);
    const orders = {};
    results.forEach((row) => {
      if (!orders[row.order_id]) {
        orders[row.order_id] = {
          id: row.order_id,
          date: row.order_date,
          total: row.total_amount,
          status: row.status,
          items: []
        };
      }
      orders[row.order_id].items.push({
        name: row.product_name,
        price: row.price,
        quantity: row.quantity
      });
    });

    res.json(Object.values(orders));
  } catch (err) {
    console.error('Error fetching order history:', err);
    res.status(500).json({ error: 'Failed to fetch order history' });
  }
});

// UPDATE product stock atomically (prevents negative-stock race conditions)
app.patch('/api/products/:id/stock', async (req, res) => {
  const productId = Number(req.params.id);
  const quantity = Number(req.body && req.body.quantity);

  if (!Number.isInteger(productId) || productId < 1) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ error: 'Invalid quantity' });
  }

  try {
    const [updateResult] = await db.query(
      'UPDATE Products SET stock = stock - ? WHERE product_id = ? AND stock >= ?',
      [quantity, productId, quantity]
    );

    if (updateResult.affectedRows > 0) {
      return res.json({ message: 'Stock updated successfully' });
    }

    const [existing] = await db.query('SELECT stock FROM Products WHERE product_id = ?', [productId]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    return res.status(400).json({ error: 'Not enough stock' });
  } catch (err) {
    console.error('Error updating stock:', err);
    res.status(500).json({ error: 'Failed to update stock' });
  }
});

// UPDATE customer shipping address
app.put('/api/customers/:customerId/address', async (req, res) => {
  const customerId = (req.params.customerId || '').trim();
  const address = typeof (req.body && req.body.address) === 'string' ? req.body.address.trim() : '';

  if (!customerId || !address) {
    return res.status(400).json({ error: 'Valid customerId and address are required' });
  }

  try {
    const [result] = await db.query(
      'UPDATE Customer SET address = ? WHERE customer_id = ?',
      [address, customerId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json({ message: 'Address updated successfully', address });
  } catch (err) {
    console.error('Error updating address:', err);
    res.status(500).json({ error: 'Failed to update address' });
  }
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', message: 'Server is running' });
  } catch (err) {
    console.error('Health check database failure:', err);
    res.status(503).json({ status: 'degraded', database: 'disconnected' });
  }
});

// Register new user
app.post('/api/register', async (req, res) => {
  const { name, email, password, address, phone } = req.body || {};

  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';
  const trimmedAddress = typeof address === 'string' ? address.trim() : '';

  if (!trimmedName || !normalizedEmail || rawPassword.length < 9 || !trimmedAddress) {
    return res.status(400).json({
      error: 'Name, valid email, address, and a password of at least 9 characters are required.'
    });
  }

  const customerId = generateId('CUST');
  const passwordHash = hashPassword(rawPassword);

  try {
    await db.query(
      'INSERT INTO Customer (customer_id, name, email, password, address, phone) VALUES (?, ?, ?, ?, ?, ?)',
      [customerId, trimmedName, normalizedEmail, passwordHash, trimmedAddress, phone || null]
    );

    res.status(201).json({ message: 'User registered successfully', customerId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'This email is already registered.' });
    }
    console.error('Error registering user:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// User login
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!normalizedEmail || !rawPassword) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const [results] = await db.query('SELECT * FROM Customer WHERE email = ?', [normalizedEmail]);
    if (results.length === 0 || !verifyPassword(rawPassword, results[0].password)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = results[0];
    res.json({
      message: 'Login successful',
      user: {
        name: user.name,
        email: user.email,
        address: user.address,
        phone: user.phone,
        customerId: user.customer_id
      }
    });
  } catch (err) {
    console.error('Error logging in:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`API available at http://localhost:${PORT}/api/products`);
});

// Handle shutdown gracefully
function shutdown() {
  server.close(() => {
    pool.end(() => {
      console.log('Database pool closed');
      process.exit(0);
    });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
