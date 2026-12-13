ALTER TABLE public.donations
  ADD COLUMN status varchar(12),
  ADD COLUMN reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN admin_notes text;

UPDATE public.donations
SET status = 'recorded'
WHERE status IS NULL;

ALTER TABLE public.donations
  ALTER COLUMN status SET DEFAULT 'submitted',
  ALTER COLUMN status SET NOT NULL,
  ADD CONSTRAINT donations_status_check
    CHECK (status IN ('recorded', 'submitted', 'acknowledged', 'declined'));

CREATE OR REPLACE FUNCTION public.admin_review_donation(
  p_donation_id uuid,
  p_status text,
  p_admin_notes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('acknowledged', 'declined') THEN
    RAISE EXCEPTION 'Donation status must be acknowledged or declined';
  END IF;

  UPDATE public.donations
  SET status = p_status,
      admin_notes = NULLIF(btrim(p_admin_notes), ''),
      reviewed_by = auth.uid(),
      reviewed_at = now()
  WHERE id = p_donation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Donation record not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_donation(uuid, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_donation(uuid, text, text)
  TO authenticated;
