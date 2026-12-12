'use client';
import { useState, useEffect } from 'react';
import { 
  RefreshCw, Download, Search, MessageSquare, 
  User, Phone, Calendar 
} from 'lucide-react';
import { apiClient } from '@/lib/api';
import { Can } from '@/components/Can';
import { PERMISSIONS } from '@/lib/permissions';
import { exportToCSV } from '@/lib/exportUtils';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';

interface Feedback {
  id: number;
  phone: string;
  fullName: string;
  comment: string;
  createdAt: string;
}

export default function FeedbacksPage() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const router = useRouter();

  useEffect(() => {
    const token = apiClient.getToken();
    if (!token) {
      router.push('/login');
      return;
    }
    fetchFeedbacks();
  }, [router]);

  const fetchFeedbacks = async () => {
    setLoading(true);
    try {
      const data = await apiClient.getFeedback();
      const list: Feedback[] = Array.isArray(data) ? data : [];
      setFeedbacks(list);
    } catch (error: any) {
      if (error.message?.includes('401')) {
        apiClient.clearToken();
        router.push('/login');
      } else {
        toast.error('Failed to load feedbacks');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    exportToCSV(
      feedbacks.map(f => ({
        'ID': f.id,
        'Full Name': f.fullName,
        'Phone': f.phone,
        'Comment': f.comment,
        'Date': new Date(f.createdAt).toLocaleString(),
      })),
      'customer_feedbacks'
    );
    toast.success('Feedbacks exported successfully');
  };

  const filtered = feedbacks.filter(f =>
    f.fullName.toLowerCase().includes(search.toLowerCase()) ||
    f.phone.includes(search) ||
    f.comment.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Customer Feedbacks</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">{feedbacks.length} feedbacks received</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={fetchFeedbacks}
              className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl text-sm font-medium transition"
            >
              <RefreshCw size={15} /> Refresh
            </button>
            <Can permission={PERMISSIONS.REPORT_EXPORT}>
              <button
                onClick={handleExport}
                className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl text-sm font-medium transition"
              >
                <Download size={15} /> Export CSV
              </button>
            </Can>
          </div>
        </div>

        {/* Search */}
        <div className="mt-6 relative max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            placeholder="Search by name, phone or comment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </div>
      </div>

      <div className="p-6 lg:p-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-32">
            <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
            <p className="text-slate-500 dark:text-slate-400 mt-4">Loading feedbacks...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-32">
            <MessageSquare size={48} className="mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-slate-500 dark:text-slate-400 mt-4">No feedbacks found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filtered.map((fb) => (
              <div
                key={fb.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-lg hover:shadow-md dark:hover:shadow-xl transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center">
                      <User size={20} />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{fb.fullName}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Phone size={14} /> {fb.phone}
                      </p>
                    </div>
                  </div>

                  <div className="text-right text-xs text-slate-400 dark:text-slate-500">
                    <Calendar size={14} className="inline mr-1" />
                    {new Date(fb.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>

                <div className="mt-5 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700 rounded-2xl p-5 text-slate-700 dark:text-slate-300 leading-relaxed">
                  "{fb.comment}"
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}