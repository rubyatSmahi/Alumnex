INSERT INTO public.departments (name, code)
VALUES
  ('Computer Science', 'CSE'),
  ('Electrical Engineering', 'EEE'),
  ('Business', 'BBA'),
  ('Data Science', 'DS'),
  ('Public Health', 'PH'),
  ('Law', 'LAW'),
  ('Architecture', 'ARCH'),
  ('Medicine', 'MED')
ON CONFLICT DO NOTHING;

INSERT INTO public.batches (graduation_year, batch_name)
VALUES
  (2014, '2014'),
  (2015, '2015'),
  (2016, '2016'),
  (2017, '2017'),
  (2018, '2018'),
  (2019, '2019'),
  (2020, '2020'),
  (2021, '2021'),
  (2022, '2022'),
  (2026, '2026'),
  (2027, '2027'),
  (2028, '2028')
ON CONFLICT (graduation_year) DO NOTHING;
