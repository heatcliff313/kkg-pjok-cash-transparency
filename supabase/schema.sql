create extension if not exists pgcrypto;

create table if not exists public.settings (
  id int primary key default 1
    constraint settings_singleton check (id = 1),
  monthly_fee_amount int not null default 10000
    constraint settings_monthly_fee_positive check (monthly_fee_amount >= 0),
  organization_name text not null default 'KKG PJOK Denpasar Timur',
  updated_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  school_name text not null,
  status text not null default 'ACTIVE'
    constraint members_status_check check (status in ('ACTIVE', 'INACTIVE')),
  joined_year int not null,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null
    constraint transactions_type_check check (type in ('INCOME', 'EXPENSE')),
  category text not null
    constraint transactions_category_check check (
      category in ('MEMBER_DUES', 'OTHER_INCOME', 'ACTIVITY_EXPENSE')
    ),
  title text not null,
  description text,
  amount int not null
    constraint transactions_amount_positive check (amount >= 0),
  transaction_date date not null,
  proof_image_url text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.dues_payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete restrict,
  year int not null,
  month int not null
    constraint dues_payments_month_check check (month between 1 and 12),
  amount_paid int not null
    constraint dues_payments_amount_positive check (amount_paid >= 0),
  paid_at timestamptz not null default now(),
  transaction_id uuid references public.transactions(id) on delete cascade,
  constraint dues_payments_member_year_month_unique
    unique (member_id, year, month)
);

alter table public.settings enable row level security;
alter table public.members enable row level security;
alter table public.transactions enable row level security;
alter table public.dues_payments enable row level security;

drop policy if exists "settings public read" on public.settings;
create policy "settings public read"
  on public.settings for select
  to anon, authenticated
  using (true);

drop policy if exists "settings admin insert" on public.settings;
create policy "settings admin insert"
  on public.settings for insert
  to authenticated
  with check (auth.role() = 'authenticated');

drop policy if exists "settings admin update" on public.settings;
create policy "settings admin update"
  on public.settings for update
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "settings admin delete" on public.settings;
create policy "settings admin delete"
  on public.settings for delete
  to authenticated
  using (auth.role() = 'authenticated');

drop policy if exists "members public read" on public.members;
create policy "members public read"
  on public.members for select
  to anon, authenticated
  using (true);

drop policy if exists "members admin insert" on public.members;
create policy "members admin insert"
  on public.members for insert
  to authenticated
  with check (auth.role() = 'authenticated');

drop policy if exists "members admin update" on public.members;
create policy "members admin update"
  on public.members for update
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "members admin delete" on public.members;
create policy "members admin delete"
  on public.members for delete
  to authenticated
  using (auth.role() = 'authenticated');

drop policy if exists "transactions public read" on public.transactions;
create policy "transactions public read"
  on public.transactions for select
  to anon, authenticated
  using (true);

drop policy if exists "transactions admin insert" on public.transactions;
create policy "transactions admin insert"
  on public.transactions for insert
  to authenticated
  with check (auth.role() = 'authenticated');

drop policy if exists "transactions admin update" on public.transactions;
create policy "transactions admin update"
  on public.transactions for update
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "transactions admin delete" on public.transactions;
create policy "transactions admin delete"
  on public.transactions for delete
  to authenticated
  using (auth.role() = 'authenticated');

drop policy if exists "dues payments public read" on public.dues_payments;
create policy "dues payments public read"
  on public.dues_payments for select
  to anon, authenticated
  using (true);

drop policy if exists "dues payments admin insert" on public.dues_payments;
create policy "dues payments admin insert"
  on public.dues_payments for insert
  to authenticated
  with check (auth.role() = 'authenticated');

drop policy if exists "dues payments admin update" on public.dues_payments;
create policy "dues payments admin update"
  on public.dues_payments for update
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "dues payments admin delete" on public.dues_payments;
create policy "dues payments admin delete"
  on public.dues_payments for delete
  to authenticated
  using (auth.role() = 'authenticated');

grant usage on schema public to anon, authenticated;
grant select on table
  public.settings,
  public.members,
  public.transactions,
  public.dues_payments
to anon, authenticated;
grant insert, update, delete on table
  public.settings,
  public.members,
  public.transactions,
  public.dues_payments
to authenticated;

create or replace function public.toggle_member_dues(
  p_member_id uuid,
  p_year int,
  p_month int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_payment record;
  fee_amount int;
  member_name text;
  month_name text;
  new_transaction_id uuid;
begin
  if auth.role() is distinct from 'authenticated' then
    raise exception 'Akses ditolak. Login Admin diperlukan.';
  end if;

  if p_year < 1900 or p_year > 9999 then
    raise exception 'Tahun tidak valid.';
  end if;

  if p_month < 1 or p_month > 12 then
    raise exception 'Bulan tidak valid.';
  end if;

  select m.full_name
  into member_name
  from public.members m
  where m.id = p_member_id
  for update;

  if member_name is null then
    raise exception 'Anggota tidak ditemukan.';
  end if;

  select dp.*
  into existing_payment
  from public.dues_payments dp
  where dp.member_id = p_member_id
    and dp.year = p_year
    and dp.month = p_month;

  if found then
    if existing_payment.transaction_id is not null then
      delete from public.transactions
      where id = existing_payment.transaction_id;
    else
      delete from public.dues_payments
      where id = existing_payment.id;
    end if;

    return jsonb_build_object('status', 'UNCHECKED');
  end if;

  select s.monthly_fee_amount
  into fee_amount
  from public.settings s
  where s.id = 1;

  if fee_amount is null then
    fee_amount := 25000;
  end if;

  month_name := case p_month
    when 1 then 'Januari'
    when 2 then 'Februari'
    when 3 then 'Maret'
    when 4 then 'April'
    when 5 then 'Mei'
    when 6 then 'Juni'
    when 7 then 'Juli'
    when 8 then 'Agustus'
    when 9 then 'September'
    when 10 then 'Oktober'
    when 11 then 'November'
    when 12 then 'Desember'
  end;

  insert into public.transactions (
    type,
    category,
    title,
    description,
    amount,
    transaction_date,
    created_by
  )
  values (
    'INCOME',
    'MEMBER_DUES',
    'Iuran Kas ' || month_name || ' ' || p_year || ' - ' || member_name,
    'Iuran bulanan anggota KKG PJOK',
    fee_amount,
    make_date(p_year, p_month, 1),
    auth.uid()
  )
  returning id into new_transaction_id;

  insert into public.dues_payments (
    member_id,
    year,
    month,
    amount_paid,
    paid_at,
    transaction_id
  )
  values (
    p_member_id,
    p_year,
    p_month,
    fee_amount,
    now(),
    new_transaction_id
  );

  return jsonb_build_object(
    'status', 'CHECKED',
    'transaction_id', new_transaction_id
  );
end;
$$;

grant execute on function public.toggle_member_dues(uuid, int, int) to authenticated;
revoke execute on function public.toggle_member_dues(uuid, int, int) from anon;

insert into storage.buckets (id, name, public)
values ('transaction-proofs', 'transaction-proofs', true)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public;

drop policy if exists "transaction proofs public read" on storage.objects;
create policy "transaction proofs public read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'transaction-proofs');

drop policy if exists "transaction proofs admin insert" on storage.objects;
create policy "transaction proofs admin insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'transaction-proofs'
    and auth.role() = 'authenticated'
  );

drop policy if exists "transaction proofs admin update" on storage.objects;
create policy "transaction proofs admin update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'transaction-proofs'
    and auth.role() = 'authenticated'
  )
  with check (
    bucket_id = 'transaction-proofs'
    and auth.role() = 'authenticated'
  );

drop policy if exists "transaction proofs admin delete" on storage.objects;
create policy "transaction proofs admin delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'transaction-proofs'
    and auth.role() = 'authenticated'
  );

insert into public.settings (
  id,
  monthly_fee_amount,
  organization_name,
  updated_at
)
values (
  1,
  25000,
  'KKG PJOK Denpasar Timur',
  now()
)
on conflict (id) do update set
  monthly_fee_amount = excluded.monthly_fee_amount,
  organization_name = excluded.organization_name,
  updated_at = excluded.updated_at;

insert into public.members (full_name, school_name, status, joined_year)
select seed.full_name, seed.school_name, seed.status, seed.joined_year
from (
  values
    ('I Wayan Adi Saputra, S.Pd.', 'SD Negeri 1 Kesiman', 'ACTIVE', 2022),
    ('Ni Kadek Ayu Purnami, S.Pd.', 'SD Negeri 2 Kesiman', 'ACTIVE', 2021),
    ('I Made Arimbawa, S.Pd.', 'SD Negeri 1 Sumerta', 'ACTIVE', 2023),
    ('Ni Luh Putu Sari Dewi, S.Pd.', 'SD Negeri 2 Penatih', 'ACTIVE', 2022),
    ('I Komang Eka Prasetya, S.Pd.', 'SD Negeri 3 Kesiman', 'ACTIVE', 2024),
    ('Ni Putu Ayu Maharani, S.Pd.', 'SD Negeri 4 Penatih', 'ACTIVE', 2023)
) as seed(full_name, school_name, status, joined_year)
where not exists (
  select 1
  from public.members m
  where m.full_name = seed.full_name
);

insert into public.transactions (
  type,
  category,
  title,
  description,
  amount,
  transaction_date
)
select seed.type, seed.category, seed.title, seed.description, seed.amount,
       seed.transaction_date
from (
  values
  (
    'INCOME',
    'OTHER_INCOME',
    'Saldo Awal Kas KKG',
    'Saldo kas awal periode kegiatan KKG PJOK Denpasar Timur',
    500000,
    current_date
  ),
  (
    'EXPENSE',
    'ACTIVITY_EXPENSE',
    'Perlengkapan Workshop PJOK',
    'Pembelian alat bantu kegiatan workshop guru PJOK',
    125000,
    current_date
  ),
  (
    'INCOME',
    'OTHER_INCOME',
    'Sumbangan Kegiatan Refresing',
    'Penerimaan dana dukungan kegiatan refresing guru PJOK',
    300000,
    current_date
  )
) as seed(type, category, title, description, amount, transaction_date)
where not exists (
  select 1
  from public.transactions t
  where t.title = seed.title
);
