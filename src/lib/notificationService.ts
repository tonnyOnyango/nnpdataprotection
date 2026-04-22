import { supabase } from '@/integrations/supabase/client';

type NotificationType = 'complaint_submitted' | 'dsar_submitted' | 'status_updated' | 'followup_response' | 'new_urgent';

interface NotificationData {
  referenceId?: string;
  category?: string;
  requestType?: string;
  status?: string;
  trackingUrl?: string;
  dpoEmail?: string;
  messagePreview?: string;
}

export const sendNotification = async (
  type: NotificationType,
  recipientEmail: string,
  recipientName: string,
  data: NotificationData
): Promise<{ success: boolean; error?: string }> => {
  try {
    const language = (typeof window !== 'undefined' && localStorage.getItem('i18nextLng')) || 'en';
    const { data: response, error } = await supabase.functions.invoke('send-notification', {
      body: {
        type,
        recipientEmail,
        recipientName,
        language: language.startsWith('sw') ? 'sw' : 'en',
        data: {
          ...data,
          dpoEmail: 'dpo@nyamirapoly.ac.ke',
        },
      },
    });

    if (error) {
      console.error('Error sending notification:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    console.error('Failed to send notification:', errorMessage);
    return { success: false, error: errorMessage };
  }
};

// Helper function to format reference IDs
export const formatReferenceId = (id: string): string => {
  return id.slice(0, 8).toUpperCase();
};
