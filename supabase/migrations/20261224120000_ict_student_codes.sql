-- Rename existing IT login numbers to ICT with the same digits.
-- IT023 becomes ICT023. Attendance and payment rows are not changed.
-- Old IT numbers still match in the app after this rename.

update public.profiles
set student_code = 'ICT' || lpad(substring(student_code from 3), 3, '0')
where role = 'student'
  and student_code ~ '^IT[0-9]{1,4}$';
