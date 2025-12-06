import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { ArrowLeft, Calendar, TrendingUp, TrendingDown } from 'lucide-react';
import { motion } from 'framer-motion';

// Register all Community features
ModuleRegistry.registerModules([AllCommunityModule]);

const CryptoHistory = () => {
  const { symbol } = useParams();
  const [historyData, setHistoryData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchHistoryData = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`http://localhost:5500/api/crypto-history/${symbol}`);
        setHistoryData(response.data);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching history data:', err);
        setError('Failed to load historical data. Please try again later.');
        setLoading(false);
      }
    };

    fetchHistoryData();
  }, [symbol]);

  // AG Grid Column Definitions
  const [colDefs] = useState([
    {
      field: "timestamp",
      headerName: "Time",
      flex: 1,
      cellRenderer: params => (
        <div className="flex items-center gap-2 text-gray-300">
          <Calendar size={14} />
          {new Date(params.value).toLocaleString()}
        </div>
      )
    },
    {
      field: "lastPrice",
      headerName: "Price",
      flex: 1,
      valueFormatter: params => `$${parseFloat(params.value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 8 })}`,
      cellClass: "text-white font-medium"
    },
    {
      field: "priceChangePercent",
      headerName: "Change",
      flex: 1,
      cellRenderer: params => {
        const val = parseFloat(params.value);
        return (
          <div className={`flex items-center gap-1 h-full ${val >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {val >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {val.toFixed(2)}%
          </div>
        );
      }
    },
    {
      field: "volume",
      headerName: "Volume",
      flex: 1,
      valueFormatter: params => parseFloat(params.value).toLocaleString(),
      cellClass: "text-gray-400"
    }
  ]);

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex justify-between items-center">
        <Link to={`/crypto/${symbol}`} className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
          <ArrowLeft size={20} />
          Back to {symbol}
        </Link>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 rounded-3xl"
      >
        <h1 className="text-3xl font-bold text-white mb-6 flex items-center gap-3">
          <span className="text-primary-500">Historical Data</span>
          <span className="text-gray-500">/</span>
          {symbol}
        </h1>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
          </div>
        ) : error ? (
          <div className="text-center py-10 text-red-400 bg-red-500/10 rounded-xl border border-red-500/20">
            <p>{error}</p>
          </div>
        ) : historyData.length === 0 ? (
          <div className="text-center py-10 text-gray-400">
            <p>No historical data available for {symbol}.</p>
          </div>
        ) : (
          <div className="ag-theme-alpine-dark h-[600px] w-full">
            <AgGridReact
              rowData={historyData}
              columnDefs={colDefs}
              animateRows={true}
              pagination={true}
              paginationPageSize={15}
              rowHeight={50}
            />
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default CryptoHistory;