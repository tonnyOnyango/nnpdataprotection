import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { toast } from 'sonner';
import { ThumbsUp, Minus, ThumbsDown, Star, CheckCircle2 } from 'lucide-react';
import { getResolutionFeedback, submitResolutionFeedback } from '@/lib/trackingService';

interface ResolutionFeedbackProps {
  complaintId: string;
  complainantEmail: string;
}

export const ResolutionFeedback = ({ complaintId, complainantEmail }: ResolutionFeedbackProps) => {
  const [rating, setRating] = useState<string>('');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [existingFeedback, setExistingFeedback] = useState<{
    rating: string;
    comment: string | null;
    created_at: string;
  } | null>(null);

  useEffect(() => {
    const fetchFeedback = async () => {
      try {
        const feedback = await getResolutionFeedback(complaintId, complainantEmail);
        setExistingFeedback(feedback);
      } catch {
        // No feedback yet, that's fine
      } finally {
        setIsLoading(false);
      }
    };
    fetchFeedback();
  }, [complaintId, complainantEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) {
      toast.error('Please select a rating');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitResolutionFeedback(complaintId, complainantEmail, rating, comment.trim() || undefined);
      toast.success('Thank you for your feedback!');
      setExistingFeedback({ rating, comment: comment.trim() || null, created_at: new Date().toISOString() });
    } catch (error: any) {
      toast.error(error?.message || 'Failed to submit feedback');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return null;
  }

  const ratingConfig = {
    satisfied: { icon: ThumbsUp, label: 'Satisfied', color: 'text-green-600 dark:text-green-400' },
    neutral: { icon: Minus, label: 'Neutral', color: 'text-yellow-600 dark:text-yellow-400' },
    unsatisfied: { icon: ThumbsDown, label: 'Unsatisfied', color: 'text-red-600 dark:text-red-400' },
  };

  if (existingFeedback) {
    const config = ratingConfig[existingFeedback.rating as keyof typeof ratingConfig];
    const Icon = config?.icon || Star;

    return (
      <Card className="border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
            Feedback Submitted
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <Icon className={`h-5 w-5 ${config?.color}`} />
            <span className="font-medium">{config?.label}</span>
          </div>
          {existingFeedback.comment && (
            <p className="text-sm text-muted-foreground">{existingFeedback.comment}</p>
          )}
          <p className="text-xs text-muted-foreground">Thank you for helping us improve our services.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Star className="h-5 w-5 text-primary" />
          Rate the Resolution
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-3">
            <Label>How satisfied are you with the resolution?</Label>
            <RadioGroup value={rating} onValueChange={setRating} className="flex gap-4">
              {(Object.entries(ratingConfig) as [string, typeof ratingConfig.satisfied][]).map(([value, config]) => {
                const Icon = config.icon;
                return (
                  <label
                    key={value}
                    className={`flex flex-1 cursor-pointer flex-col items-center gap-2 rounded-lg border p-4 transition-colors hover:bg-muted/50 ${
                      rating === value ? 'border-primary bg-primary/5' : 'border-border'
                    }`}
                  >
                    <RadioGroupItem value={value} className="sr-only" />
                    <Icon className={`h-6 w-6 ${rating === value ? config.color : 'text-muted-foreground'}`} />
                    <span className="text-xs font-medium">{config.label}</span>
                  </label>
                );
              })}
            </RadioGroup>
          </div>

          <div className="space-y-2">
            <Label htmlFor="feedback-comment">Additional comments (optional)</Label>
            <Textarea
              id="feedback-comment"
              placeholder="Tell us more about your experience..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
            />
          </div>

          <Button type="submit" disabled={isSubmitting || !rating} className="w-full">
            {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};
