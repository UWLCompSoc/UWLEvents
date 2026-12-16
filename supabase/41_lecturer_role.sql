-- 41: a read-only Studio role for lecturers.
-- A new enum value can't be used in the same transaction that adds it, so this runs on its own,
-- before 42_studio_roles.sql. Safe to run more than once.

alter type public.member_role add value if not exists 'lecturer';
