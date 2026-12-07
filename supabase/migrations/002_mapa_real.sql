-- AMARGI · mapa real (MapTiler)
-- Correr una vez en Supabase > SQL Editor.
alter table public.lugares alter column x drop not null, alter column y drop not null;
alter table public.salidas alter column x drop not null, alter column y drop not null;
alter table public.salidas add column if not exists lat double precision, add column if not exists lng double precision;
