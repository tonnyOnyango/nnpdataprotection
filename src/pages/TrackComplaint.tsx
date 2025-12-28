import { useState } from 'react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/StatusBadge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Search, FileText, Calendar, Building2 } from 'lucide-react';
import { format } from 'date-fns';

interface ComplaintResult {
  id: string;
  status: string;
  category: string;
  data_controller: string;
  date_of_incident: string;
  created_at: string;
  updated_at: string;
}

const TrackComplaint = () => {
  const [email, setEmail] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [complaint, setComplaint] = useState<ComplaintResult | null>(null);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim() || !referenceId.trim()) {
      toast.error('Please enter both email and reference number');
      return;
    }

    setIsLoading(true);
    setSearched(true);

    try {
      const { data, error } = await supabase
        .from('complaints')
        .select('id, status, category, data_controller, date_of_incident, created_at, updated_at')
        .eq('complainant_email', email.trim().toLowerCase())
        .eq('id', referenceId.trim())
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setComplaint(data);
        toast.success('Complaint found');
      } else {
        setComplaint(null);
        toast.error('No complaint found with the provided details');
      }
    } catch (error) {
      console.error('Error searching complaint:', error);
      toast.error('An error occurred while searching');
      setComplaint(null);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusMessage = (status: string) => {
    switch (status) {
      case 'pending':
        return 'Your complaint has been received and is awaiting review by our Data Protection Officer.';
      case 'reviewing':
        return 'Your complaint is currently under investigation by our DPO team.';
      case 'resolved':
        return 'Your complaint has been resolved. If you have any questions, please contact our DPO.';
      case 'rejected':
        return 'Your complaint has been reviewed and was not upheld. Contact our DPO for more details.';
      default:
        return 'Status unknown.';
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      
      <main className="flex-1 py-12">
        <div className="container max-w-2xl">
          <div className="mb-8 text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-sm text-primary">
              <Search className="h-4 w-4" />
              Complaint Tracker
            </div>
            <h1 className="mb-2 font-serif text-3xl font-bold">Track Your Complaint</h1>
            <p className="text-muted-foreground">
              Enter your email and reference number to check the status of your complaint.
            </p>
          </div>

          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Search Your Complaint</CardTitle>
              <CardDescription>
                Use the details from your submission confirmation to track your complaint.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSearch} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter the email you used to submit"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="referenceId">Reference Number</Label>
                  <Input
                    id="referenceId"
                    type="text"
                    placeholder="e.g., 12345678-abcd-1234-efgh-123456789012"
                    value={referenceId}
                    onChange={(e) => setReferenceId(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? 'Searching...' : 'Track Complaint'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {searched && complaint && (
            <Card className="animate-fade-in">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Complaint Status
                  </CardTitle>
                  <StatusBadge status={complaint.status as any} />
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="rounded-lg border border-border bg-muted/30 p-4">
                  <p className="text-sm text-muted-foreground">{getStatusMessage(complaint.status)}</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Reference Number</p>
                    <p className="font-mono text-sm">{complaint.id}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Category</p>
                    <p className="text-sm">{complaint.category}</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <Building2 className="mt-0.5 h-4 w-4 text-muted-foreground" />
                    <div className="space-y-1">
                      <p className="text-xs font-medium uppercase text-muted-foreground">Data Controller</p>
                      <p className="text-sm">{complaint.data_controller}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Calendar className="mt-0.5 h-4 w-4 text-muted-foreground" />
                    <div className="space-y-1">
                      <p className="text-xs font-medium uppercase text-muted-foreground">Date of Incident</p>
                      <p className="text-sm">{format(new Date(complaint.date_of_incident), 'PPP')}</p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-border pt-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Submitted: {format(new Date(complaint.created_at), 'PPP')}</span>
                    <span>Last Updated: {format(new Date(complaint.updated_at), 'PPP')}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {searched && !complaint && !isLoading && (
            <Card className="animate-fade-in border-destructive/50">
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground">
                  No complaint found matching the provided email and reference number.
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Please verify your details and try again.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default TrackComplaint;
