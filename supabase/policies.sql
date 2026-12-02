begin;

grant usage on schema public to anon, authenticated;

alter table public.settings enable row level security;
alter table public.members enable row level security;
alter table public.transactions enable row level security;
alter table public.dues_payments enable row level security;

drop policy if exists "settings public read" on public.settings;
create policy "settings public read"
  on public.settings for select
  to anon, authenticated
  using (true);

drop policy if exists "members public read" on public.members;
create policy "members public read"
  on public.members for select
  to anon, authenticated
  using (true);

drop policy if exists "transactions public read" on public.transactions;
create policy "transactions public read"
  on public.transactions for select
  to anon, authenticated
  using (true);

drop policy if exists "dues payments public read" on public.dues_payments;
create policy "dues payments public read"
  on public.dues_payments for select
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

commit;
