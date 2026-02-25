const express = require('express');
const fetch   = require('node-fetch');
const path    = require('path');

const app  = express();
const PORT = process.env.PORT || 3031;

const MEWS_BASE = 'https://api.mews.com';
const HOTEL_ID  = process.env.HOTEL_ID || 'd7de8bf1-aa38-4c24-86d8-836f8d91e7e3';

const ALLOWED = new Set([
  '/api/distributor/v1/hotels/get',
  '/api/distributor/v1/availability/get',
  '/api/distributor/v1/roomCategories/get',
  '/api/distributor/v1/products/get',
  '/api/distributor/v1/rates/get',
]);

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ── Config endpoint (tells the frontend the hotel ID) ─────────────────────
app.get('/config', (req, res) => {
  res.json({ hotelId: HOTEL_ID });
});

// ── Mews proxy ─────────────────────────────────────────────────────────────
app.post('/proxy/*', async (req, res) => {
  const mewsPath = '/' + req.params[0];
  if (!ALLOWED.has(mewsPath)) {
    return res.status(403).json({ error: 'Path not allowed.' });
  }

  // Always inject the correct HotelId
  const body = { ...req.body, HotelId: HOTEL_ID, Client: 'MewsRateChecker/2.0' };

  try {
    const upstream = await fetch(`${MEWS_BASE}${mewsPath}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
    });
    const data = await upstream.json();
    console.log(`[${new Date().toISOString()}] ${upstream.status} ${mewsPath}`);
    res.status(upstream.status).json(data);
  } catch (err) {
    console.error('Proxy error:', err.message);
    res.status(502).json({ error: 'Upstream request failed.', detail: err.message });
  }
});

app.get('*', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

app.listen(PORT, '0.0.0.0', () =>
  console.log(`\n  ✅  Mews Rate Checker running → http://0.0.0.0:${PORT}\n`)
);
