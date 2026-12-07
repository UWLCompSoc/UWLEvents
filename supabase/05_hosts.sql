-- UWL Events v1: the schools, services and societies that host events.
-- Edit this list to match the real ones before running it. Admins can add more later.

insert into public.hosts (name, kind) values
  ('School of Computing and Engineering', 'school'),
  ('London College of Music',             'school'),
  ('Claude Littner Business School',      'school'),
  ('School of Human and Social Sciences', 'school'),
  ('Careers & Enterprise',                'service'),
  ('Students’ Union',                     'service'),
  ('Computing Society',                   'society'),
  ('Cyber Security Society',              'society'),
  ('Women in Tech Society',               'society'),
  ('Music Production Society',            'society')
on conflict (name) do nothing;
