'use client';
import { useState, useEffect, useCallback } from 'react';
import {
  Star,
  Loader2,
  RefreshCw,
  PieChart as PieIcon,
  BarChart3,
  Users,
  UserCheck,
  ShoppingCart,
  Clock,
} from 'lucide-react';
import { apiClient } from '@/lib/api';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuth } from '@/context/AuthContext';

// Reusable Metric Card – theme aware
const MetricCard = ({
  label,
  value,
  icon: Icon,
  gradient,
}: {
  label: string;
  value: number | undefined;
  icon: any;
  gradient: string;
}) => (
  <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm dark:shadow-lg">
    <div className={`absolute inset-0 opacity-10 dark:opacity-20 ${gradient}`} />
    <div className="relative flex items-start justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {label}
        </p>
        <h3 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
          {value?.toLocaleString() ?? '—'}
        </h3>
      </div>
      <div className={`p-3 rounded-xl ${gradient} bg-opacity-10 dark:bg-opacity-20`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
    </div>
  </div>
);

export default function Dashboard() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const { isAuthenticated, loading: authLoading } = useAuth();

  const fetchData = useCallback(async () => {
    if (!isAuthenticated) return;

    setLoading(true);
    try {
      const data = await apiClient.getDashboard();
      setStats(data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      fetchData();
    }
  }, [authLoading, isAuthenticated, fetchData]);

  if (authLoading || (loading && isAuthenticated)) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1024]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          <p className="text-slate-500 dark:text-slate-400 text-sm">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  const pieData = [
    {
      name: 'Completed',
      value: (stats?.totalOrders || 0) - (stats?.pendingRequests || 0),
      color: '#6366f1', // indigo-500
    },
    {
      name: 'Pending',
      value: stats?.pendingRequests || 0,
      color: '#f97316', // orange-500
    },
  ];

  const barData = (stats?.topProviders || []).map((p: any) => ({
    name: p[0],
    orders: p[2],
  }));

  return (
    <div className="p-6 lg:p-8 space-y-8 bg-transparent min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">System Dashboard</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Overview of providers, customers and orders
          </p>
        </div>
        <button
          onClick={fetchData}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl text-sm font-medium transition"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <MetricCard
          label="Total Providers"
          value={stats?.totalProviders}
          icon={UserCheck}
          gradient="bg-gradient-to-br from-indigo-600 to-purple-600"
        />
        <MetricCard
          label="Active Customers"
          value={stats?.totalCustomers}
          icon={Users}
          gradient="bg-gradient-to-br from-blue-600 to-cyan-600"
        />
        <MetricCard
          label="Total Orders"
          value={stats?.totalOrders}
          icon={ShoppingCart}
          gradient="bg-gradient-to-br from-emerald-600 to-teal-600"
        />
        <MetricCard
          label="Pending Requests"
          value={stats?.pendingRequests}
          icon={Clock}
          gradient="bg-gradient-to-br from-orange-500 to-amber-600"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Top Providers Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm dark:shadow-lg">
          <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Users size={18} className="text-indigo-500 dark:text-indigo-400" />
            <h2 className="font-semibold text-slate-900 dark:text-white">Top Providers</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="px-6 py-4 text-left font-medium">Provider</th>
                  <th className="px-6 py-4 text-left font-medium">Service / Profession</th>
                  <th className="px-6 py-4 text-right font-medium">Orders</th>
                  <th className="px-6 py-4 text-right font-medium">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats?.topProviders?.map((p: any, i: number) => (
                  <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">{p[0]}</td>
                    <td className="px-6 py-4 text-slate-500 dark:text-slate-400">{p[1]}</td>
                    <td className="px-6 py-4 text-right font-semibold text-indigo-600 dark:text-indigo-400">
                      {p[2]}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="inline-flex items-center gap-1 text-amber-500 dark:text-amber-400">
                        <Star size={14} fill="currentColor" />
                        {p[3]?.toFixed(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Charts */}
        <div className="space-y-6">
          {/* Order Status Pie */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-lg">
            <div className="flex items-center gap-2 mb-5">
              <PieIcon size={18} className="text-indigo-500 dark:text-indigo-400" />
              <h2 className="font-semibold text-slate-900 dark:text-white">Order Status</h2>
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={pieData}
                  innerRadius={50}
                  outerRadius={70}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    color: '#0f172a',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Performance Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-lg">
            <div className="flex items-center gap-2 mb-5">
              <BarChart3 size={18} className="text-indigo-500 dark:text-indigo-400" />
              <h2 className="font-semibold text-slate-900 dark:text-white">Performance</h2>
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={barData}>
                <XAxis
                  dataKey="name"
                  fontSize={11}
                  tick={{ fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    color: '#0f172a',
                  }}
                />
                <Bar
                  dataKey="orders"
                  fill="#6366f1"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}