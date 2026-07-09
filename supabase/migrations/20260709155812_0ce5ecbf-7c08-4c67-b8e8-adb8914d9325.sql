ALTER TABLE public.consent_records
  ADD COLUMN IF NOT EXISTS withdrawn_purposes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS active_purposes text[];

-- Backfill active_purposes: start as the granted purposes minus any already-withdrawn ones.
UPDATE public.consent_records
SET active_purposes = COALESCE(active_purposes,
  CASE WHEN status = 'withdrawn' THEN '{}'::text[] ELSE purposes END);

-- Trigger: whenever withdrawn_purposes changes, recompute active_purposes and, if all
-- granted purposes are withdrawn, flip status to 'withdrawn'.
CREATE OR REPLACE FUNCTION public.sync_consent_withdrawn_purposes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  _remaining text[];
BEGIN
  IF NEW.withdrawn_purposes IS NULL THEN
    NEW.withdrawn_purposes := '{}'::text[];
  END IF;
  -- active = purposes - withdrawn_purposes
  SELECT COALESCE(array_agg(p), '{}')
    INTO _remaining
    FROM unnest(NEW.purposes) AS p
   WHERE p <> ALL(NEW.withdrawn_purposes);
  NEW.active_purposes := _remaining;

  IF array_length(_remaining, 1) IS NULL AND array_length(NEW.purposes, 1) IS NOT NULL THEN
    NEW.status := 'withdrawn';
    IF NEW.withdrawn_at IS NULL THEN
      NEW.withdrawn_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_consent_withdrawn_purposes ON public.consent_records;
CREATE TRIGGER sync_consent_withdrawn_purposes
  BEFORE INSERT OR UPDATE ON public.consent_records
  FOR EACH ROW EXECUTE FUNCTION public.sync_consent_withdrawn_purposes();