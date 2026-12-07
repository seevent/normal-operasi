-- Group asset Preventive (Access Control System: Terminal D/E/F, Breakdown & Lift, dan group lain yang ditambah di tab Data).
--
-- Sebelumnya group dibaca dari nama aset lewat pola di kode. Sekarang group = data:
--   preventive_groups          : daftar group (nama, urutan tampil, gambar QR group di Cloudinary, isi QR).
--   prima_assets.group_id      : aset anggota group (satu aset paling banyak satu group; hapus group -> aset lepas).
--   preventive_group_photo_log : foto Preventive PER GROUP per periode (maks 10), terpisah dari foto per peralatan,
--                                sehingga jumlah "tersimpan" per peralatan tidak berubah.
-- Foto group baru boleh dicatat bila group sudah punya QR (qr_public_id terisi); dijaga di database oleh
-- record_preventive_group_photo, bukan hanya di UI.
--
-- Hak akses mengikuti prima_assets: semua orang membaca; hanya pengguna login yang mengubah group.
-- Pencatatan foto group hanya lewat server (service_role), seperti preventive_photo_log.

create table public.preventive_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order integer not null default 0,
  qr_public_id text,
  qr_target text,
  created_at timestamptz not null default now(),
  constraint preventive_groups_name_check check (char_length(btrim(name)) between 1 and 80),
  constraint preventive_groups_qr_public_id_check check (qr_public_id is null or qr_public_id like 'PRIMA/QR CODE/GROUP ASSET/%'),
  constraint preventive_groups_qr_target_check check (qr_target is null or qr_target ~ '^https?://\S+$')
);

create unique index preventive_groups_name_key on public.preventive_groups (upper(btrim(name)));
create unique index preventive_groups_qr_target_key on public.preventive_groups (qr_target);
create unique index preventive_groups_qr_public_id_key on public.preventive_groups (qr_public_id);

alter table public.preventive_groups enable row level security;
create policy preventive_groups_select on public.preventive_groups for select to anon, authenticated using (true);
create policy preventive_groups_insert on public.preventive_groups for insert to authenticated with check (true);
create policy preventive_groups_update on public.preventive_groups for update to authenticated using (true) with check (true);
create policy preventive_groups_delete on public.preventive_groups for delete to authenticated using (true);

grant select on public.preventive_groups to anon, authenticated;
grant insert (name, sort_order, qr_public_id, qr_target), update (name, sort_order, qr_public_id, qr_target), delete
  on public.preventive_groups to authenticated;
grant all on public.preventive_groups to service_role;

-- Keanggotaan group. prima_assets memakai hak per kolom, jadi kolom baru harus diberi hak baca eksplisit
-- (tanpa ini seluruh daftar peralatan di tab Preventive gagal dimuat).
alter table public.prima_assets
  add column if not exists group_id uuid references public.preventive_groups (id) on delete set null;
create index if not exists prima_assets_group_id_idx on public.prima_assets (group_id);
grant select (group_id) on public.prima_assets to anon, authenticated;
grant insert (group_id), update (group_id) on public.prima_assets to authenticated;

-- Log foto per group.
create table public.preventive_group_photo_log (
  period text not null,
  group_id uuid not null references public.preventive_groups (id) on delete cascade,
  period_key date not null,
  photo_index smallint not null default 1,
  public_id text not null,
  secure_url text not null,
  cloudinary_version bigint not null,
  uploaded_at timestamptz not null default now(),
  constraint preventive_group_photo_log_pkey primary key (period, group_id, period_key, photo_index),
  constraint preventive_group_photo_log_period_check check (period in ('DAILY', 'WEEKLY', 'MONTHLY')),
  constraint preventive_group_photo_log_photo_index_check check (photo_index between 1 and 10)
);

alter table public.preventive_group_photo_log enable row level security;
create policy preventive_group_photo_log_select on public.preventive_group_photo_log for select to anon, authenticated using (true);
grant select on public.preventive_group_photo_log to anon, authenticated;
grant all on public.preventive_group_photo_log to service_role;

-- Nama berkas foto group; harus sama dengan buildGroupPublicId() di src/lib/utils/preventiveGroups.ts.
create or replace function public.preventive_group_public_id(p_period text, p_group uuid, p_key date, p_index integer)
 returns text
 language sql
 stable
 set search_path to 'public'
as $function$
  select 'PRIMA/PREVENTIVE/MAINTENANCE/' || p_period || '/GROUP ASSET/' || g.id::text || '_' || to_char(p_key, 'YYYYMMDD')
         || case when p_index > 1 then '_' || p_index else '' end
  from public.preventive_groups g where g.id = p_group and g.qr_public_id is not null
$function$;

create or replace function public.record_preventive_group_photo(p_period text, p_group uuid, p_version bigint, p_secure_url text, p_index integer default 1)
 returns preventive_group_photo_log
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  c_cloud constant text := 'wha6e7fj';
  v_key date; v_pid text; v_prefix text; v_row public.preventive_group_photo_log;
begin
  if p_period is null or p_period not in ('DAILY','WEEKLY','MONTHLY') then
    raise exception 'periode tidak valid' using errcode = '22023';
  end if;
  if p_index is null or p_index < 1 or p_index > 10 then
    raise exception 'nomor foto tidak valid' using errcode = '22023';
  end if;
  v_key := public.preventive_period_key(p_period);
  v_pid := public.preventive_group_public_id(p_period, p_group, v_key, p_index);
  if v_pid is null then
    raise exception 'group tidak dikenal atau belum punya QR code' using errcode = 'P0002';
  end if;
  if p_version is null or abs(p_version - extract(epoch from now())::bigint) > 900 then
    raise exception 'versi unggahan tidak wajar' using errcode = '22023';
  end if;
  v_prefix := 'https://res.cloudinary.com/' || c_cloud || '/image/upload/v' || p_version || '/' || replace(v_pid, ' ', '%20') || '.';
  if p_secure_url is null or left(p_secure_url, length(v_prefix)) <> v_prefix
     or substr(p_secure_url, length(v_prefix) + 1) !~ '^[a-z0-9]{2,5}$' then
    raise exception 'url foto tidak sesuai' using errcode = '22023';
  end if;

  insert into public.preventive_group_photo_log as l (period, group_id, period_key, photo_index, public_id, secure_url, cloudinary_version)
  values (p_period, p_group, v_key, p_index, v_pid, p_secure_url, p_version)
  on conflict (period, group_id, period_key, photo_index) do update
    set public_id = excluded.public_id, secure_url = excluded.secure_url,
        cloudinary_version = excluded.cloudinary_version, uploaded_at = now()
    where l.cloudinary_version <= excluded.cloudinary_version
  returning * into v_row;

  if v_row.group_id is null then
    select * into v_row from public.preventive_group_photo_log
     where period = p_period and group_id = p_group and period_key = v_key and photo_index = p_index;
  end if;
  return v_row;
end $function$;

revoke all on function public.record_preventive_group_photo(text, uuid, bigint, text, integer) from public, anon, authenticated;
grant execute on function public.record_preventive_group_photo(text, uuid, bigint, text, integer) to service_role;

-- Data awal: 4 group OPTIMA beserta gambar QR yang sudah ada di Cloudinary, dan keanggotaan sesuai pola nama
-- yang dipakai sebelumnya (diperiksa pada 62 aset Access Control System: semuanya masuk tepat satu group).
insert into public.preventive_groups (name, sort_order, qr_public_id) values
  ('ACCESS CONTROL SYSTEM TERMINAL D', 1, 'PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_TERMINAL_D'),
  ('ACCESS CONTROL SYSTEM TERMINAL E', 2, 'PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_TERMINAL_E'),
  ('ACCESS CONTROL SYSTEM TERMINAL F', 3, 'PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_TERMINAL_F'),
  ('ACCESS CONTROL SYSTEM BREAKDOWN & LIFT', 4, 'PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_BREAKDOWN_DAN_LIFT');

update public.prima_assets a
   set group_id = g.id
  from public.preventive_groups g
 where a.asset_type = 'ACCESS CONTROL SYSTEM'
   and g.name = case
     when a.name ~* '\m(Avio|Rampout|BL|Arrival)\s+[DEF][0-9]+\s*$'
       then 'ACCESS CONTROL SYSTEM TERMINAL ' || upper((regexp_match(a.name, '\m(?:Avio|Rampout|BL|Arrival)\s+([DEF])[0-9]+\s*$', 'i'))[1])
     when a.name ~* '\m(Breakdown|Lift\s+(Difable|Barang)|HBSCP\s+Umrah|Ruang\s+Monitoring)\M'
       then 'ACCESS CONTROL SYSTEM BREAKDOWN & LIFT'
   end;
