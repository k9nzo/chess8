
-- Add email column to profiles for username-based login lookup
ALTER TABLE public.profiles ADD COLUMN email text;
