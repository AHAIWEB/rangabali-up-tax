CREATE TABLE public.record_backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program text NOT NULL,
  reason text NOT NULL,
  import_batch_id uuid REFERENCES public.import_batches (id) ON DELETE SET NULL,
  row_count integer NOT NULL,
  rows jsonb NOT NULL,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX record_backups_program_created_at_idx ON public.record_backups (program, created_at DESC);
CREATE INDEX record_backups_import_batch_id_idx ON public.record_backups (import_batch_id);
GRANT SELECT, INSERT ON public.record_backups TO authenticated;
GRANT ALL ON public.record_backups TO service_role;
ALTER TABLE public.record_backups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read backups" ON public.record_backups
  FOR SELECT TO authenticated
  USING ((SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin']::public.app_role[])));
CREATE POLICY "Admins take backups" ON public.record_backups
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin']::public.app_role[])));

CREATE OR REPLACE FUNCTION public.approve_import_batch(_batch_id uuid)
RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  _batch public.import_batches%ROWTYPE;
  _inserted integer;
BEGIN
  IF NOT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _batch FROM public.import_batches b WHERE b.id = _batch_id AND b.status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending upload not found' USING ERRCODE = 'P0002';
  END IF;
  -- Keep a copy of the list as it stands before anything is added.
  INSERT INTO public.record_backups (program, reason, import_batch_id, row_count, rows)
  SELECT _batch.program, 'before_import', _batch.id, COUNT(*), COALESCE(jsonb_agg(to_jsonb(b)), '[]'::jsonb)
  FROM public.beneficiaries b WHERE b.program = _batch.program;
  WITH added AS (
    INSERT INTO public.beneficiaries (program, name, guardian_name, nid_no, mobile, ward, village, card_no, notes, import_batch_id)
    SELECT _batch.program, r->>'name', r->>'guardianName', r->>'nidNo', r->>'mobile', (r->>'ward')::smallint,
           r->>'village', r->>'cardNo', r->>'notes', _batch.id
    FROM jsonb_array_elements(_batch.mapped_rows) AS r
    ON CONFLICT DO NOTHING
    RETURNING 1
  )
  SELECT COUNT(*) INTO _inserted FROM added;
  UPDATE public.import_batches b
    SET status = 'approved', reviewed_by = (SELECT auth.uid()), reviewed_at = now(), inserted_rows = _inserted
    WHERE b.id = _batch_id;
  RETURN _inserted;
END;
$$;