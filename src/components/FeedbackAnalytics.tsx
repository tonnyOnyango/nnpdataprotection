import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { ThumbsUp, Minus, ThumbsDown, MessageSquare, Star, TrendingUp } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

interface FeedbackSummary {
  total: number;
  satisfied: number;
  neutral: number;
  unsatisfied: number;
  withComments: number;
}

export const FeedbackAnalytics = () => {
  const [summary, setSummary] = useState<FeedbackSummary>({
    total: 0, satisfied: 0, neutral: 0, unsatisfied: 0, withComments: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchFeedback = async () => {
      try {
        const { data, error } = await supabase
          .from('resolution_feedback')
          .select('rating, comment');

        if (error) throw error;

        const result: FeedbackSummary = {
          total: data?.length || 0,
          satisfied: data?.filter(f => f.rating === 'satisfied').length || 0,
          neutral: data?.filter(f => f.rating === 'neutral').length || 0,
          unsatisfied: data?.filter(f => f.rating === 'unsatisfied').length || 0,
          withComments: data?.filter(f => f.comment).length || 0,
        };
        setSummary(result);
      } catch (err) {
        console.error('Error fetching feedback analytics:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchFeedback();
  }, []);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Star className="h-5 w-5 text-primary" />
            Feedback Analytics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
            Loading...
          </div>
        </CardContent>
      </Card>
    );
  }

  const pct = (val: number) => (summary.total > 0 ? Math.round((val / summary.total) * 100) : 0);
  const satisfactionScore = summary.total > 0
    ? Math.round(((summary.satisfied * 100 + summary.neutral * 50) / summary.total))
    : 0;

  const ratings = [
    { label: 'Satisfied', value: summary.satisfied, icon: ThumbsUp, color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-500' },
    { label: 'Neutral', value: summary.neutral, icon: Minus, color: 'text-yellow-600 dark:text-yellow-400', bgColor: 'bg-yellow-500' },
    { label: 'Unsatisfied', value: summary.unsatisfied, icon: ThumbsDown, color: 'text-red-600 dark:text-red-400', bgColor: 'bg-red-500' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Star className="h-5 w-5 text-primary" />
          Feedback Analytics
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {summary.total === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No feedback received yet.
          </p>
        ) : (
          <>
            {/* Overall satisfaction score */}
            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <TrendingUp className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Satisfaction Score</p>
                <p className="font-serif text-2xl font-bold">{satisfactionScore}%</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Total Responses</p>
                <p className="font-serif text-2xl font-bold">{summary.total}</p>
              </div>
            </div>

            {/* Rating breakdown */}
            <div className="space-y-3">
              {ratings.map(({ label, value, icon: Icon, color, bgColor }) => (
                <div key={label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 ${color}`} />
                      <span>{label}</span>
                    </div>
                    <span className="font-medium">{value} ({pct(value)}%)</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all ${bgColor}`}
                      style={{ width: `${pct(value)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Comments stat */}
            <div className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-muted-foreground">
              <MessageSquare className="h-4 w-4" />
              <span>{summary.withComments} of {summary.total} responses include comments</span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
