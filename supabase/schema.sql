-- Pulsa 2.0 no Supabase (uso pessoal) — rode no SQL Editor do seu projeto.
-- Uma linha por usuário: guarda o JSON completo do estado do app.
create table if not exists public.pulsa_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  device_id text not null default '',
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.pulsa_state enable row level security;

-- Cada pessoa lê e escreve apenas a própria linha.
drop policy if exists "pulsa_state dono le" on public.pulsa_state;
drop policy if exists "pulsa_state dono escreve" on public.pulsa_state;
create policy "pulsa_state dono le" on public.pulsa_state
  for select using (auth.uid() = user_id);
create policy "pulsa_state dono escreve" on public.pulsa_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
