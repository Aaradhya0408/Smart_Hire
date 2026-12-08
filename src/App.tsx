import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Home from './pages/Home';
import Auth from './pages/Auth';
import InterviewPage from './pages/InterviewPage';
import InterviewHistory from './pages/InterviewHistory';
import Pricing from './pages/Pricing';
import InterviewReport from './pages/InterviewReport';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/interview" element={<InterviewPage />} />
          <Route path="/history" element={<InterviewHistory />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/report/:id" element={<InterviewReport />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
