import { useMemo } from 'react';
import { Complaint } from '@/types/complaint';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format, subDays, eachDayOfInterval, startOfDay } from 'date-fns';
import { TrendingUp } from 'lucide-react';

interface ComplaintTrendsChartProps {
  complaints: Complaint[];
}

export const ComplaintTrendsChart = ({ complaints }: ComplaintTrendsChartProps) => {
  const chartData = useMemo(() => {
    const endDate = new Date();
    const startDate = subDays(endDate, 30);
    
    const days = eachDayOfInterval({ start: startDate, end: endDate });
    
    return days.map(day => {
      const dayStart = startOfDay(day);
      const dayComplaints = complaints.filter(c => {
        const createdAt = startOfDay(new Date(c.createdAt));
        return createdAt.getTime() === dayStart.getTime();
      });

      return {
        date: format(day, 'MMM dd'),
        total: dayComplaints.length,
        pending: dayComplaints.filter(c => c.status === 'pending').length,
        reviewing: dayComplaints.filter(c => c.status === 'reviewing').length,
        resolved: dayComplaints.filter(c => c.status === 'resolved').length,
        rejected: dayComplaints.filter(c => c.status === 'rejected').length,
      };
    });
  }, [complaints]);

  const statusBreakdown = useMemo(() => {
    const last30Days = subDays(new Date(), 30);
    const recentComplaints = complaints.filter(c => new Date(c.createdAt) >= last30Days);
    
    return [
      { name: 'Pending', value: recentComplaints.filter(c => c.status === 'pending').length, color: 'hsl(var(--warning))' },
      { name: 'Reviewing', value: recentComplaints.filter(c => c.status === 'reviewing').length, color: 'hsl(210, 100%, 50%)' },
      { name: 'Resolved', value: recentComplaints.filter(c => c.status === 'resolved').length, color: 'hsl(var(--success))' },
      { name: 'Rejected', value: recentComplaints.filter(c => c.status === 'rejected').length, color: 'hsl(var(--destructive))' },
    ];
  }, [complaints]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          <CardTitle>Complaint Trends</CardTitle>
        </div>
        <CardDescription>
          Daily complaints received over the last 30 days
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--success))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--success))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="date" 
                tick={{ fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                className="text-muted-foreground"
              />
              <YAxis 
                tick={{ fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                className="text-muted-foreground"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                labelStyle={{ color: 'hsl(var(--foreground))' }}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="total"
                name="Total"
                stroke="hsl(var(--primary))"
                fillOpacity={1}
                fill="url(#colorTotal)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="resolved"
                name="Resolved"
                stroke="hsl(var(--success))"
                fillOpacity={1}
                fill="url(#colorResolved)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        
        {/* Status breakdown legend */}
        <div className="mt-4 flex flex-wrap justify-center gap-4">
          {statusBreakdown.map((status) => (
            <div key={status.name} className="flex items-center gap-2">
              <div 
                className="h-3 w-3 rounded-full" 
                style={{ backgroundColor: status.color }}
              />
              <span className="text-sm text-muted-foreground">
                {status.name}: <span className="font-medium text-foreground">{status.value}</span>
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
