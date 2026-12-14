-- Perbaiki logika pencatatan iuran anggota dan data transaksi yang sudah ada.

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

-- Koreksi transaksi iuran yang terhubung dengan dues_payments.
-- Data pada tabel iuran adalah sumber paling akurat untuk tahun dan bulan.
update public.transactions as t
set transaction_date = make_date(dp.year, dp.month, 1)
from public.dues_payments as dp
where dp.transaction_id = t.id
  and t.category = 'MEMBER_DUES'
  and dp.year between 1900 and 9999
  and dp.month between 1 and 12
  and t.transaction_date is distinct from make_date(dp.year, dp.month, 1);

-- Cadangan koreksi untuk transaksi iuran lama yang tidak memiliki relasi payment,
-- dengan mengambil tahun dan bulan dari judul "Iuran Kas [Bulan] [Tahun] - ...".
with parsed as (
  select
    t.id,
    case matched[1]
      when 'januari' then 1
      when 'februari' then 2
      when 'maret' then 3
      when 'april' then 4
      when 'mei' then 5
      when 'juni' then 6
      when 'juli' then 7
      when 'agustus' then 8
      when 'september' then 9
      when 'oktober' then 10
      when 'november' then 11
      when 'desember' then 12
    end as month_number,
    matched[2]::int as title_year
  from public.transactions as t
  cross join lateral (
    select regexp_match(
      lower(t.title),
      'iuran kas[[:space:]]+([a-z]+)[[:space:]]+([0-9]{4})[[:space:]]*-'
    ) as matched
  ) as match_data
  where t.category = 'MEMBER_DUES'
    and match_data.matched is not null
)
update public.transactions as t
set transaction_date = make_date(parsed.title_year, parsed.month_number, 1)
from parsed
where t.id = parsed.id
  and parsed.title_year between 1900 and 9999
  and parsed.month_number between 1 and 12
  and t.transaction_date is distinct from
      make_date(parsed.title_year, parsed.month_number, 1);
