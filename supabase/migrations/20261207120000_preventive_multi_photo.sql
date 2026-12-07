-- Preventive: satu aset boleh punya lebih dari satu foto per periode (maks 10).
-- Foto lama menjadi foto ke-1 (photo_index = 1) dan public_id-nya tidak berubah. Foto ke-N (N > 1) memakai
-- akhiran "_N" pada public_id. Kode lama tetap jalan: record_preventive_photo menerima 4 argumen lama
-- (p_index bawaan 1). Hak EXECUTE record_preventive_photo tetap hanya untuk service_role.

alter table public.preventive_photo_log
  add column if not exists photo_index smallint not null default 1;

alter table public.preventive_photo_log
  add constraint preventive_photo_log_photo_index_check check (photo_index between 1 and 10);

alter table public.preventive_photo_log drop constraint preventive_photo_log_pkey;
alter table public.preventive_photo_log
  add constraint preventive_photo_log_pkey primary key (period, equipment_number, period_key, photo_index);

create or replace function public.preventive_public_id(p_period text, p_equipment text, p_key date, p_index integer)
 returns text
 language sql
 stable
 set search_path to 'public'
as $function$
  select 'PRIMA/PREVENTIVE/MAINTENANCE/' || p_period || '/' || a.asset_type || '/' || a.equipment_number || '_' || to_char(p_key, 'YYYYMMDD')
         || case when p_index > 1 then '_' || p_index else '' end
  from public.prima_assets a where a.equipment_number = p_equipment and a.active
$function$;

drop function public.record_preventive_photo(text, text, bigint, text);

create function public.record_preventive_photo(p_period text, p_equipment text, p_version bigint, p_secure_url text, p_index integer default 1)
 returns preventive_photo_log
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  c_cloud constant text := 'wha6e7fj';
  v_key date; v_pid text; v_prefix text; v_row public.preventive_photo_log;
begin
  if p_period is null or p_period not in ('DAILY','WEEKLY','MONTHLY') then
    raise exception 'periode tidak valid' using errcode = '22023';
  end if;
  if p_index is null or p_index < 1 or p_index > 10 then
    raise exception 'nomor foto tidak valid' using errcode = '22023';
  end if;
  v_key := public.preventive_period_key(p_period);
  v_pid := public.preventive_public_id(p_period, p_equipment, v_key, p_index);
  if v_pid is null then
    raise exception 'aset tidak dikenal atau nonaktif' using errcode = 'P0002';
  end if;
  if p_version is null or abs(p_version - extract(epoch from now())::bigint) > 900 then
    raise exception 'versi unggahan tidak wajar' using errcode = '22023';
  end if;
  v_prefix := 'https://res.cloudinary.com/' || c_cloud || '/image/upload/v' || p_version || '/' || replace(v_pid, ' ', '%20') || '.';
  if p_secure_url is null or left(p_secure_url, length(v_prefix)) <> v_prefix
     or substr(p_secure_url, length(v_prefix) + 1) !~ '^[a-z0-9]{2,5}$' then
    raise exception 'url foto tidak sesuai' using errcode = '22023';
  end if;

  insert into public.preventive_photo_log as l (period, equipment_number, period_key, photo_index, public_id, secure_url, cloudinary_version)
  values (p_period, p_equipment, v_key, p_index, v_pid, p_secure_url, p_version)
  on conflict (period, equipment_number, period_key, photo_index) do update
    set public_id = excluded.public_id, secure_url = excluded.secure_url,
        cloudinary_version = excluded.cloudinary_version, uploaded_at = now()
    where l.cloudinary_version <= excluded.cloudinary_version
  returning * into v_row;

  if v_row.equipment_number is null then
    select * into v_row from public.preventive_photo_log
     where period = p_period and equipment_number = p_equipment and period_key = v_key and photo_index = p_index;
  end if;
  return v_row;
end $function$;

revoke all on function public.record_preventive_photo(text, text, bigint, text, integer) from public, anon, authenticated;
grant execute on function public.record_preventive_photo(text, text, bigint, text, integer) to service_role;
