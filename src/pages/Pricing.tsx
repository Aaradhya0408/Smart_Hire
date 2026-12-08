import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Coins } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../lib/api';
import type { CreditPlan, CreditTransaction, UserProfile } from '../types';

export default function Pricing() {
  const { userData, setUserData, loadingAuth } = useAuth();
  const navigate = useNavigate();

  const [plans, setPlans] = useState<CreditPlan[]>([]);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (loadingAuth) return;
    if (!userData) {
      setLoading(false);
      return;
    }

    let active = true;
    api
      .get<{ plans: CreditPlan[]; transactions: CreditTransaction[] }>('/api/payment/plans')
      .then((res) => {
        if (!active) return;
        setPlans(res.data.plans);
        setTransactions(res.data.transactions);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Failed to load plans.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userData, loadingAuth]);

  const handleClaimBonus = async () => {
    setError('');
    setNotice('');
    setProcessingId('bonus');
    try {
      const res = await api.post<{
        user: UserProfile;
        transaction: CreditTransaction;
        message: string;
      }>('/api/payment/claim-bonus');
      setUserData(res.data.user);
      setTransactions((prev) => [res.data.transaction, ...prev]);
      setNotice(res.data.message);
    } catch (err) {
      setError(extractApiError(err, 'Could not add bonus credits.'));
    } finally {
      setProcessingId(null);
    }
  };

  const handlePurchasePlan = async (planId: string) => {
    setError('');
    setNotice('');
    setProcessingId(planId);
    try {
      const res = await api.post<{
        user: UserProfile;
        transaction: CreditTransaction;
        message: string;
      }>('/api/payment/purchase', { planId });
      setUserData(res.data.user);
      setTransactions((prev) => [res.data.transaction, ...prev]);
      setNotice(res.data.message);
    } catch (err) {
      setError(extractApiError(err, 'Could not complete plan upgrade.'));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Back to home"
              className="mt-0.5 p-2.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Plans & Practice Credits
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Each full 5-question interview costs 50 credits. Refill free practice credits or select a pack below.
              </p>
            </div>
          </div>

          {userData && (
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex items-center gap-4 shrink-0">
              <div>
                <p className="text-xs text-slate-500">Available Balance</p>
                <p className="font-mono tabular-nums text-lg font-bold text-emerald-700">
                  {userData.credits} credits
                </p>
              </div>
              <button
                type="button"
                onClick={handleClaimBonus}
                disabled={processingId === 'bonus'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Coins className="w-3.5 h-3.5" />
                {processingId === 'bonus' ? 'Adding...' : 'Claim +50 Free'}
              </button>
            </div>
          )}
        </div>

        {notice && (
          <div className="mb-6 px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            {notice}
          </div>
        )}

        {error && (
          <div className="mb-6 px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        {!userData && !loadingAuth ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
            <p className="text-sm text-slate-600">Sign in to manage credits and upgrade practice packs.</p>
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold"
            >
              Sign In
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
              {plans.map((plan) => {
                const isFree = plan.id === 'free';
                const isActive = userData?.plan === plan.id;
                return (
                  <div
                    key={plan.id}
                    className={`bg-white rounded-xl p-6 flex flex-col justify-between border ${
                      plan.id === 'pro' ? 'border-emerald-600' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-lg font-bold text-slate-900">{plan.name}</h2>
                        {isActive && (
                          <span className="text-xs font-semibold text-emerald-700">Current</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{plan.audience}</p>

                      <div className="mt-5 pb-5 border-b border-slate-100">
                        <p className="font-mono tabular-nums text-3xl font-bold text-slate-900">
                          {plan.priceLabel}
                        </p>
                        <p className="text-xs font-medium text-emerald-700 mt-1">
                          {plan.sessionsLabel}
                        </p>
                      </div>

                      <ul className="mt-5 space-y-2.5">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2 text-xs text-slate-600">
                            <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-6 pt-4">
                      {isFree ? (
                        <button
                          type="button"
                          onClick={() => navigate('/interview')}
                          className="w-full py-2.5 px-4 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900 text-sm font-semibold transition-colors"
                        >
                          Start Practicing
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePurchasePlan(plan.id)}
                          disabled={processingId === plan.id}
                          className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                            plan.id === 'pro'
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-slate-900 hover:bg-slate-800 text-white'
                          } disabled:bg-slate-400`}
                        >
                          {processingId === plan.id
                            ? 'Adding Credits...'
                            : `Add ${plan.credits} Credits (${plan.priceLabel})`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Credit Ledger */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Credit Activity
                </h2>
              </div>
              {transactions.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">No credit transactions recorded yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-3 font-medium">Description</th>
                        <th className="px-6 py-3 font-medium">Date</th>
                        <th className="px-6 py-3 font-medium text-right">Credits</th>
                        <th className="px-6 py-3 font-medium text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.map((tx) => (
                        <tr key={tx._id} className="hover:bg-slate-50">
                          <td className="px-6 py-3 font-medium text-slate-900">{tx.planName}</td>
                          <td className="px-6 py-3 text-slate-500 font-mono tabular-nums text-xs">
                            {new Date(tx.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                            +{tx.creditsAdded}
                          </td>
                          <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-700">
                            {tx.amountLabel}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
