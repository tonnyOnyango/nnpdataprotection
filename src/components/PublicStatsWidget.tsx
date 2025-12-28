import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { FileText, Clock, Search, CheckCircle, XCircle } from 'lucide-react';

interface Stats {
  total: number;
  pending: number;
  reviewing: number;
  resolved: number;
  rejected: number;
}

export const PublicStatsWidget = () => {
  const [stats, setStats] = useState<Stats>({ total: 0, pending: 0, reviewing: 0, resolved: 0, rejected: 0 });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const { data, error } = await supabase
          .from('complaints')
          .select('status');

        if (error) throw error;

        const statsData = {
          total: data?.length || 0,
          pending: data?.filter(c => c.status === 'pending').length || 0,
          reviewing: data?.filter(c => c.status === 'reviewing').length || 0,
          resolved: data?.filter(c => c.status === 'resolved').length || 0,
          rejected: data?.filter(c => c.status === 'rejected').length || 0,
        };

        setStats(statsData);
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  const statItems = [
    { label: 'Total Complaints', value: stats.total, icon: FileText, color: 'text-primary' },
    { label: 'Pending', value: stats.pending, icon: Clock, color: 'text-warning' },
    { label: 'Under Review', value: stats.reviewing, icon: Search, color: 'text-blue-500' },
    { label: 'Resolved', value: stats.resolved, icon: CheckCircle, color: 'text-success' },
    { label: 'Rejected', value: stats.rejected, icon: XCircle, color: 'text-destructive' },
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="animate-pulse rounded-xl border border-border bg-card p-4">
            <div className="h-8 w-16 rounded bg-muted mb-2" />
            <div className="h-4 w-20 rounded bg-muted" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
      {statItems.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-border bg-card p-4 text-center transition-shadow hover:shadow-md"
        >
          <div className="flex items-center justify-center gap-2 mb-1">
            <item.icon className={`h-5 w-5 ${item.color}`} />
            <span className="text-2xl font-bold">{item.value}</span>
          </div>
          <p className="text-xs text-muted-foreground">{item.label}</p>
        </div>
      ))}
    </div>
  );
};
