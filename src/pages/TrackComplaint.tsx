import { useState } from 'react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/StatusBadge';
import { ComplaintFollowups } from '@/components/ComplaintFollowups';
import { ResolutionFeedback } from '@/components/ResolutionFeedback';
import { NotificationPreferences } from '@/components/NotificationPreferences';
import RightToErasureButton from '@/components/RightToErasureButton';
import { trackComplaintsByEmail, trackComplaintByReference } from '@/lib/trackingService';
import { toast } from 'sonner';
import { Search, FileText, Calendar, Building2, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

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
  const [reference, setReference] = useState('');
  const [mode, setMode] = useState<'email' | 'reference'>('email');
  const [isLoading, setIsLoading] = useState(false);
  const [complaints, setComplaints] = useState<ComplaintResult[]>([]);
  const [selectedComplaint, setSelectedComplaint] = useState<ComplaintResult | null>(null);
  const [searched, setSearched] = useState(false);
  const [anonymousLookup, setAnonymousLookup] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim()) {
      toast.error('Please enter your email address');
      return;
    }

    setIsLoading(true);
    setSearched(true);
    setSelectedComplaint(null);
    setAnonymousLookup(false);

    try {
      const data = await trackComplaintsByEmail(email.trim());
      
      if (data && data.length > 0) {
        setComplaints(data);
        if (data.length === 1) {
          setSelectedComplaint(data[0]);
        }
        toast.success(`Found ${data.length} complaint${data.length > 1 ? 's' : ''}`);
      } else {
        setComplaints([]);
        toast.error('No complaints found with the provided email');
      }
    } catch (error) {
      console.error('Error searching complaints:', error);
      toast.error('An error occurred while searching');
      setComplaints([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReferenceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const ref = reference.trim();
    if (!ref) {
      toast.error('Please enter your reference number');
      return;
    }
    setIsLoading(true);
    setSearched(true);
    setSelectedComplaint(null);
    setAnonymousLookup(true);
    try {
      const c = await trackComplaintByReference(ref);
      if (c) {
        setComplaints([c as ComplaintResult]);
        setSelectedComplaint(c as ComplaintResult);
        toast.success('Complaint found');
      } else {
        setComplaints([]);
        toast.error('No complaint matches that reference number');
      }
    } catch (err) {
      console.error(err);
      toast.error('Lookup failed');
      setComplaints([]);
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
              Enter the email address you used when submitting your complaint.
            </p>
          </div>

          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Search Your Complaints</CardTitle>
              <CardDescription>
                Use your email if you provided one, or the reference number for anonymous submissions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs value={mode} onValueChange={(v) => setMode(v as 'email' | 'reference')}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="email">By email</TabsTrigger>
                  <TabsTrigger value="reference">By reference number</TabsTrigger>
                </TabsList>
                <TabsContent value="email" className="mt-4">
                  <form onSubmit={handleSearch} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email Address</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="Enter the email you used to submit"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={isLoading}>
                      {isLoading ? 'Searching...' : 'Track Complaints'}
                    </Button>
                  </form>
                </TabsContent>
                <TabsContent value="reference" className="mt-4">
                  <form onSubmit={handleReferenceSearch} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="reference">Complaint reference number</Label>
                      <Input
                        id="reference"
                        placeholder="e.g. 8f6c3b1e-4a2d-4c9b-9e8f-1a2b3c4d5e6f"
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">
                        Anonymous submissions can only be tracked using the reference number shown on the
                        confirmation page.
                      </p>
                    </div>
                    <Button type="submit" className="w-full" disabled={isLoading}>
                      {isLoading ? 'Searching...' : 'Look up complaint'}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* List of complaints when multiple exist */}
          {searched && complaints.length > 1 && !selectedComplaint && (
            <Card className="mb-8 animate-fade-in">
              <CardHeader>
                <CardTitle>Your Complaints</CardTitle>
                <CardDescription>
                  You have {complaints.length} complaints on file. Select one to view details.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {complaints.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedComplaint(c)}
                    className="flex w-full items-center justify-between rounded-lg border border-border bg-card p-4 text-left transition-colors hover:bg-muted/50"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <p className="text-sm font-medium truncate">{c.category}</p>
                        <StatusBadge status={c.status as any} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Submitted: {format(new Date(c.created_at), 'PPP')}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Back button when viewing a specific complaint from multiple */}
          {searched && complaints.length > 1 && selectedComplaint && (
            <Button
              variant="ghost"
              className="mb-4"
              onClick={() => setSelectedComplaint(null)}
            >
              ← Back to complaint list
            </Button>
          )}

          {/* Complaint details */}
          {searched && selectedComplaint && (
            <div className="space-y-6">
              <Card className="animate-fade-in">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Complaint Status
                    </CardTitle>
                    <StatusBadge status={selectedComplaint.status as any} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="rounded-lg border border-border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">{getStatusMessage(selectedComplaint.status)}</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1">
                      <p className="text-xs font-medium uppercase text-muted-foreground">Reference Number</p>
                      <p className="font-mono text-sm">{selectedComplaint.id}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium uppercase text-muted-foreground">Category</p>
                      <p className="text-sm">{selectedComplaint.category}</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <Building2 className="mt-0.5 h-4 w-4 text-muted-foreground" />
                      <div className="space-y-1">
                        <p className="text-xs font-medium uppercase text-muted-foreground">Data Controller</p>
                        <p className="text-sm">{selectedComplaint.data_controller}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Calendar className="mt-0.5 h-4 w-4 text-muted-foreground" />
                      <div className="space-y-1">
                        <p className="text-xs font-medium uppercase text-muted-foreground">Date of Incident</p>
                        <p className="text-sm">{format(new Date(selectedComplaint.date_of_incident), 'PPP')}</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-border pt-4">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Submitted: {format(new Date(selectedComplaint.created_at), 'PPP')}</span>
                      <span>Last Updated: {format(new Date(selectedComplaint.updated_at), 'PPP')}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground">
                      Want us to forget this complaint? You can trigger immediate erasure at any time.
                    </p>
                    {!anonymousLookup && (
                      <RightToErasureButton
                        entity="complaint"
                        reference={selectedComplaint.id}
                        email={email.trim().toLowerCase()}
                        onErased={() => {
                          setSelectedComplaint(null);
                          setComplaints((prev) => prev.filter((c) => c.id !== selectedComplaint.id));
                        }}
                      />
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Feedback for resolved/rejected complaints — requires the submitter's email */}
              {!anonymousLookup && (selectedComplaint.status === 'resolved' || selectedComplaint.status === 'rejected') && (
                <ResolutionFeedback
                  complaintId={selectedComplaint.id}
                  complainantEmail={email.trim().toLowerCase()}
                />
              )}

              {/* Follow-ups and preferences are only available when tracking by verified email. */}
              {!anonymousLookup && (
                <>
                  <ComplaintFollowups
                    complaintId={selectedComplaint.id}
                    complainantEmail={email.trim().toLowerCase()}
                  />
                  <NotificationPreferences email={email.trim().toLowerCase()} />
                </>
              )}

              {anonymousLookup && (
                <Card className="border-primary/20 bg-primary/5">
                  <CardContent className="p-4 text-sm text-muted-foreground">
                    This complaint was submitted anonymously. Follow-up messaging, feedback and email
                    notifications are unavailable because no contact channel was collected at intake.
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {searched && complaints.length === 0 && !isLoading && (
            <Card className="animate-fade-in border-destructive/50">
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground">
                  No complaints found for this email address.
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Please verify your email and try again.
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
