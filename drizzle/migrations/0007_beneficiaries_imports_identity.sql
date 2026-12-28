CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- Voter identity details confirmed by staff after a card scan.
ALTER TABLE public.voters
  ADD COLUMN nid_no text,
  ADD COLUMN name_en text,
  ADD COLUMN identity_confirmed_at timestamptz,
  ADD COLUMN identity_confirmed_by uuid;
CREATE INDEX voters_nid_no_idx ON public.voters (nid_no) WHERE nid_no IS NOT NULL;
CREATE INDEX voters_birth_date_idx ON public.voters (birth_date);
GRANT UPDATE (nid_no, name_en, identity_confirmed_at, identity_confirmed_by) ON public.voters TO authenticated;
CREATE POLICY "Entry staff confirm voter identity in their wards" ON public.voters
  FOR UPDATE TO authenticated
  USING (
    ward IN (SELECT private.accessible_wards((SELECT auth.uid())))
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[]))
  )
  WITH CHECK (
    ward IN (SELECT private.accessible_wards((SELECT auth.uid())))
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[]))
  );
CREATE TRIGGER voters_audit AFTER UPDATE ON public.voters
  FOR EACH ROW EXECUTE FUNCTION private.record_audit();

DROP FUNCTION public.search_voters(text, smallint, integer, integer);
CREATE FUNCTION public.search_voters(_q text, _ward smallint, _limit integer, _offset integer)
RETURNS TABLE (
  id uuid, voter_no text, serial_no integer, name text, father_name text, mother_name text,
  birth_date date, gender text, ward smallint, area_code text, village text,
  holding_id uuid, holding_no text, nid_no text, name_en text
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT v.id, v.voter_no, v.serial_no, v.name, v.father_name, v.mother_name,
         v.birth_date, v.gender, v.ward, v.area_code, v.village, h.id, h.holding_no, v.nid_no, v.name_en
  FROM public.voters v
  LEFT JOIN LATERAL (
    SELECT hh.id, hh.holding_no FROM public.holdings hh WHERE hh.voter_id = v.id ORDER BY hh.created_at LIMIT 1
  ) h ON true
  WHERE (_ward IS NULL OR v.ward = _ward)
    AND (
      COALESCE(_q, '') = ''
      OR (_q ~ '^[0-9]+$' AND (strpos(v.voter_no, _q) > 0 OR strpos(COALESCE(v.nid_no, ''), _q) > 0))
      OR (_q !~ '^[0-9]+$' AND (
        strpos(v.name, _q) > 0 OR strpos(COALESCE(v.father_name, ''), _q) > 0
        OR strpos(COALESCE(v.mother_name, ''), _q) > 0 OR strpos(COALESCE(v.village, ''), _q) > 0
      ))
    )
  ORDER BY v.ward, v.area_code, v.serial_no, v.id
  LIMIT LEAST(GREATEST(_limit, 1), 50) OFFSET GREATEST(_offset, 0);
$$;
REVOKE EXECUTE ON FUNCTION public.search_voters(text, smallint, integer, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.search_voters(text, smallint, integer, integer) TO authenticated, service_role;

-- Voters that best match the name, father and mother read from a card.
CREATE FUNCTION public.match_voters(_name text, _father text, _mother text, _birth_date date, _nid text)
RETURNS TABLE (
  id uuid, voter_no text, name text, father_name text, mother_name text, birth_date date,
  ward smallint, village text, nid_no text,
  name_score real, father_score real, mother_score real, birth_date_matches boolean, score real
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT s.id, s.voter_no, s.name, s.father_name, s.mother_name, s.birth_date, s.ward, s.village, s.nid_no,
         s.ns, s.fs, s.ms, s.bd,
         (CASE WHEN s.nid_hit THEN 1 ELSE 0 END + s.ns * 0.4 + s.fs * 0.25 + s.ms * 0.25 + CASE WHEN s.bd THEN 0.1 ELSE 0 END)::real
  FROM (
    SELECT v.*,
      extensions.similarity(v.name, COALESCE(_name, '')) AS ns,
      extensions.similarity(COALESCE(v.father_name, ''), COALESCE(_father, '')) AS fs,
      extensions.similarity(COALESCE(v.mother_name, ''), COALESCE(_mother, '')) AS ms,
      (_birth_date IS NOT NULL AND v.birth_date = _birth_date) AS bd,
      (COALESCE(_nid, '') <> '' AND v.nid_no = _nid) AS nid_hit
    FROM public.voters v
  ) s
  WHERE s.nid_hit OR s.ns >= 0.3 OR (s.bd AND s.ns >= 0.15)
  ORDER BY 14 DESC, s.id
  LIMIT 5;
$$;
REVOKE EXECUTE ON FUNCTION public.match_voters(text, text, text, date, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.match_voters(text, text, text, date, text) TO authenticated, service_role;

-- Uploaded sheets waiting for review.
CREATE TABLE public.import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program text NOT NULL CHECK (program IN ('old_age', 'widow', 'disability', 'family_card', 'tcb')),
  file_name text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'approved', 'rejected')),
  default_ward smallint CHECK (default_ward BETWEEN 1 AND 9),
  headers jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw_rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  mapping jsonb,
  mapped_rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_rows integer NOT NULL DEFAULT 0,
  valid_rows integer NOT NULL DEFAULT 0,
  duplicate_rows integer NOT NULL DEFAULT 0,
  invalid_rows integer NOT NULL DEFAULT 0,
  inserted_rows integer,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX import_batches_created_by_idx ON public.import_batches (created_by, created_at DESC);
CREATE INDEX import_batches_status_idx ON public.import_batches (status, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.import_batches TO authenticated;
GRANT ALL ON public.import_batches TO service_role;
ALTER TABLE public.import_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Uploader or admins read uploads" ON public.import_batches
  FOR SELECT TO authenticated
  USING (
    (created_by = (SELECT auth.uid()) AND (SELECT private.is_approved_staff((SELECT auth.uid()))))
    OR (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin']::public.app_role[]))
  );
CREATE POLICY "Entry staff start uploads" ON public.import_batches
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid()) AND status = 'draft'
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[]))
  );
CREATE POLICY "Uploader submits and admins review uploads" ON public.import_batches
  FOR UPDATE TO authenticated
  USING (
    (created_by = (SELECT auth.uid()) AND status = 'draft'
      AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[])))
    OR (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin']::public.app_role[]))
  )
  WITH CHECK (
    (created_by = (SELECT auth.uid()) AND status IN ('draft', 'pending') AND reviewed_by IS NULL
      AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[])))
    OR (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin']::public.app_role[]))
  );

-- Beneficiaries of the five programmes.
CREATE TABLE public.beneficiaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program text NOT NULL CHECK (program IN ('old_age', 'widow', 'disability', 'family_card', 'tcb')),
  name text NOT NULL,
  guardian_name text,
  nid_no text,
  mobile text,
  ward smallint NOT NULL CHECK (ward BETWEEN 1 AND 9),
  village text,
  card_no text,
  notes text,
  voter_id uuid REFERENCES public.voters (id) ON DELETE SET NULL,
  import_batch_id uuid REFERENCES public.import_batches (id) ON DELETE SET NULL,
  created_by uuid DEFAULT auth.uid(),
  updated_by uuid,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX beneficiaries_program_nid_key ON public.beneficiaries (program, nid_no) WHERE nid_no IS NOT NULL;
CREATE INDEX beneficiaries_program_ward_name_idx ON public.beneficiaries (program, ward, name, id);
CREATE INDEX beneficiaries_voter_id_idx ON public.beneficiaries (voter_id);
CREATE INDEX beneficiaries_import_batch_id_idx ON public.beneficiaries (import_batch_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.beneficiaries TO authenticated;
GRANT ALL ON public.beneficiaries TO service_role;
ALTER TABLE public.beneficiaries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved staff read beneficiaries in their wards" ON public.beneficiaries
  FOR SELECT TO authenticated
  USING (ward IN (SELECT private.accessible_wards((SELECT auth.uid()))));
CREATE POLICY "Entry staff add beneficiaries in their wards" ON public.beneficiaries
  FOR INSERT TO authenticated
  WITH CHECK (
    ward IN (SELECT private.accessible_wards((SELECT auth.uid())))
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[]))
  );
CREATE POLICY "Entry staff edit beneficiaries in their wards" ON public.beneficiaries
  FOR UPDATE TO authenticated
  USING (
    ward IN (SELECT private.accessible_wards((SELECT auth.uid())))
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[]))
  )
  WITH CHECK (
    ward IN (SELECT private.accessible_wards((SELECT auth.uid())))
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[]))
  );
CREATE POLICY "Admins delete beneficiaries" ON public.beneficiaries
  FOR DELETE TO authenticated
  USING (
    ward IN (SELECT private.accessible_wards((SELECT auth.uid())))
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin']::public.app_role[]))
  );

CREATE FUNCTION private.touch_versioned_row()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.version := OLD.version + 1;
  NEW.updated_by := (SELECT auth.uid());
  RETURN NEW;
END;
$$;
CREATE TRIGGER beneficiaries_touch BEFORE UPDATE ON public.beneficiaries
  FOR EACH ROW EXECUTE FUNCTION private.touch_versioned_row();
CREATE TRIGGER beneficiaries_audit AFTER INSERT OR UPDATE OR DELETE ON public.beneficiaries
  FOR EACH ROW EXECUTE FUNCTION private.record_audit();

-- An admin approves an upload: its checked rows are added, rows whose NID is already on the list are skipped.
CREATE FUNCTION public.approve_import_batch(_batch_id uuid)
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
REVOKE EXECUTE ON FUNCTION public.approve_import_batch(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.approve_import_batch(uuid) TO authenticated, service_role;