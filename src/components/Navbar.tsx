import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthModal from './AuthModal';

export default function Navbar() {
  const { userData, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showAuth, setShowAuth] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleProtectedNav = (path: string) => {
    setMobileOpen(false);
    setShowAccountMenu(false);
    if (!userData) {
      setShowAuth(true);
      return;
    }
    navigate(path);
  };

  const handleLogout = async () => {
    setShowAccountMenu(false);
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const navLinkClass = (path: string) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
      location.pathname === path
        ? 'text-slate-900 border-emerald-600'
        : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            InterviewIQ.AI
          </Link>

          {/* Zone 2: Concise single-line navigation links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            <Link to="/" className={navLinkClass('/')}>
              Home
            </Link>
            <button
              type="button"
              onClick={() => handleProtectedNav('/interview')}
              className={navLinkClass('/interview')}
            >
              Practice
            </button>
            <button
              type="button"
              onClick={() => handleProtectedNav('/history')}
              className={navLinkClass('/history')}
            >
              History
            </button>
            <button
              type="button"
              onClick={() => handleProtectedNav('/pricing')}
              className={navLinkClass('/pricing')}
            >
              Plans
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-3 shrink-0">
            {userData ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAccountMenu((prev) => !prev)}
                  className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <span className="truncate max-w-[120px]">{userData.name}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                    {userData.credits} cr
                  </span>
                </button>

                {showAccountMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-2 z-50">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-sm font-semibold text-slate-900 truncate">{userData.name}</p>
                      <p className="text-xs text-slate-500 truncate">{userData.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleProtectedNav('/interview')}
                      className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      New Interview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleProtectedNav('/history')}
                      className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Interview History
                    </button>
                    <button
                      type="button"
                      onClick={() => handleProtectedNav('/pricing')}
                      className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Credits & Plans
                    </button>
                    <div className="border-t border-slate-100 mt-1 pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuth(true)}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-6 py-4 space-y-3">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="block text-sm font-medium text-slate-700 py-1.5"
            >
              Home
            </Link>
            <button
              type="button"
              onClick={() => handleProtectedNav('/interview')}
              className="block w-full text-left text-sm font-medium text-slate-700 py-1.5"
            >
              Practice Interview
            </button>
            <button
              type="button"
              onClick={() => handleProtectedNav('/history')}
              className="block w-full text-left text-sm font-medium text-slate-700 py-1.5"
            >
              Interview History
            </button>
            <button
              type="button"
              onClick={() => handleProtectedNav('/pricing')}
              className="block w-full text-left text-sm font-medium text-slate-700 py-1.5"
            >
              Plans & Credits
            </button>
          </div>
        )}
      </header>

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
    </>
  );
}
