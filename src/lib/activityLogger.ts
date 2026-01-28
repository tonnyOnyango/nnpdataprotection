import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

type EntityType = 'complaint' | 'dsar_request';
type Action = 'status_changed' | 'priority_changed' | 'note_added' | 'followup_sent' | 'assigned' | 'created' | 'assignment_changed';

interface LogActivityParams {
  entityType: EntityType;
  entityId: string;
  action: Action;
  oldValue?: string | null;
  newValue?: string | null;
  details?: Json;
}

export const logActivity = async ({
  entityType,
  entityId,
  action,
  oldValue = null,
  newValue = null,
  details = null,
}: LogActivityParams): Promise<void> => {
  try {
    const { error } = await supabase.rpc('log_activity', {
      _entity_type: entityType,
      _entity_id: entityId,
      _action: action,
      _old_value: oldValue,
      _new_value: newValue,
      _details: details,
    });

    if (error) {
      console.error('Failed to log activity:', error);
    }
  } catch (err) {
    console.error('Error logging activity:', err);
  }
};
