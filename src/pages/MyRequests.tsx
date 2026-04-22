import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { ClipboardList, FileText, Loader2, ChevronRight, UserCheck } from 'lucide-react';

interface ComplaintRow {
  id: string;
  category: string;
  status: string;
  data_controller: string;
  created_at: string;
}

interface DSARRow {
  id: string;
  request_type: string;
  status: string;
  description: string;
  created_at: string;
}

const MyRequests = () => {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [dsars, setDsars] = useState<DSARRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      // RLS handles user_id OR email match server-side
      const [{ data: cData }, { data: dData }] = await Promise.all([
        supabase
          .from('complaints')
          .select('id, category, status, data_controller, created_at')
          .order('created_at', { ascending: false }),
        supabase
          .from('dsar_requests')
          .select('id, request_type, status, description, created_at')
          .order('created_at', { ascending: false }),
      ]);
      setComplaints((cData as ComplaintRow[]) ?? []);
      setDsars((dData as DSARRow[]) ?? []);
      setLoading(false);
    };
    load();
  }, [user]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace state={{ from: { pathname: '/my-requests' } }} />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-4xl">
          <div className="mb-8">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm text-primary">
              <UserCheck className="h-4 w-4" />
              {user.email}
            </div>
            <h1 className="font-serif text-3xl font-bold">{t('myRequests.title')}</h1>
            <p className="text-muted-foreground">{t('myRequests.subtitle')}</p>
          </div>

          <Tabs defaultValue="complaints">
            <TabsList>
              <TabsTrigger value="complaints" className="gap-2">
                <FileText className="h-4 w-4" />
                {t('myRequests.complaintsTab')} ({complaints.length})
              </TabsTrigger>
              <TabsTrigger value="dsar" className="gap-2">
                <ClipboardList className="h-4 w-4" />
                {t('myRequests.dsarTab')} ({dsars.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="complaints" className="mt-6">
              {loading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : complaints.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <p className="text-muted-foreground mb-4">{t('myRequests.noComplaints')}</p>
                    <Button asChild>
                      <Link to="/submit">{t('myRequests.submitFirst')}</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {complaints.map((c) => (
                    <Link key={c.id} to="/track" className="block">
                      <Card className="transition-colors hover:bg-muted/50">
                        <CardContent className="flex items-center justify-between p-4">
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex items-center gap-2">
                              <p className="truncate font-medium">{c.category}</p>
                              <StatusBadge status={c.status as 'pending' | 'reviewing' | 'resolved' | 'rejected'} />
                            </div>
                            <p className="truncate text-sm text-muted-foreground">{c.data_controller}</p>
                            <p className="text-xs text-muted-foreground">
                              {t('myRequests.submittedOn')} {format(new Date(c.created_at), 'PPP')}
                            </p>
                          </div>
                          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="dsar" className="mt-6">
              {loading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : dsars.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <p className="text-muted-foreground mb-4">{t('myRequests.noDSAR')}</p>
                    <Button asChild>
                      <Link to="/dsar">{t('myRequests.submitFirstDSAR')}</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {dsars.map((d) => (
                    <Link key={d.id} to="/dsar/track" className="block">
                      <Card className="transition-colors hover:bg-muted/50">
                        <CardContent className="flex items-center justify-between p-4">
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex items-center gap-2">
                              <p className="font-medium capitalize">{d.request_type.replace(/_/g, ' ')}</p>
                              <Badge variant="secondary" className="capitalize">{d.status.replace(/_/g, ' ')}</Badge>
                            </div>
                            <p className="truncate text-sm text-muted-foreground">{d.description}</p>
                            <p className="text-xs text-muted-foreground">
                              DSAR-{d.id.slice(0, 8).toUpperCase()} · {t('myRequests.submittedOn')} {format(new Date(d.created_at), 'PPP')}
                            </p>
                          </div>
                          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default MyRequests;
