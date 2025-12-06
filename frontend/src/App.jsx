import React from 'react';
import { BrowserRouter, Routes, Route } from "react-router-dom";

import NavBar from "./Components/NavBar.jsx";
import Home from "./Pages/Home.jsx";
import CryptoDetail from "./Pages/CryptoDetail.jsx";
import CryptoHistory from "./Pages/CryptoHistory.jsx";
import Dashboard from "./Pages/Dashboard.jsx";

export default function App() {
  return (
    <div className="min-h-screen bg-dark-900 text-gray-100 font-sans selection:bg-primary-500 selection:text-white">
      <BrowserRouter>
        <NavBar />
        <div className="container mx-auto px-4 py-8">
          <Routes>
            <Route exact path="/" element={<Home />} />
            <Route path="/crypto/:symbol" element={<CryptoDetail />} />
            <Route path="/history/:symbol" element={<CryptoHistory />} />
            <Route path="/dashboard" element={<Dashboard />} />
          </Routes>
        </div>
      </BrowserRouter>
    </div>
  );
}