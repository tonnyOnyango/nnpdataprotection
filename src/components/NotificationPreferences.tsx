import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Bell, Mail, MessageSquare, Star, Loader2 } from 'lucide-react';

interface NotificationPreferencesProps {
  email: string;
}

interface Preferences {
  status_updates: boolean;
  followup_responses: boolean;
  resolution_feedback: boolean;
}

export const NotificationPreferences = ({ email }: NotificationPreferencesProps) => {
  const [prefs, setPrefs] = useState<Preferences>({
    status_updates: true,
    followup_responses: true,
    resolution_feedback: true,
  });
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [originalPrefs, setOriginalPrefs] = useState<Preferences | null>(null);

  useEffect(() => {
    const fetchPrefs = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('manage-preferences', {
          body: { action: 'get', email },
        });

        if (error) throw error;

        if (data?.preferences) {
          const fetched = {
            status_updates: data.preferences.status_updates,
            followup_responses: data.preferences.followup_responses,
            resolution_feedback: data.preferences.resolution_feedback,
          };
          setPrefs(fetched);
          setOriginalPrefs(fetched);
          setToken(data.preferences.unsubscribe_token ?? null);
        }
      } catch (err) {
        console.error('Error fetching preferences:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPrefs();
  }, [email]);

  const handleToggle = (key: keyof Preferences) => {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    setHasChanges(
      !originalPrefs ||
      updated.status_updates !== originalPrefs.status_updates ||
      updated.followup_responses !== originalPrefs.followup_responses ||
      updated.resolution_feedback !== originalPrefs.resolution_feedback
    );
  };

  const handleSave = async () => {
    if (!token) {
      toast.error(
        'No preferences record exists yet. Please use the unsubscribe link sent in your email to update preferences.'
      );
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase.functions.invoke('manage-preferences', {
        body: { action: 'update_by_token', token, preferences: prefs },
      });

      if (error) throw error;

      setOriginalPrefs({ ...prefs });
      setHasChanges(false);
      toast.success('Notification preferences saved');
    } catch (err) {
      console.error('Error saving preferences:', err);
      toast.error('Failed to save preferences');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Card className="animate-fade-in">
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const toggles = [
    {
      key: 'status_updates' as const,
      label: 'Status Updates',
      description: 'Get notified when your complaint status changes (e.g., pending → reviewing → resolved)',
      icon: Mail,
    },
    {
      key: 'followup_responses' as const,
      label: 'DPO Follow-up Responses',
      description: 'Get notified when the Data Protection Officer sends a follow-up message',
      icon: MessageSquare,
    },
    {
      key: 'resolution_feedback' as const,
      label: 'Resolution Feedback Requests',
      description: 'Get notified when your complaint is resolved and feedback is requested',
      icon: Star,
    },
  ];

  return (
    <Card className="animate-fade-in">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Bell className="h-5 w-5 text-primary" />
          Email Notification Preferences
        </CardTitle>
        <CardDescription>
          Choose which email notifications you'd like to receive for your complaints.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {toggles.map(({ key, label, description, icon: Icon }) => (
          <div
            key={key}
            className="flex items-start justify-between gap-4 rounded-lg border border-border p-4"
          >
            <div className="flex items-start gap-3">
              <Icon className="mt-0.5 h-4 w-4 text-muted-foreground" />
              <div>
                <Label htmlFor={key} className="text-sm font-medium cursor-pointer">
                  {label}
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
              </div>
            </div>
            <Switch
              id={key}
              checked={prefs[key]}
              onCheckedChange={() => handleToggle(key)}
            />
          </div>
        ))}

        <Button
          onClick={handleSave}
          disabled={!hasChanges || isSaving}
          className="w-full"
        >
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            'Save Preferences'
          )}
        </Button>
      </CardContent>
    </Card>
  );
};
