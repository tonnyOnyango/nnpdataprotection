import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { BellOff, Mail, MessageSquare, Star, Loader2, CheckCircle, AlertCircle } from 'lucide-react';

interface Preferences {
  status_updates: boolean;
  followup_responses: boolean;
  resolution_feedback: boolean;
}

const Unsubscribe = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [email, setEmail] = useState('');
  const [prefs, setPrefs] = useState<Preferences>({
    status_updates: true,
    followup_responses: true,
    resolution_feedback: true,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      setError(true);
      return;
    }

    const fetchPrefs = async () => {
      try {
        const { data, error: fetchError } = await supabase.functions.invoke('manage-preferences', {
          body: { action: 'get_by_token', token },
        });

        if (fetchError || !data?.success) {
          setError(true);
          return;
        }

        setEmail(data.preferences.email);
        setPrefs({
          status_updates: data.preferences.status_updates,
          followup_responses: data.preferences.followup_responses,
          resolution_feedback: data.preferences.resolution_feedback,
        });
      } catch {
        setError(true);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPrefs();
  }, [token]);

  const handleToggle = (key: keyof Preferences) => {
    setPrefs(prev => ({ ...prev, [key]: !prev[key] }));
    setSaved(false);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const { error: saveError } = await supabase.functions.invoke('manage-preferences', {
        body: { action: 'update_by_token', token, preferences: prefs },
      });

      if (saveError) throw saveError;

      setSaved(true);
      toast.success('Notification preferences updated');
    } catch {
      toast.error('Failed to save preferences');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUnsubscribeAll = async () => {
    setIsSaving(true);
    try {
      const { error: saveError } = await supabase.functions.invoke('manage-preferences', {
        body: { action: 'unsubscribe_all', token },
      });

      if (saveError) throw saveError;

      setPrefs({ status_updates: false, followup_responses: false, resolution_feedback: false });
      setSaved(true);
      toast.success('You have been unsubscribed from all notifications');
    } catch {
      toast.error('Failed to unsubscribe');
    } finally {
      setIsSaving(false);
    }
  };

  const toggles = [
    { key: 'status_updates' as const, label: 'Status Updates', description: 'When your complaint status changes', icon: Mail },
    { key: 'followup_responses' as const, label: 'DPO Responses', description: 'When the DPO sends a follow-up message', icon: MessageSquare },
    { key: 'resolution_feedback' as const, label: 'Feedback Requests', description: 'When feedback is requested after resolution', icon: Star },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-lg">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : error ? (
            <Card>
              <CardContent className="py-12 text-center">
                <AlertCircle className="mx-auto mb-4 h-12 w-12 text-destructive" />
                <h2 className="mb-2 text-lg font-semibold">Invalid Link</h2>
                <p className="text-sm text-muted-foreground">
                  This unsubscribe link is invalid or has expired. You can manage your notification preferences from the complaint tracking page.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="mb-6 text-center">
                <BellOff className="mx-auto mb-3 h-10 w-10 text-primary" />
                <h1 className="font-serif text-2xl font-bold">Notification Preferences</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Manage email notifications for <strong>{email}</strong>
                </p>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Email Notifications</CardTitle>
                  <CardDescription>Toggle which notifications you'd like to receive.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {toggles.map(({ key, label, description, icon: Icon }) => (
                    <div key={key} className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
                      <div className="flex items-center gap-3">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <Label htmlFor={`unsub-${key}`} className="text-sm font-medium cursor-pointer">{label}</Label>
                          <p className="text-xs text-muted-foreground">{description}</p>
                        </div>
                      </div>
                      <Switch id={`unsub-${key}`} checked={prefs[key]} onCheckedChange={() => handleToggle(key)} />
                    </div>
                  ))}

                  <div className="flex flex-col gap-2 pt-2">
                    <Button onClick={handleSave} disabled={isSaving}>
                      {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Save Preferences
                    </Button>
                    <Button variant="outline" onClick={handleUnsubscribeAll} disabled={isSaving}>
                      Unsubscribe from All
                    </Button>
                  </div>

                  {saved && (
                    <div className="flex items-center gap-2 rounded-lg bg-primary/10 p-3 text-sm text-primary">
                      <CheckCircle className="h-4 w-4" />
                      Your preferences have been saved.
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Unsubscribe;
