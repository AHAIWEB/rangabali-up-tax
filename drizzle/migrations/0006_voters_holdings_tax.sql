CREATE FUNCTION private.accessible_wards(_user_id uuid)
RETURNS SETOF smallint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT w::smallint
  FROM generate_series(1, 9) AS w
  WHERE _user_id IS NOT DISTINCT FROM (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND p.approval_status = 'approved')
    AND (
      EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role IN ('super_admin', 'admin'))
      OR (
        EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id)
        AND EXISTS (SELECT 1 FROM public.user_area_assignments a WHERE a.user_id = _user_id AND (a.ward IS NULL OR a.ward = w))
      )
    );
$$;

CREATE FUNCTION private.has_any_app_role(_user_id uuid, _roles public.app_role[])
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT _user_id IS NOT DISTINCT FROM (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND p.approval_status = 'approved')
    AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role = ANY (_roles));
$$;

REVOKE EXECUTE ON FUNCTION private.accessible_wards(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION private.has_any_app_role(uuid, public.app_role[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION private.accessible_wards(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_any_app_role(uuid, public.app_role[]) TO authenticated, service_role;

-- Voters
CREATE TABLE public.voters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  voter_no text NOT NULL UNIQUE,
  serial_no integer,
  name text NOT NULL,
  father_name text,
  mother_name text,
  birth_date date,
  gender text,
  address text,
  district text NOT NULL DEFAULT 'পটুয়াখালী',
  upazila text NOT NULL DEFAULT 'রাঙ্গাবালী',
  union_name text NOT NULL DEFAULT 'রাঙ্গাবালী',
  ward smallint NOT NULL CHECK (ward BETWEEN 1 AND 9),
  area_code text NOT NULL,
  village text,
  post_office text,
  postcode text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX voters_ward_area_serial_idx ON public.voters (ward, area_code, serial_no, id);
GRANT SELECT ON public.voters TO authenticated;
GRANT ALL ON public.voters TO service_role;
ALTER TABLE public.voters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved staff read voters in their wards" ON public.voters
  FOR SELECT TO authenticated
  USING (ward IN (SELECT private.accessible_wards((SELECT auth.uid()))));

-- Holdings
CREATE TABLE public.holdings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  holding_no text NOT NULL,
  ward smallint NOT NULL CHECK (ward BETWEEN 1 AND 9),
  voter_id uuid REFERENCES public.voters (id) ON DELETE SET NULL,
  taxpayer_name text NOT NULL,
  guardian_name text NOT NULL,
  mother_name text,
  identity_no text,
  mobile text,
  occupation text,
  village text,
  road_area text,
  current_address text,
  house_type text NOT NULL,
  usage_type text NOT NULL CHECK (usage_type IN ('residential', 'commercial', 'agricultural', 'industrial', 'religious', 'educational', 'other')),
  created_by uuid DEFAULT auth.uid(),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ward, holding_no)
);
CREATE INDEX holdings_voter_id_idx ON public.holdings (voter_id);
GRANT SELECT, INSERT ON public.holdings TO authenticated;
GRANT ALL ON public.holdings TO service_role;
ALTER TABLE public.holdings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved staff read holdings in their wards" ON public.holdings
  FOR SELECT TO authenticated
  USING (ward IN (SELECT private.accessible_wards((SELECT auth.uid()))));
CREATE POLICY "Entry staff add holdings in their wards" ON public.holdings
  FOR INSERT TO authenticated
  WITH CHECK (
    ward IN (SELECT private.accessible_wards((SELECT auth.uid())))
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[]))
  );

-- Tax assessments
CREATE TABLE public.tax_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  holding_id uuid NOT NULL REFERENCES public.holdings (id) ON DELETE RESTRICT,
  ward smallint NOT NULL CHECK (ward BETWEEN 1 AND 9),
  fiscal_year text NOT NULL CHECK (fiscal_year ~ '^[0-9]{4}-[0-9]{4}$'),
  assessed_tax numeric(12, 2) NOT NULL CHECK (assessed_tax >= 0),
  previous_due numeric(12, 2) NOT NULL DEFAULT 0 CHECK (previous_due >= 0),
  discount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (holding_id, fiscal_year),
  CHECK (discount <= assessed_tax + previous_due)
);
CREATE INDEX tax_assessments_ward_idx ON public.tax_assessments (ward);
GRANT SELECT, INSERT ON public.tax_assessments TO authenticated;
GRANT ALL ON public.tax_assessments TO service_role;
ALTER TABLE public.tax_assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved staff read assessments in their wards" ON public.tax_assessments
  FOR SELECT TO authenticated
  USING (ward IN (SELECT private.accessible_wards((SELECT auth.uid()))));
CREATE POLICY "Entry staff add assessments in their wards" ON public.tax_assessments
  FOR INSERT TO authenticated
  WITH CHECK (
    ward IN (SELECT private.accessible_wards((SELECT auth.uid())))
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'data_entry_operator']::public.app_role[]))
  );

-- Tax payments (receipts)
CREATE SEQUENCE private.tax_receipt_seq;
CREATE TABLE public.tax_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.tax_assessments (id) ON DELETE RESTRICT,
  ward smallint NOT NULL CHECK (ward BETWEEN 1 AND 9),
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  paid_on date NOT NULL DEFAULT CURRENT_DATE,
  method text NOT NULL DEFAULT 'cash' CHECK (method IN ('cash', 'bank', 'mobile_banking')),
  receipt_no text NOT NULL UNIQUE,
  collected_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tax_payments_assessment_id_idx ON public.tax_payments (assessment_id);
CREATE INDEX tax_payments_ward_paid_on_idx ON public.tax_payments (ward, paid_on);
GRANT SELECT, INSERT ON public.tax_payments TO authenticated;
GRANT ALL ON public.tax_payments TO service_role;
ALTER TABLE public.tax_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved staff read payments in their wards" ON public.tax_payments
  FOR SELECT TO authenticated
  USING (ward IN (SELECT private.accessible_wards((SELECT auth.uid()))));
CREATE POLICY "Collection staff record payments in their wards" ON public.tax_payments
  FOR INSERT TO authenticated
  WITH CHECK (
    ward IN (SELECT private.accessible_wards((SELECT auth.uid())))
    AND (SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin', 'admin', 'accountant']::public.app_role[]))
  );

-- The ward of an assessment always follows its holding.
CREATE FUNCTION private.set_assessment_ward()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  SELECT h.ward INTO NEW.ward FROM public.holdings h WHERE h.id = NEW.holding_id;
  IF NEW.ward IS NULL THEN
    RAISE EXCEPTION 'Holding not found' USING ERRCODE = 'P0002';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER tax_assessments_set_ward BEFORE INSERT ON public.tax_assessments
  FOR EACH ROW EXECUTE FUNCTION private.set_assessment_ward();

-- A payment takes its ward from the assessment, gets a receipt number, and can never exceed the remaining due.
CREATE FUNCTION private.prepare_tax_payment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  _payable numeric;
  _paid numeric;
BEGIN
  SELECT a.ward, a.assessed_tax + a.previous_due - a.discount
    INTO NEW.ward, _payable
  FROM public.tax_assessments a WHERE a.id = NEW.assessment_id FOR UPDATE;
  IF NEW.ward IS NULL THEN
    RAISE EXCEPTION 'Assessment not found' USING ERRCODE = 'P0002';
  END IF;
  SELECT COALESCE(SUM(p.amount), 0) INTO _paid FROM public.tax_payments p WHERE p.assessment_id = NEW.assessment_id;
  IF NEW.amount > _payable - _paid THEN
    RAISE EXCEPTION 'Payment exceeds remaining due' USING ERRCODE = '23514';
  END IF;
  NEW.receipt_no := 'RUP-' || lpad(nextval('private.tax_receipt_seq')::text, 7, '0');
  RETURN NEW;
END;
$$;
CREATE TRIGGER tax_payments_prepare BEFORE INSERT ON public.tax_payments
  FOR EACH ROW EXECUTE FUNCTION private.prepare_tax_payment();

-- Change history
CREATE TABLE public.audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name text NOT NULL,
  record_id uuid NOT NULL,
  action text NOT NULL,
  actor_id uuid,
  record jsonb,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_record_idx ON public.audit_log (table_name, record_id);
CREATE INDEX audit_log_changed_at_idx ON public.audit_log (changed_at DESC);
GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Super admins read change history" ON public.audit_log
  FOR SELECT TO authenticated
  USING ((SELECT private.has_any_app_role((SELECT auth.uid()), ARRAY['super_admin']::public.app_role[])));

CREATE FUNCTION private.record_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_log (table_name, record_id, action, actor_id, record)
    VALUES (TG_TABLE_NAME, OLD.id, TG_OP, (SELECT auth.uid()), to_jsonb(OLD));
    RETURN OLD;
  END IF;
  INSERT INTO public.audit_log (table_name, record_id, action, actor_id, record)
  VALUES (TG_TABLE_NAME, NEW.id, TG_OP, (SELECT auth.uid()), to_jsonb(NEW));
  RETURN NEW;
END;
$$;
CREATE TRIGGER holdings_audit AFTER INSERT OR UPDATE OR DELETE ON public.holdings
  FOR EACH ROW EXECUTE FUNCTION private.record_audit();
CREATE TRIGGER tax_assessments_audit AFTER INSERT OR UPDATE OR DELETE ON public.tax_assessments
  FOR EACH ROW EXECUTE FUNCTION private.record_audit();
CREATE TRIGGER tax_payments_audit AFTER INSERT OR UPDATE OR DELETE ON public.tax_payments
  FOR EACH ROW EXECUTE FUNCTION private.record_audit();

-- Balances per assessment, with the caller's own access.
CREATE VIEW public.tax_assessment_balances WITH (security_invoker = on) AS
SELECT
  a.id AS assessment_id,
  a.holding_id,
  a.ward,
  a.fiscal_year,
  a.assessed_tax,
  a.previous_due,
  a.discount,
  a.assessed_tax + a.previous_due - a.discount AS payable,
  COALESCE(p.paid, 0)::numeric(12, 2) AS paid,
  (a.assessed_tax + a.previous_due - a.discount - COALESCE(p.paid, 0))::numeric(12, 2) AS due,
  a.created_at
FROM public.tax_assessments a
LEFT JOIN LATERAL (
  SELECT SUM(tp.amount) AS paid FROM public.tax_payments tp WHERE tp.assessment_id = a.id
) p ON true;
GRANT SELECT ON public.tax_assessment_balances TO authenticated;
GRANT ALL ON public.tax_assessment_balances TO service_role;

CREATE FUNCTION public.search_voters(_q text, _ward smallint, _limit integer, _offset integer)
RETURNS TABLE (
  id uuid, voter_no text, serial_no integer, name text, father_name text, mother_name text,
  birth_date date, gender text, ward smallint, area_code text, village text,
  holding_id uuid, holding_no text
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT v.id, v.voter_no, v.serial_no, v.name, v.father_name, v.mother_name,
         v.birth_date, v.gender, v.ward, v.area_code, v.village, h.id, h.holding_no
  FROM public.voters v
  LEFT JOIN LATERAL (
    SELECT hh.id, hh.holding_no FROM public.holdings hh WHERE hh.voter_id = v.id ORDER BY hh.created_at LIMIT 1
  ) h ON true
  WHERE (_ward IS NULL OR v.ward = _ward)
    AND (
      COALESCE(_q, '') = ''
      OR (_q ~ '^[0-9]+$' AND strpos(v.voter_no, _q) > 0)
      OR (_q !~ '^[0-9]+$' AND (
        strpos(v.name, _q) > 0 OR strpos(COALESCE(v.father_name, ''), _q) > 0
        OR strpos(COALESCE(v.mother_name, ''), _q) > 0 OR strpos(COALESCE(v.village, ''), _q) > 0
      ))
    )
  ORDER BY v.ward, v.area_code, v.serial_no, v.id
  LIMIT LEAST(GREATEST(_limit, 1), 50) OFFSET GREATEST(_offset, 0);
$$;

CREATE FUNCTION public.search_holdings(_q text, _ward smallint, _limit integer, _offset integer)
RETURNS TABLE (
  id uuid, holding_no text, ward smallint, taxpayer_name text, guardian_name text,
  village text, mobile text, total_due numeric
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT h.id, h.holding_no, h.ward, h.taxpayer_name, h.guardian_name, h.village, h.mobile,
         COALESCE((SELECT SUM(b.due) FROM public.tax_assessment_balances b WHERE b.holding_id = h.id), 0)
  FROM public.holdings h
  WHERE (_ward IS NULL OR h.ward = _ward)
    AND (
      COALESCE(_q, '') = ''
      OR strpos(h.holding_no, _q) > 0 OR strpos(h.taxpayer_name, _q) > 0
      OR strpos(COALESCE(h.identity_no, ''), _q) > 0 OR strpos(COALESCE(h.mobile, ''), _q) > 0
    )
  ORDER BY h.ward, h.holding_no, h.id
  LIMIT LEAST(GREATEST(_limit, 1), 50) OFFSET GREATEST(_offset, 0);
$$;

CREATE FUNCTION public.tax_dashboard_summary()
RETURNS TABLE (
  voter_count bigint, holding_count bigint, total_due numeric, collected_today numeric, collected_total numeric
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT
    (SELECT COUNT(*) FROM public.voters),
    (SELECT COUNT(*) FROM public.holdings),
    COALESCE((SELECT SUM(b.due) FROM public.tax_assessment_balances b), 0),
    COALESCE((SELECT SUM(p.amount) FROM public.tax_payments p WHERE p.paid_on = CURRENT_DATE), 0),
    COALESCE((SELECT SUM(p.amount) FROM public.tax_payments p), 0);
$$;

REVOKE EXECUTE ON FUNCTION public.search_voters(text, smallint, integer, integer) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.search_holdings(text, smallint, integer, integer) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.tax_dashboard_summary() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.search_voters(text, smallint, integer, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_holdings(text, smallint, integer, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.tax_dashboard_summary() TO authenticated, service_role;