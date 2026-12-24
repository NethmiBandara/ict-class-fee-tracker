-- Students can save a school name on their class record.
-- Phone numbers stay in students.phone. More than one number is stored in that same field.
-- Attendance and payment rows are not changed.

alter table public.students
  add column if not exists school text;
