-- Donation totals include only records accepted by an administrator.
-- Anonymous donations remain in the institution-wide aggregate, but are
-- excluded from alumni-facing records by the dashboard query.
CREATE OR REPLACE FUNCTION public.admin_donation_stats(p_year integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'year', p_year,
    'donation_count', count(*),
    'total_amount', COALESCE(sum(d.amount), 0),
    'by_currency', COALESCE(
      (
        SELECT jsonb_object_agg(currency_totals.currency, currency_totals.total_amount)
        FROM (
          SELECT d2.currency::text AS currency, sum(d2.amount) AS total_amount
          FROM public.donations AS d2
          WHERE extract(year FROM d2.donated_at)::integer = p_year
            AND d2.status IN ('recorded', 'acknowledged')
          GROUP BY d2.currency
        ) AS currency_totals
      ),
      '{}'::jsonb
    )
  )
  INTO v_result
  FROM public.donations AS d
  WHERE extract(year FROM d.donated_at)::integer = p_year
    AND d.status IN ('recorded', 'acknowledged');

  RETURN v_result;
END;
$$;
