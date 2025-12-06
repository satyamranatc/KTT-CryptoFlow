import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { Search, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

// Register all Community features
ModuleRegistry.registerModules([AllCommunityModule]);

const Home = () => {
  const [cryptoList, setCryptoList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Popular crypto symbols
  const popularSymbols = [
    'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'ADAUSDT', 'DOGEUSDT', 'XRPUSDT', 'SOLUSDT',
    'DOTUSDT', 'MATICUSDT', 'LTCUSDT', 'LINKUSDT', 'UNIUSDT', 'BCHUSDT', 'XLMUSDT',
    'ETCUSDT', 'FILUSDT', 'AAVEUSDT', 'ALGOUSDT', 'ATOMUSDT', 'VETUSDT'
  ];

  useEffect(() => {
    const fetchCryptoData = async () => {
      try {
        setLoading(true);
        const symbolsParam = popularSymbols.join(',');
        const response = await axios.get(`http://localhost:5500/api/crypto/batch?symbols=${symbolsParam}`);
        setCryptoList(response.data);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching cryptocurrency data:', err);
        setError('Failed to load cryptocurrency data. Please try again later.');
        setLoading(false);
      }
    };

    fetchCryptoData();
    const intervalId = setInterval(fetchCryptoData, 60000);
    return () => clearInterval(intervalId);
  }, []);

  const filteredCryptos = cryptoList.filter(crypto =>
    crypto.symbol.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // AG Grid Column Definitions
  const [colDefs] = useState([
    {
      field: "symbol",
      headerName: "Asset",
      flex: 1,
      cellRenderer: params => (
        <div className="flex items-center gap-2 h-full">
          <div className="w-8 h-8 rounded-full bg-primary-500/20 flex items-center justify-center text-primary-500 text-xs font-bold">
            {params.value.substring(0, 3)}
          </div>
          <span className="font-bold text-gray-200">{params.value}</span>
        </div>
      )
    },
    {
      field: "lastPrice",
      headerName: "Price",
      flex: 1,
      cellClass: "text-white font-medium",
      valueFormatter: params => `$${parseFloat(params.value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 8 })}`
    },
    {
      field: "priceChangePercent",
      headerName: "24h Change",
      flex: 1,
      cellRenderer: params => {
        const val = parseFloat(params.value);
        return (
          <div className={`flex items-center gap-1 h-full ${val >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {val >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
            <span className="font-medium">{val.toFixed(2)}%</span>
          </div>
        );
      }
    },
    {
      field: "volume",
      headerName: "Volume",
      flex: 1,
      cellClass: "text-gray-300",
      valueFormatter: params => `$${parseFloat(params.value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
    },
    {
      headerName: "Actions",
      flex: 1,
      cellRenderer: params => (
        <div className="flex items-center gap-2 h-full">
          <Link
            to={`/crypto/${params.data.symbol}`}
            className="px-3 py-1 bg-primary-600 hover:bg-primary-500 text-white rounded-md text-xs transition-colors"
          >
            Details
          </Link>
          <Link
            to={`/history/${params.data.symbol}`}
            className="px-3 py-1 bg-gray-700 hover:bg-gray-600 text-white rounded-md text-xs transition-colors"
          >
            History
          </Link>
        </div>
      )
    }
  ]);

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-900/50 to-dark-800 border border-white/10 p-8 md:p-12">
        <div className="absolute top-0 right-0 -mt-20 -mr-20 w-96 h-96 bg-primary-500/20 rounded-full blur-3xl"></div>
        <div className="relative z-10 max-w-2xl">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-bold bg-gradient-to-r from-white via-blue-100 to-gray-400 bg-clip-text text-transparent mb-6"
          >
            The Future of Crypto Trading
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-xl text-gray-400 mb-8"
          >
            Real-time data, advanced analytics, and professional-grade tools for the modern investor.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Link to="/dashboard" className="inline-flex items-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-500 text-white rounded-xl font-medium transition-all hover:scale-105 shadow-lg shadow-primary-600/25">
              Launch Dashboard <ArrowRight size={20} />
            </Link>
          </motion.div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4">
        <h2 className="text-2xl font-bold text-white">Market Overview</h2>
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search assets..."
            className="w-full pl-10 pr-4 py-2 bg-dark-800 border border-gray-700 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all text-gray-200"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Data Table */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
        </div>
      ) : error ? (
        <div className="text-center py-10 text-red-500 bg-red-500/10 rounded-xl border border-red-500/20">
          <p>{error}</p>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass-panel rounded-2xl overflow-hidden border border-white/5"
        >
          <div className="ag-theme-alpine-dark h-[500px] w-full">
            <AgGridReact
              rowData={filteredCryptos}
              columnDefs={colDefs}
              animateRows={true}
              rowSelection='single'
              pagination={true}
              paginationPageSize={10}
              rowHeight={60}
            />
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Home;