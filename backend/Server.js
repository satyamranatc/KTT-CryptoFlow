import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import axios from 'axios';

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect('mongodb://localhost:27017/crypto-analysis')
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error('MongoDB connection error:', err));

// Define Crypto Schema
const cryptoSchema = new mongoose.Schema({
  symbol: { type: String, required: true, unique: true },
  priceChange: Number,
  priceChangePercent: Number,
  lastPrice: Number,
  highPrice: Number,
  lowPrice: Number,
  volume: Number,
  timestamp: { type: Date, default: Date.now }
});

const Crypto = mongoose.model('Crypto', cryptoSchema);

// Simple In-Memory Cache
const cache = new Map();
const CACHE_DURATION = 60 * 1000; // 1 minute

const getCache = (key) => {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }
  return null;
};

const setCache = (key, data) => {
  cache.set(key, { timestamp: Date.now(), data });
};

// Mock Data Generators
const generateMockTicker = (symbol) => ({
  symbol,
  priceChange: (Math.random() * 10 - 5).toFixed(2),
  priceChangePercent: (Math.random() * 10 - 5).toFixed(2),
  lastPrice: (Math.random() * 1000 + 100).toFixed(2),
  highPrice: (Math.random() * 1000 + 150).toFixed(2),
  lowPrice: (Math.random() * 1000 + 50).toFixed(2),
  volume: (Math.random() * 100000).toFixed(2),
  quoteVolume: (Math.random() * 1000000).toFixed(2),
  openTime: Date.now(),
  closeTime: Date.now()
});

const generateMockDepth = () => ({
  bids: Array.from({ length: 20 }, () => [(Math.random() * 1000).toFixed(2), (Math.random() * 5).toFixed(4)]),
  asks: Array.from({ length: 20 }, () => [(Math.random() * 1000 + 10).toFixed(2), (Math.random() * 5).toFixed(4)])
});

const generateMockTrades = () => Array.from({ length: 50 }, () => ({
  id: Math.floor(Math.random() * 1000000),
  price: (Math.random() * 1000).toFixed(2),
  qty: (Math.random() * 1).toFixed(4),
  quoteQty: (Math.random() * 1000).toFixed(2),
  time: Date.now() - Math.floor(Math.random() * 100000),
  isBuyerMaker: Math.random() > 0.5,
  isBestMatch: true
}));

const generateMockKlines = (limit) => Array.from({ length: limit }, (_, i) => [
  Date.now() - (limit - i) * 3600000,
  (Math.random() * 1000).toFixed(2),
  (Math.random() * 1000 + 10).toFixed(2),
  (Math.random() * 1000 - 10).toFixed(2),
  (Math.random() * 1000).toFixed(2),
  (Math.random() * 1000).toFixed(2),
  Date.now() - (limit - i - 1) * 3600000,
  (Math.random() * 10000).toFixed(2),
  100,
  (Math.random() * 5000).toFixed(2),
  (Math.random() * 5000).toFixed(2),
  "0"
]);

// Routes
// Batch Crypto Data
app.get('/api/crypto/batch', async (req, res) => {
  try {
    const { symbols } = req.query;
    const cacheKey = `batch_${symbols}`;

    const cachedData = getCache(cacheKey);
    if (cachedData) return res.json(cachedData);

    const formattedSymbols = JSON.stringify(symbols.split(','));
    const response = await axios.get(`https://api.binance.com/api/v3/ticker/24hr?symbols=${formattedSymbols}`);

    setCache(cacheKey, response.data);
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching batch crypto data (using mock):', error.message);
    // Fallback to mock data
    const symbolsList = req.query.symbols.split(',');
    const mockData = symbolsList.map(s => generateMockTicker(s));
    res.json(mockData);
  }
});

app.get('/api/crypto/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const cacheKey = `crypto_${symbol}`;

    const cachedData = getCache(cacheKey);
    if (cachedData) return res.json(cachedData);

    const response = await axios.get(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`);

    // Save to database (optional)
    try {
      await Crypto.findOneAndUpdate(
        { symbol: response.data.symbol },
        {
          priceChange: response.data.priceChange,
          priceChangePercent: response.data.priceChangePercent,
          lastPrice: response.data.lastPrice,
          highPrice: response.data.highPrice,
          lowPrice: response.data.lowPrice,
          volume: response.data.volume,
          timestamp: new Date()
        },
        { upsert: true, new: true }
      );
    } catch (dbError) {
      console.error('DB Write Error:', dbError);
    }

    setCache(cacheKey, response.data);
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching crypto data (using mock):', error.message);
    res.json(generateMockTicker(req.params.symbol));
  }
});

app.get('/api/crypto-history/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const cryptoData = await Crypto.find({ symbol }).sort({ timestamp: -1 }).limit(10);
    res.json(cryptoData);
  } catch (error) {
    console.error('Error fetching crypto history:', error);
    res.status(500).json({ error: 'Failed to fetch crypto history' });
  }
});

// Order Book (Depth)
app.get('/api/depth/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const cacheKey = `depth_${symbol}`;

    const cachedData = getCache(cacheKey);
    if (cachedData) return res.json(cachedData);

    const response = await axios.get(`https://api.binance.com/api/v3/depth?symbol=${symbol}&limit=20`);

    setCache(cacheKey, response.data);
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching depth data (using mock):', error.message);
    res.json(generateMockDepth());
  }
});

// Recent Trades
app.get('/api/trades/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const cacheKey = `trades_${symbol}`;

    const cachedData = getCache(cacheKey);
    if (cachedData) return res.json(cachedData);

    const response = await axios.get(`https://api.binance.com/api/v3/trades?symbol=${symbol}&limit=50`);

    setCache(cacheKey, response.data);
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching trades data (using mock):', error.message);
    res.json(generateMockTrades());
  }
});

// Klines (Candlestick Data)
app.get('/api/klines/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { interval = '1h', limit = 100, startTime } = req.query;
    const cacheKey = `klines_${symbol}_${interval}_${limit}_${startTime || 'latest'}`;

    const cachedData = getCache(cacheKey);
    if (cachedData) return res.json(cachedData);

    let apiUrl = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
    if (startTime) {
      apiUrl += `&startTime=${startTime}`;
    }

    const response = await axios.get(apiUrl);

    setCache(cacheKey, response.data);
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching kline data (using mock):', error.message);
    const limit = req.query.limit || 100;
    res.json(generateMockKlines(parseInt(limit)));
  }
});

// Exchange Info
app.get('/api/exchangeInfo', async (req, res) => {
  try {
    const cacheKey = 'exchangeInfo';
    const cachedData = getCache(cacheKey);
    if (cachedData) return res.json(cachedData);

    const response = await axios.get('https://api.binance.com/api/v3/exchangeInfo');

    setCache(cacheKey, response.data);
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching exchange info:', error);
    res.status(500).json({ error: 'Failed to fetch exchange info' });
  }
});

// Start server
app.listen(5500, () => {
  console.log(`Server running on port ${5500}`);
});