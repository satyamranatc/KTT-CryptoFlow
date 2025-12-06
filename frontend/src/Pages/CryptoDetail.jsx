import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, TrendingUp, TrendingDown, DollarSign, Activity, Layers, BarChart2, List, PieChart, Anchor, Gauge, Zap, Scale, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { ComposedChart, Line, Bar, BarChart, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Area, AreaChart } from 'recharts';

const CryptoDetail = () => {
  const { symbol } = useParams();
  const [crypto, setCrypto] = useState(null);
  const [depth, setDepth] = useState(null);
  const [trades, setTrades] = useState([]);
  const [klines, setKlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // overview, chart, depth, trades, analytics
  const [interval, setTimeframe] = useState('1h'); // 1h, 4h, 1d, 1w
  const [showFullHistory, setShowFullHistory] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const fetchData = async (isBackground = false) => {
      try {
        if (!isBackground) setLoading(true);

        // Base requests (always needed)
        const requests = [
          axios.get(`http://localhost:5500/api/crypto/${symbol}`, { signal: controller.signal }),
          axios.get(`http://localhost:5500/api/depth/${symbol}`, { signal: controller.signal }),
          axios.get(`http://localhost:5500/api/trades/${symbol}`, { signal: controller.signal }),
        ];

        // Klines request (conditional)
        let klinesUrl = `http://localhost:5500/api/klines/${symbol}?interval=${interval}&limit=1000`;
        if (showFullHistory) {
          // Jan 1, 2017 timestamp: 1483228800000
          klinesUrl += `&startTime=1483228800000`;
        }
        requests.push(axios.get(klinesUrl, { signal: controller.signal }));

        const [tickerRes, depthRes, tradesRes, klinesRes] = await Promise.all(requests);

        setCrypto(tickerRes.data);
        setDepth(depthRes.data);
        setTrades(tradesRes.data);

        // Format Klines for Recharts
        const formattedKlines = klinesRes.data.map(k => ({
          time: new Date(k[0]), // Keep as Date object for flexible formatting
          open: parseFloat(k[1]),
          high: parseFloat(k[2]),
          low: parseFloat(k[3]),
          close: parseFloat(k[4]),
          volume: parseFloat(k[5]),
          quoteVolume: parseFloat(k[7]),
          buyVolume: parseFloat(k[10]), // Taker buy quote asset volume
          sellVolume: parseFloat(k[7]) - parseFloat(k[10]) // Total - Buy
        }));
        setKlines(formattedKlines);

        setLoading(false);
      } catch (err) {
        if (axios.isCancel(err)) return;
        console.error('Error fetching data:', err);
        setLoading(false);
      }
    };

    fetchData();
    const intervalId = setInterval(() => fetchData(true), 30000); // Refresh every 30s

    return () => {
      clearInterval(intervalId);
      controller.abort();
    };
  }, [symbol, interval, showFullHistory]);

  if (loading || !crypto) return (
    <div className="flex items-center justify-center h-[80vh]">
      <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-primary-500"></div>
    </div>
  );

  const priceChange = parseFloat(crypto.priceChangePercent);
  const isPositive = priceChange >= 0;

  // --- Analytics Calculations ---

  // 1. Net Order Flow & CVD (Conditional: Trades vs Klines)
  let buyVolume, sellVolume, totalFlowVolume, buyPressure, cvdData;

  if (showFullHistory) {
    // Historical Data (Derived from Klines)
    buyVolume = klines.reduce((acc, k) => acc + k.buyVolume, 0);
    sellVolume = klines.reduce((acc, k) => acc + k.sellVolume, 0);
    totalFlowVolume = buyVolume + sellVolume;
    buyPressure = totalFlowVolume > 0 ? (buyVolume / totalFlowVolume) * 100 : 50;

    let cumulativeDelta = 0;
    cvdData = klines.map(k => {
      const delta = k.buyVolume - k.sellVolume;
      cumulativeDelta += delta;
      return {
        time: k.time.toLocaleDateString(),
        cvd: cumulativeDelta
      };
    });
  } else {
    // Recent Data (Derived from Trades)
    buyVolume = trades.reduce((acc, t) => !t.isBuyerMaker ? acc + parseFloat(t.quoteQty) : acc, 0);
    sellVolume = trades.reduce((acc, t) => t.isBuyerMaker ? acc + parseFloat(t.quoteQty) : acc, 0);
    totalFlowVolume = buyVolume + sellVolume;
    buyPressure = totalFlowVolume > 0 ? (buyVolume / totalFlowVolume) * 100 : 50;

    let cumulativeDelta = 0;
    cvdData = trades.map(t => {
      const tradeVol = parseFloat(t.quoteQty);
      const delta = !t.isBuyerMaker ? tradeVol : -tradeVol; // Buy = positive, Sell = negative
      cumulativeDelta += delta;
      return {
        time: new Date(t.time).toLocaleTimeString(),
        cvd: cumulativeDelta
      };
    });
  }

  // 2. Order Book Imbalance & Spread
  const totalBids = depth ? depth.bids.reduce((acc, b) => acc + parseFloat(b[1]), 0) : 0;
  const totalAsks = depth ? depth.asks.reduce((acc, a) => acc + parseFloat(a[1]), 0) : 0;
  const totalDepth = totalBids + totalAsks;
  const bidRatio = totalDepth > 0 ? (totalBids / totalDepth) * 100 : 50;

  const bestBid = depth && depth.bids.length > 0 ? parseFloat(depth.bids[0][0]) : 0;
  const bestAsk = depth && depth.asks.length > 0 ? parseFloat(depth.asks[0][0]) : 0;
  const spread = bestAsk - bestBid;
  const spreadPercent = bestBid > 0 ? (spread / bestBid) * 100 : 0;

  // 3. Trade Size Distribution (Only available for recent trades)
  const smallTrades = trades.filter(t => parseFloat(t.quoteQty) < 1000).reduce((acc, t) => acc + parseFloat(t.quoteQty), 0);
  const mediumTrades = trades.filter(t => parseFloat(t.quoteQty) >= 1000 && parseFloat(t.quoteQty) < 10000).reduce((acc, t) => acc + parseFloat(t.quoteQty), 0);
  const largeTrades = trades.filter(t => parseFloat(t.quoteQty) >= 10000).reduce((acc, t) => acc + parseFloat(t.quoteQty), 0);

  const distributionData = [
    { name: 'Retail (<$1k)', value: smallTrades, fill: '#60a5fa' },
    { name: 'Traders ($1k-$10k)', value: mediumTrades, fill: '#a78bfa' },
    { name: 'Whales (>$10k)', value: largeTrades, fill: '#f472b6' }
  ];

  // 4. Volatility (Standard Deviation of Close Prices)
  const closePrices = klines.map(k => k.close);
  const meanPrice = closePrices.reduce((a, b) => a + b, 0) / closePrices.length;
  const variance = closePrices.reduce((a, b) => a + Math.pow(b - meanPrice, 2), 0) / closePrices.length;
  const stdDev = Math.sqrt(variance);
  const volatility = (stdDev / meanPrice) * 100;

  // 5. VWAP (Volume Weighted Average Price)
  const totalPV = trades.reduce((acc, t) => acc + (parseFloat(t.price) * parseFloat(t.qty)), 0);
  const totalV = trades.reduce((acc, t) => acc + parseFloat(t.qty), 0);
  const vwap = totalV > 0 ? totalPV / totalV : 0;

  // Whale Watch
  const whaleTrades = trades.filter(t => parseFloat(t.quoteQty) > 10000);

  // Chart Data Preparation
  const candleData = klines.map(k => ({
    ...k,
    bottom: Math.min(k.open, k.close),
    height: Math.abs(k.open - k.close),
    color: k.close > k.open ? '#4ade80' : '#f87171'
  }));

  const minPrice = Math.min(...klines.map(k => k.low));
  const maxPrice = Math.max(...klines.map(k => k.high));

  // Date Formatter for XAxis
  const formatXAxis = (date) => {
    if (interval === '1h' || interval === '4h') {
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }
    return date.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      <Link to="/" className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
        <ArrowLeft size={20} />
        Back to Overview
      </Link>

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-5xl font-bold text-white mb-2 flex items-center gap-3">
            {crypto.symbol}
            <span className="text-lg font-normal px-3 py-1 rounded-full bg-dark-700 text-gray-300 border border-white/10">
              Rank #1
            </span>
          </h1>
        </div>
        <div className="text-right">
          <p className="text-6xl font-bold text-white tracking-tight">
            ${parseFloat(crypto.lastPrice).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <div className={`flex items-center justify-end gap-2 mt-2 text-xl font-medium ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
            {isPositive ? <TrendingUp size={24} /> : <TrendingDown size={24} />}
            {isPositive ? '+' : ''}{priceChange.toFixed(2)}% (24h)
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-white/10 pb-1 overflow-x-auto">
        {[
          { id: 'overview', icon: Activity, label: 'Overview' },
          { id: 'analytics', icon: PieChart, label: 'Order Flow' },
          { id: 'chart', icon: BarChart2, label: 'Candle Chart' },
          { id: 'depth', icon: Layers, label: 'Order Book' },
          { id: 'trades', icon: List, label: 'Recent Trades' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors relative whitespace-nowrap ${activeTab === tab.id ? 'text-primary-500' : 'text-gray-400 hover:text-white'
              }`}
          >
            <tab.icon size={18} />
            {tab.label}
            {activeTab === tab.id && (
              <motion.div
                layoutId="activeTab"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500"
              />
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="min-h-[500px]">
        {activeTab === 'overview' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Primary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="p-6 rounded-2xl bg-dark-800/50 border border-white/5">
                <p className="text-gray-400 text-sm mb-1">24h High</p>
                <p className="text-2xl font-bold text-white">${parseFloat(crypto.highPrice).toLocaleString()}</p>
              </div>
              <div className="p-6 rounded-2xl bg-dark-800/50 border border-white/5">
                <p className="text-gray-400 text-sm mb-1">24h Low</p>
                <p className="text-2xl font-bold text-white">${parseFloat(crypto.lowPrice).toLocaleString()}</p>
              </div>
              <div className="p-6 rounded-2xl bg-dark-800/50 border border-white/5">
                <p className="text-gray-400 text-sm mb-1">Volume (24h)</p>
                <p className="text-2xl font-bold text-white">${parseFloat(crypto.volume).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
              </div>
              <div className="p-6 rounded-2xl bg-dark-800/50 border border-white/5">
                <p className="text-gray-400 text-sm mb-1">Quote Volume</p>
                <p className="text-2xl font-bold text-white">${parseFloat(crypto.quoteVolume).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
              </div>
            </div>

            {/* Advanced Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="glass-panel p-6 rounded-2xl flex items-center gap-4">
                <div className="p-3 bg-purple-500/20 rounded-xl text-purple-400">
                  <Zap size={24} />
                </div>
                <div>
                  <p className="text-gray-400 text-sm">Volatility (1h)</p>
                  <p className="text-xl font-bold text-white">{volatility.toFixed(2)}%</p>
                </div>
              </div>
              <div className="glass-panel p-6 rounded-2xl flex items-center gap-4">
                <div className="p-3 bg-blue-500/20 rounded-xl text-blue-400">
                  <Scale size={24} />
                </div>
                <div>
                  <p className="text-gray-400 text-sm">Spread</p>
                  <p className="text-xl font-bold text-white">{spreadPercent.toFixed(3)}%</p>
                </div>
              </div>
              <div className="glass-panel p-6 rounded-2xl flex items-center gap-4">
                <div className="p-3 bg-orange-500/20 rounded-xl text-orange-400">
                  <DollarSign size={24} />
                </div>
                <div>
                  <p className="text-gray-400 text-sm">VWAP (Session)</p>
                  <p className="text-xl font-bold text-white">${vwap.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'analytics' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Net Order Flow */}
              <div className="glass-panel p-8 rounded-2xl">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                  <Activity className="text-primary-500" />
                  Net Order Flow {showFullHistory ? '(Historical)' : '(Last 50 Trades)'}
                </h3>
                <div className="mb-4 flex justify-between text-sm font-medium">
                  <span className="text-green-400">Buying Pressure</span>
                  <span className="text-red-400">Selling Pressure</span>
                </div>
                <div className="h-6 w-full bg-dark-700 rounded-full overflow-hidden flex">
                  <div
                    className="h-full bg-green-500 transition-all duration-500"
                    style={{ width: `${buyPressure}%` }}
                  ></div>
                  <div
                    className="h-full bg-red-500 transition-all duration-500"
                    style={{ width: `${100 - buyPressure}%` }}
                  ></div>
                </div>
                <div className="mt-4 flex justify-between text-2xl font-bold">
                  <span className="text-green-400">{buyPressure.toFixed(1)}%</span>
                  <span className="text-red-400">{(100 - buyPressure).toFixed(1)}%</span>
                </div>
              </div>

              {/* Order Book Imbalance */}
              <div className="glass-panel p-8 rounded-2xl">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                  <Layers className="text-primary-500" />
                  Order Book Imbalance
                </h3>
                <div className="mb-4 flex justify-between text-sm font-medium">
                  <span className="text-green-400">Bids (Support)</span>
                  <span className="text-red-400">Asks (Resistance)</span>
                </div>
                <div className="h-6 w-full bg-dark-700 rounded-full overflow-hidden flex">
                  <div
                    className="h-full bg-green-500/80 transition-all duration-500"
                    style={{ width: `${bidRatio}%` }}
                  ></div>
                  <div
                    className="h-full bg-red-500/80 transition-all duration-500"
                    style={{ width: `${100 - bidRatio}%` }}
                  ></div>
                </div>
                <div className="mt-4 flex justify-between text-2xl font-bold">
                  <span className="text-green-400">{bidRatio.toFixed(1)}%</span>
                  <span className="text-red-400">{(100 - bidRatio).toFixed(1)}%</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* CVD Chart */}
              <div className="glass-panel p-6 rounded-2xl h-[400px]">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                  <TrendingUp className="text-blue-400" />
                  Cumulative Volume Delta (CVD)
                </h3>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cvdData}>
                    <defs>
                      <linearGradient id="colorCvd" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                    <XAxis dataKey="time" stroke="#666" tick={{ fill: '#9ca3af' }} />
                    <YAxis stroke="#666" tick={{ fill: '#9ca3af' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#121212', border: '1px solid #333' }}
                      itemStyle={{ color: '#fff' }}
                    />
                    <Area type="monotone" dataKey="cvd" stroke="#3b82f6" fillOpacity={1} fill="url(#colorCvd)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Trade Size Distribution */}
              <div className="glass-panel p-6 rounded-2xl h-[400px]">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                  <PieChart className="text-purple-400" />
                  Trade Size Distribution
                </h3>
                {showFullHistory ? (
                  <div className="flex items-center justify-center h-full text-gray-500 text-center px-4">
                    Trade size distribution is only available for recent trades, not aggregated historical data.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={distributionData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" horizontal={false} />
                      <XAxis type="number" stroke="#666" tick={{ fill: '#9ca3af' }} />
                      <YAxis dataKey="name" type="category" stroke="#666" tick={{ fill: '#fff' }} width={120} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#121212', border: '1px solid #333' }}
                        itemStyle={{ color: '#fff' }}
                        formatter={(value) => `$${value.toLocaleString()}`}
                      />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                        {distributionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Whale Watch */}
            <div className="glass-panel p-8 rounded-2xl">
              <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                <Anchor className="text-primary-500" />
                Whale Watch (Trades &gt; $10,000)
              </h3>
              {whaleTrades.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No whale trades detected in the last 50 transactions.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="text-gray-500 text-sm text-left border-b border-white/10">
                        <th className="pb-4 pl-4">Time</th>
                        <th className="pb-4">Type</th>
                        <th className="pb-4 text-right">Price</th>
                        <th className="pb-4 text-right">Amount</th>
                        <th className="pb-4 text-right pr-4">Value (USDT)</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      {whaleTrades.map((trade, i) => (
                        <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                          <td className="py-3 pl-4 text-gray-400">
                            {new Date(trade.time).toLocaleTimeString()}
                          </td>
                          <td className={`py-3 font-bold ${!trade.isBuyerMaker ? 'text-green-400' : 'text-red-400'}`}>
                            {!trade.isBuyerMaker ? 'BUY' : 'SELL'}
                          </td>
                          <td className="py-3 text-right font-medium text-white">
                            ${parseFloat(trade.price).toLocaleString()}
                          </td>
                          <td className="py-3 text-right text-gray-300">
                            {parseFloat(trade.qty).toFixed(4)}
                          </td>
                          <td className="py-3 text-right pr-4 font-bold text-white">
                            ${parseFloat(trade.quoteQty).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'chart' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-panel p-6 rounded-2xl h-[500px] flex flex-col"
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Clock className="text-primary-500" />
                Price History
              </h3>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setShowFullHistory(!showFullHistory)}
                  className={`px-3 py-1 rounded-md text-sm font-medium transition-all border ${showFullHistory
                    ? 'bg-primary-600 text-white border-primary-500'
                    : 'text-gray-400 hover:text-white border-white/10 hover:bg-white/5'
                    }`}
                >
                  {showFullHistory ? 'Showing Full History (2017)' : 'Load Full History'}
                </button>
                <div className="flex bg-dark-800 rounded-lg p-1 border border-white/10">
                  {['1h', '4h', '1d', '1w'].map(tf => (
                    <button
                      key={tf}
                      onClick={() => setTimeframe(tf)}
                      className={`px-3 py-1 rounded-md text-sm font-medium transition-all ${interval === tf
                        ? 'bg-primary-600 text-white shadow-lg'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`}
                    >
                      {tf.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={candleData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                  <XAxis
                    dataKey="time"
                    stroke="#666"
                    tick={{ fill: '#9ca3af' }}
                    tickFormatter={formatXAxis}
                    minTickGap={50}
                  />
                  <YAxis
                    stroke="#666"
                    tick={{ fill: '#9ca3af' }}
                    domain={[minPrice * 0.999, maxPrice * 1.001]}
                    tickFormatter={(val) => `$${val.toLocaleString()}`}
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#121212', border: '1px solid #333' }}
                    itemStyle={{ color: '#fff' }}
                    labelFormatter={(label) => label.toLocaleString()}
                  />
                  <Bar dataKey="bottom" stackId="a" fill="transparent" />
                  <Bar dataKey="height" stackId="a">
                    {candleData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
        )}

        {activeTab === 'depth' && depth && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-8"
          >
            {/* Bids */}
            <div className="glass-panel p-6 rounded-2xl">
              <h3 className="text-green-400 font-bold mb-4">Bids (Buy Orders)</h3>
              <div className="space-y-1">
                <div className="grid grid-cols-3 text-xs text-gray-500 mb-2">
                  <span>Price</span>
                  <span className="text-right">Amount</span>
                  <span className="text-right">Total</span>
                </div>
                {depth.bids.slice(0, 15).map((bid, i) => (
                  <div key={i} className="grid grid-cols-3 text-sm relative">
                    <div className="absolute inset-0 bg-green-500/10" style={{ width: `${Math.min(100, parseFloat(bid[1]) * 10)}%` }}></div>
                    <span className="text-green-400 relative z-10">{parseFloat(bid[0]).toFixed(2)}</span>
                    <span className="text-gray-300 text-right relative z-10">{parseFloat(bid[1]).toFixed(4)}</span>
                    <span className="text-gray-400 text-right relative z-10">{(parseFloat(bid[0]) * parseFloat(bid[1])).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Asks */}
            <div className="glass-panel p-6 rounded-2xl">
              <h3 className="text-red-400 font-bold mb-4">Asks (Sell Orders)</h3>
              <div className="space-y-1">
                <div className="grid grid-cols-3 text-xs text-gray-500 mb-2">
                  <span>Price</span>
                  <span className="text-right">Amount</span>
                  <span className="text-right">Total</span>
                </div>
                {depth.asks.slice(0, 15).map((ask, i) => (
                  <div key={i} className="grid grid-cols-3 text-sm relative">
                    <div className="absolute inset-0 bg-red-500/10" style={{ width: `${Math.min(100, parseFloat(ask[1]) * 10)}%` }}></div>
                    <span className="text-red-400 relative z-10">{parseFloat(ask[0]).toFixed(2)}</span>
                    <span className="text-gray-300 text-right relative z-10">{parseFloat(ask[1]).toFixed(4)}</span>
                    <span className="text-gray-400 text-right relative z-10">{(parseFloat(ask[0]) * parseFloat(ask[1])).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'trades' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-panel p-6 rounded-2xl"
          >
            <h3 className="text-white font-bold mb-4">Recent Trades</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-gray-500 text-sm text-left">
                    <th className="pb-4">Time</th>
                    <th className="pb-4 text-right">Price</th>
                    <th className="pb-4 text-right">Amount</th>
                    <th className="pb-4 text-right">Total (USDT)</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {trades.map((trade, i) => (
                    <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                      <td className="py-2 text-gray-400">
                        {new Date(trade.time).toLocaleTimeString()}
                      </td>
                      <td className={`py-2 text-right font-medium ${trade.isBuyerMaker ? 'text-red-400' : 'text-green-400'}`}>
                        {parseFloat(trade.price).toFixed(2)}
                      </td>
                      <td className="py-2 text-right text-gray-300">
                        {parseFloat(trade.qty).toFixed(5)}
                      </td>
                      <td className="py-2 text-right text-gray-400">
                        {parseFloat(trade.quoteQty).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default CryptoDetail;