import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { ThumbsUp, Minus, ThumbsDown, MessageSquare, Search, ListFilter, Download, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toast } from 'sonner';

interface FeedbackEntry {
  id: string;
  complaint_id: string;
  rating: string;
  comment: string | null;
  created_at: string;
  complainant_name?: string;
  category?: string;
}

const ratingConfig: Record<string, { label: string; icon: typeof ThumbsUp; className: string }> = {
  satisfied: { label: 'Satisfied', icon: ThumbsUp, className: 'bg-success/15 text-success border-success/30' },
  neutral: { label: 'Neutral', icon: Minus, className: 'bg-warning/15 text-warning border-warning/30' },
  unsatisfied: { label: 'Unsatisfied', icon: ThumbsDown, className: 'bg-destructive/15 text-destructive border-destructive/30' },
};

export const FeedbackListView = () => {
  const [entries, setEntries] = useState<FeedbackEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [ratingFilter, setRatingFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchFeedback = async () => {
      try {
        // Fetch feedback with complaint details
        const { data: feedbackData, error: feedbackError } = await supabase
          .from('resolution_feedback')
          .select('id, complaint_id, rating, comment, created_at')
          .order('created_at', { ascending: false });

        if (feedbackError) throw feedbackError;

        if (!feedbackData || feedbackData.length === 0) {
          setEntries([]);
          return;
        }

        // Fetch complaint details for all feedback entries
        const complaintIds = feedbackData.map(f => f.complaint_id);
        const { data: complaintsData } = await supabase
          .from('complaints')
          .select('id, complainant_name, category')
          .in('id', complaintIds);

        const complaintMap = new Map(
          (complaintsData || []).map(c => [c.id, c])
        );

        const enriched: FeedbackEntry[] = feedbackData.map(f => ({
          ...f,
          complainant_name: complaintMap.get(f.complaint_id)?.complainant_name,
          category: complaintMap.get(f.complaint_id)?.category,
        }));

        setEntries(enriched);
      } catch (err) {
        console.error('Error fetching feedback list:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchFeedback();
  }, []);

  const filtered = entries.filter(entry => {
    const matchesRating = ratingFilter === 'all' || entry.rating === ratingFilter;
    const matchesSearch =
      !searchQuery ||
      entry.complainant_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.category?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.comment?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRating && matchesSearch;
  });

  const formatCategory = (cat?: string) =>
    cat ? cat.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '—';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ListFilter className="h-5 w-5 text-primary" />
          Individual Feedback Entries
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, category, or comment..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={ratingFilter} onValueChange={setRatingFilter}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="Filter by rating" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Ratings</SelectItem>
              <SelectItem value="satisfied">Satisfied</SelectItem>
              <SelectItem value="neutral">Neutral</SelectItem>
              <SelectItem value="unsatisfied">Unsatisfied</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
            Loading feedback...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex h-32 flex-col items-center justify-center text-sm text-muted-foreground">
            <MessageSquare className="mb-2 h-8 w-8 opacity-40" />
            {entries.length === 0 ? 'No feedback received yet.' : 'No feedback matches your filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Date</TableHead>
                  <TableHead>Complainant</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Comment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((entry) => {
                  const config = ratingConfig[entry.rating] || ratingConfig.neutral;
                  const RatingIcon = config.icon;
                  return (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {format(new Date(entry.created_at), 'MMM dd, yyyy')}
                      </TableCell>
                      <TableCell className="text-sm font-medium">
                        {entry.complainant_name || '—'}
                      </TableCell>
                      <TableCell className="text-sm">
                        {formatCategory(entry.category)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`gap-1 ${config.className}`}>
                          <RatingIcon className="h-3 w-3" />
                          {config.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-xs text-sm text-muted-foreground">
                        {entry.comment ? (
                          <span className="line-clamp-2">{entry.comment}</span>
                        ) : (
                          <span className="italic opacity-50">No comment</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {!isLoading && filtered.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Showing {filtered.length} of {entries.length} feedback entries
          </p>
        )}
      </CardContent>
    </Card>
  );
};
