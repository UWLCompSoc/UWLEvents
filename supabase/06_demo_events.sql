-- UWL Events v1: OPTIONAL sample events for demos. Skip this file for a real launch.
-- Dates are worked out from the day you run it, so the events are always upcoming.
-- Delete them later with:  delete from public.events where slug like 'demo-%';

with d as (
  select date_trunc('day', now() at time zone 'Europe/London') as today
),
h as (
  select name, id from public.hosts
),
rows (slug, title, type, host, cohost, start_off, hours, venue, mode, capacity, approval, uwl_auto, summary, about, agenda, speakers, skills) as (
  values
  ('demo-ai-chatbot', 'Build your first AI chatbot', 'workshop', 'School of Computing and Engineering', null,
   interval '9 days 14 hours', 3, 'Room 2.04, St Mary’s Road, Ealing', 'in_person', 40, false, false,
   'Go from zero to a working chatbot in three hours. No experience needed.',
   'A beginner-friendly, laptop-on workshop. Learn how large language models work at a high level, call a hosted AI model from a simple web page, and leave with a chatbot you built yourself.',
   '[{"time":"14:00","title":"How chatbots work"},{"time":"14:40","title":"Set up and first API call"},{"time":"15:30","title":"Break"},{"time":"15:45","title":"Build your bot"},{"time":"16:45","title":"Show and tell"}]',
   '[{"name":"Elena Petrova","role":"ML Engineer"}]', array['AI','Python']),

  ('demo-careers-fair', 'Tech & Digital Careers Fair', 'careers', 'Careers & Enterprise', null,
   interval '23 days 11 hours', 5, 'Atrium, St Mary’s Road, Ealing', 'in_person', 400, false, false,
   'Meet employers hiring for placements, internships and graduate roles.',
   'Employers from tech, media, finance and the public sector. Bring your CV. CV clinics run all afternoon.',
   '[{"time":"11:00","title":"Doors open"},{"time":"12:00","title":"CV clinic opens"},{"time":"13:00","title":"Panel: landing your first role"},{"time":"16:00","title":"Close"}]',
   '[]', array['Networking','Career readiness']),

  ('demo-women-in-tech', 'Women in Tech: Breaking In', 'talk', 'Women in Tech Society', 'School of Computing and Engineering',
   interval '37 days 18 hours', 2, 'Lecture theatre 1 and online', 'hybrid', 150, false, false,
   'An evening panel with women leading teams in engineering, design and data.',
   'Four speakers share how they got into tech, what they wish they had known, and how to stand out. Followed by networking and refreshments. Everyone is welcome.',
   '[{"time":"18:00","title":"Welcome"},{"time":"18:10","title":"Panel discussion"},{"time":"19:00","title":"Audience questions"},{"time":"19:20","title":"Networking"}]',
   '[]', array['Industry insight']),

  ('demo-hackathon', 'UWL Hackathon', 'hackathon', 'School of Computing and Engineering', 'Computing Society',
   interval '60 days 9 hours', 32, 'Main building, St Mary’s Road, Ealing', 'in_person', 250, true, true,
   'A weekend of building in teams, with mentors, food and prizes.',
   'Form a team, pick a challenge and build something real over a weekend, then show it to judges from industry and the university. Open to students from any university. UWL students get their ticket straight away; everyone else is confirmed by the organisers.',
   '[{"time":"Sat 09:00","title":"Doors open and check-in"},{"time":"Sat 10:00","title":"Opening"},{"time":"Sat 10:45","title":"Hacking begins"},{"time":"Sun 12:00","title":"Submissions close"},{"time":"Sun 13:00","title":"Expo and judging"},{"time":"Sun 16:00","title":"Awards"}]',
   '[]', array['Teamwork','Prototyping','Pitching']),

  ('demo-ctf', 'Cyber Security Capture the Flag', 'competition', 'Cyber Security Society', null,
   interval '74 days 10 hours', 8, 'Online, with a watch party in Room 2.04', 'online', 300, false, false,
   'Eight hours of puzzles in web security, cryptography and forensics.',
   'Teams solve security challenges for points. Beginner-friendly challenges unlock first.',
   '[{"time":"10:00","title":"Challenges open"},{"time":"14:00","title":"Hint drop"},{"time":"18:00","title":"Scoreboard freezes"}]',
   '[]', array['Security','Problem solving']),

  ('demo-code-social', 'End of term code social', 'social', 'Students’ Union', 'Computing Society',
   interval '5 days 18 hours', 3, 'Students’ Union bar', 'in_person', 120, false, false,
   'Pizza, games and meeting the tech societies.',
   'A relaxed social for anyone into tech, games or making things.',
   '[]', '[]', array['Networking']),

  ('demo-git-workshop', 'Intro to Git and GitHub', 'workshop', 'School of Computing and Engineering', null,
   interval '-12 days 14 hours', 2, 'Room 2.04, St Mary’s Road, Ealing', 'in_person', 40, false, false,
   'Version control without the fear.',
   'Commits, branches, pull requests and how to work as a team on code.',
   '[]', '[]', array['Version control','Collaboration'])
)
insert into public.events
  (slug, title, type, host_id, cohost_id, starts_at, ends_at, venue, mode, capacity,
   requires_approval, auto_approve_uwl, status, summary, about, agenda, speakers, skills)
select r.slug, r.title, r.type::public.event_type,
       (select id from h where h.name = r.host),
       (select id from h where h.name = r.cohost),
       (d.today + r.start_off) at time zone 'Europe/London',
       (d.today + r.start_off + make_interval(hours => r.hours)) at time zone 'Europe/London',
       r.venue, r.mode::public.event_mode, r.capacity, r.approval, r.uwl_auto, 'published',
       r.summary, r.about, r.agenda::jsonb, r.speakers::jsonb, r.skills
from rows r cross join d
on conflict (slug) do nothing;
