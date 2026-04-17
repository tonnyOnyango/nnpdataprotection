import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Mail, MailX, UserX, Loader2 } from 'lucide-react';

interface Stats {
  sent: number;
  skipped: number;
  optedOut: number;
}

interface TemplateBreakdown {
  type: string;
  sent: number;
  skipped: number;
}

const TEMPLATE_LABELS: Record<string, string> = {
  complaint_submitted: 'Complaint Submitted',
  dsar_submitted: 'DSAR Submitted',
  status_updated: 'Status Updates',
  followup_response: 'DPO Follow-ups',
  new_urgent: 'Urgent Alerts',
};

export const NotificationStatsWidget = () => {
  const [stats, setStats] = useState<Stats>({ sent: 0, skipped: 0, optedOut: 0 });
  const [breakdown, setBreakdown] = useState<TemplateBreakdown[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const since = new Date();
        since.setDate(since.getDate() - 30);
        const sinceIso = since.toISOString();

        const [sentRes, skippedRes, sentRowsRes, skippedRowsRes, prefsRes] = await Promise.all([
          supabase
            .from('activity_log')
            .select('id', { count: 'exact', head: true })
            .eq('entity_type', 'notification')
            .eq('action', 'notification_sent')
            .gte('created_at', sinceIso),
          supabase
            .from('activity_log')
            .select('id', { count: 'exact', head: true })
            .eq('entity_type', 'notification')
            .eq('action', 'notification_skipped')
            .gte('created_at', sinceIso),
          supabase
            .from('activity_log')
            .select('new_value')
            .eq('entity_type', 'notification')
            .eq('action', 'notification_sent')
            .gte('created_at', sinceIso),
          supabase
            .from('activity_log')
            .select('new_value')
            .eq('entity_type', 'notification')
            .eq('action', 'notification_skipped')
            .gte('created_at', sinceIso),
          supabase
            .from('notification_preferences')
            .select('status_updates,followup_responses,resolution_feedback'),
        ]);

        const optedOut = (prefsRes.data || []).filter(
          (p) => !p.status_updates || !p.followup_responses || !p.resolution_feedback
        ).length;

        const map = new Map<string, { sent: number; skipped: number }>();
        (sentRowsRes.data || []).forEach((r) => {
          const t = r.new_value || 'unknown';
          const cur = map.get(t) || { sent: 0, skipped: 0 };
          cur.sent += 1;
          map.set(t, cur);
        });
        (skippedRowsRes.data || []).forEach((r) => {
          const t = r.new_value || 'unknown';
          const cur = map.get(t) || { sent: 0, skipped: 0 };
          cur.skipped += 1;
          map.set(t, cur);
        });

        const breakdownArr = Array.from(map.entries())
          .map(([type, v]) => ({ type, ...v }))
          .sort((a, b) => b.sent + b.skipped - (a.sent + a.skipped));

        setBreakdown(breakdownArr);
        setStats({
          sent: sentRes.count || 0,
          skipped: skippedRes.count || 0,
          optedOut,
        });
      } catch (e) {
        console.error('Failed to load notification stats', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const items = [
    { label: 'Emails Sent', value: stats.sent, icon: Mail, tone: 'text-success' },
    { label: 'Skipped (Opted Out)', value: stats.skipped, icon: MailX, tone: 'text-warning' },
    { label: 'Users Opted Out', value: stats.optedOut, icon: UserX, tone: 'text-destructive' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Notification Delivery (Last 30 days)</CardTitle>
        <CardDescription>Email send activity and opt-out tracking</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              {items.map(({ label, value, icon: Icon, tone }) => (
                <div key={label} className="rounded-lg border bg-muted/30 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <Icon className={`h-4 w-4 ${tone}`} />
                  </div>
                  <p className="mt-2 font-serif text-2xl font-bold">{value}</p>
                </div>
              ))}
            </div>

            {breakdown.length > 0 && (
              <div className="rounded-lg border">
                <div className="border-b px-4 py-2">
                  <p className="text-xs font-medium text-muted-foreground">By Notification Type</p>
                </div>
                <div className="divide-y">
                  {breakdown.map((b) => {
                    const total = b.sent + b.skipped;
                    const sentPct = total > 0 ? (b.sent / total) * 100 : 0;
                    return (
                      <div key={b.type} className="px-4 py-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-medium">
                            {TEMPLATE_LABELS[b.type] || b.type}
                          </p>
                          <div className="flex shrink-0 items-center gap-3 text-xs">
                            <span className="text-success">{b.sent} sent</span>
                            <span className="text-warning">{b.skipped} skipped</span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full bg-success" style={{ width: `${sentPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
