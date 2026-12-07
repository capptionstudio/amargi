-- =====================================================================
-- AMARGI · esquema completo
-- Correr UNA vez en Supabase > SQL Editor > New query > Run.
-- =====================================================================
create extension if not exists pgcrypto;

-- Los dos usuarios de la app (se cargan al final, ver README)
create table if not exists public.perfiles (
  id uuid primary key references auth.users on delete cascade,
  rol text not null check (rol in ('ella','marcos')),
  nombre text
);

-- ¿El usuario logueado es uno de los dos?
create or replace function public.es_pareja() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid())
$$;
create or replace function public.mi_rol() returns text
language sql stable security definer set search_path = public as $$
  select rol from public.perfiles where id = auth.uid()
$$;
grant execute on function public.es_pareja() to authenticated;
grant execute on function public.mi_rol() to authenticated;

create table if not exists public.cajitas (
  id uuid primary key default gen_random_uuid(),
  orden double precision not null default extract(epoch from now()),
  tipo text not null check (tipo in ('carta','recuerdo','vale','audio','pista')),
  titulo text not null default '',
  texto text not null default '',
  x int, y int, lat double precision, lng double precision,
  audio_path text,
  usada boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.aperturas (
  fecha date primary key,
  cajita jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists public.especiales (
  id uuid primary key default gen_random_uuid(),
  md text not null check (md ~ '^[0-9]{2}-[0-9]{2}$'),
  titulo text not null,
  texto text not null default ''
);
create table if not exists public.lugares (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  nota text not null default '',
  x int, y int, lat double precision, lng double precision,
  fecha date not null default current_date,
  foto_path text,
  cajita_id uuid,
  created_at timestamptz not null default now()
);
create table if not exists public.salidas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  texto text not null default '',
  x int, y int, lat double precision, lng double precision,
  pistas jsonb not null default '[]',
  mostradas int not null default 0,
  revelada boolean not null default false,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.guardia (
  id uuid primary key default gen_random_uuid(),
  texto text not null,
  desbloqueo timestamptz not null,
  created_at timestamptz not null default now()
);
create table if not exists public.vales (
  id uuid primary key default gen_random_uuid(),
  para text not null check (para in ('ella','marcos')),
  titulo text not null,
  texto text not null default '',
  usado boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.avisos (
  id uuid primary key default gen_random_uuid(),
  para text not null check (para in ('ella','marcos')),
  texto text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.turnos (
  n bigint generated always as identity (start with 127) primary key,
  servicio int not null,
  fecha date not null,
  franja text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','confirmado','propuesto')),
  prop_fecha date,
  prop_franja text,
  created_at timestamptz not null default now()
);
create table if not exists public.grilla (
  fecha date primary key,
  tipo text not null check (tipo in ('D','N','F'))
);
create table if not exists public.config (
  clave text primary key,
  valor jsonb not null
);

-- Seguridad: solo los dos usuarios de la app leen y escriben
do $$
declare t text;
begin
  foreach t in array array['cajitas','aperturas','especiales','lugares','salidas','vales','avisos','turnos','grilla','config'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists pareja_todo on public.%I', t);
    execute format('create policy pareja_todo on public.%I for all to authenticated using (public.es_pareja()) with check (public.es_pareja())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Guardia: ella solo ve los mensajes que ya se abrieron (07:00)
alter table public.guardia enable row level security;
drop policy if exists guardia_leer on public.guardia;
drop policy if exists guardia_escribir on public.guardia;
create policy guardia_leer on public.guardia for select to authenticated
  using (public.mi_rol() = 'marcos' or (public.es_pareja() and desbloqueo <= now()));
create policy guardia_escribir on public.guardia for all to authenticated
  using (public.mi_rol() = 'marcos') with check (public.mi_rol() = 'marcos');
grant select, insert, update, delete on public.guardia to authenticated;

alter table public.perfiles enable row level security;
drop policy if exists perfiles_leer on public.perfiles;
create policy perfiles_leer on public.perfiles for select to authenticated using (public.es_pareja());
grant select on public.perfiles to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Tiempo real: lo que hace uno le aparece al otro al instante
do $$
declare t text;
begin
  foreach t in array array['cajitas','aperturas','especiales','lugares','salidas','guardia','vales','avisos','turnos','grilla','config'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- Fotos y audios (privados, solo para los dos)
insert into storage.buckets (id, name, public) values ('medios', 'medios', false)
on conflict (id) do nothing;
drop policy if exists medios_pareja on storage.objects;
create policy medios_pareja on storage.objects for all to authenticated
  using (bucket_id = 'medios' and public.es_pareja())
  with check (bucket_id = 'medios' and public.es_pareja());

-- =====================================================================
-- Contenido de ejemplo (se edita y se borra desde el Panel de Marcos)
-- =====================================================================
insert into public.config (clave, valor) values
  ('comidas', '["Pizza","Sushi","Milanesas","Empanadas","Hamburguesas","Pastas","Asado","Cocina Marcos"]'),
  ('sin_ganas', '[]'), ('golpes', '{}'), ('humor', '0'), ('record_aplasta', '0')
on conflict (clave) do nothing;

insert into public.especiales (md, titulo, texto) values
  ('11-24', 'Feliz aniversario', 'Un año más eligiéndonos, aunque estemos cansados. Este lo festejamos bien.'),
  ('02-14', 'San Valentín', 'No creo mucho en esta fecha, pero en vos sí.');

insert into public.salidas (titulo, texto, x, y, pistas) values
  ('La revancha', 'Nuestro aniversario 2.0: un lugar tranquilo, sin alarma, con algo abrigado para la noche y la comida de nuestra primera cita. Ya está reservado. Vos solo vení.', 248, 120,
   '["Ese día no se pone alarma. Ni la tuya ni la mía.","Llevá algo abrigado para la noche.","Hay algo que comimos en nuestra primera cita.","Vamos a ver el atardecer, pero no te digo desde dónde.","Está más cerca de lo que pensás."]');

insert into public.cajitas (orden, tipo, titulo, texto, x, y) values
  (1,'carta','Para empezar','El aniversario no salió como queríamos, y está bien. Esto es para que cada día tengas algo chiquito mío. Una cajita por día, para siempre. Si un día me quedo sin ideas, te toca un recuerdo al azar.',null,null),
  (2,'recuerdo','Donde nos conocimos','Me acuerdo de lo que tenías puesto. Vos seguro no te acordás de lo que tenía puesto yo, y está perfecto.',92,300),
  (3,'vale','Hoy cocino yo','Vos elegís el menú. Yo me encargo de todo, platos incluidos.',null,null),
  (4,'pista','Pista','',null,null),
  (5,'recuerdo','La primera cita','Estaba más nervioso de lo que se notaba. Creo.',168,228),
  (6,'vale','Masajes sin pedirlo','Canjealo cuando la espalda te pase factura. Sin límite de minutos.',null,null),
  (7,'pista','Pista','',null,null),
  (8,'carta','Tres cosas que hiciste esta semana','Que nadie te dijo que hiciste bien. Yo sí las vi: aguantaste, te reíste igual, y me cuidaste aunque estabas cansada.',null,null),
  (9,'recuerdo','Donde nos reímos hasta llorar','Todavía no sé de qué nos reíamos. Solo sé que no podíamos parar.',282,330),
  (10,'vale','Te cubro una obligación','Un trámite, un mandado, una llamada que no tenés ganas de hacer. Es mía.',null,null),
  (11,'pista','Pista','',null,null),
  (12,'recuerdo','El banco de la plaza','Nuestro lugar para no hacer nada.',118,150),
  (13,'vale','Desayuno en la cama','Con medialunas. No se discute.',null,null),
  (14,'pista','Pista','',null,null),
  (15,'carta','Si estás cansada hoy','No tenés que rendir acá. Esta cajita no te pide nada.',null,null),
  (16,'pista','Pista','',null,null);

-- Grilla de diciembre 2026 (después se edita desde la app)
insert into public.grilla (fecha, tipo)
select ('2026-12-01'::date + i), substr('NNFDDDDDFDFNNNFFDDFD', i + 1, 1)
from generate_series(0, 19) as i
on conflict (fecha) do nothing;
