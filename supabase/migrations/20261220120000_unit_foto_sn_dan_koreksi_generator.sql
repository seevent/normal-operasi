-- Data › Unit Peralatan: foto label S/N unit X-Ray, dan koreksi S/N/foto generator yang sedang terpasang.
--
-- * unit_peralatan.foto_sn_url: foto label serial number unit (opsional; form menampilkannya untuk X-Ray).
-- * generator_unit.riwayat_koreksi: jejak koreksi. Setiap koreksi menambah satu entri
--   {pada, oleh, sn_lama, foto_lama, sn_baru, foto_baru}; nilai lama tidak hilang.
-- * koreksi_generator(): hanya akun login, hanya baris yang masih terpasang (dilepas_pada is null).
--   Ini koreksi data (salah ketik S/N, foto kurang jelas), BUKAN penggantian generator: penggantian
--   tetap lewat ganti_generator() dari tab Perbaikan / Kegiatan agar riwayat lepas-pasang tercatat.
-- * Foto baru (foto_sn_url) dan foto generator lama di riwayat_koreksi ikut dihitung "masih dipakai"
--   di referenced_media_urls() dan preview_report_range().

-- 1. Foto S/N unit -----------------------------------------------------------------------------------
alter table public.unit_peralatan add column if not exists foto_sn_url text;
alter table public.unit_peralatan drop constraint if exists unit_peralatan_foto_sn_url_https;
alter table public.unit_peralatan add constraint unit_peralatan_foto_sn_url_https
  check (foto_sn_url is null or foto_sn_url ~ '^https://');

-- 2. Jejak koreksi generator ------------------------------------------------------------------------
alter table public.generator_unit add column if not exists riwayat_koreksi jsonb not null default '[]'::jsonb;
alter table public.generator_unit drop constraint if exists generator_unit_riwayat_koreksi_array;
alter table public.generator_unit add constraint generator_unit_riwayat_koreksi_array
  check (jsonb_typeof(riwayat_koreksi) = 'array');

-- 3. Koreksi S/N dan/atau foto generator yang sedang terpasang -------------------------------------
create or replace function public.koreksi_generator(
  p_id uuid,
  p_sn text,
  p_foto_url text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row generator_unit%rowtype;
  v_sn text := btrim(coalesce(p_sn, ''));
  v_foto text := btrim(coalesce(p_foto_url, ''));
begin
  if auth.uid() is null then
    raise exception 'Koreksi generator hanya untuk akun yang login (masuk lewat tab Data).' using errcode = '42501';
  end if;
  if v_sn = '' then
    raise exception 'S/N generator wajib diisi.' using errcode = '22023';
  end if;
  if v_foto !~ '^https://' then
    raise exception 'Foto generator wajib ada.' using errcode = '22023';
  end if;

  select * into v_row from generator_unit where id = p_id for update;
  if not found then
    raise exception 'Data generator tidak ditemukan.' using errcode = '22023';
  end if;
  if v_row.dilepas_pada is not null then
    raise exception 'Generator ini sudah dilepas; hanya generator yang sedang terpasang yang bisa dikoreksi.' using errcode = '22023';
  end if;

  -- Tidak ada perubahan: tidak menambah jejak koreksi.
  if v_row.serial_number = v_sn and v_row.foto_url = v_foto then
    return jsonb_build_object('id', v_row.id, 'berubah', false);
  end if;

  if upper(btrim(v_row.serial_number)) <> upper(v_sn) and exists (
    select 1 from generator_unit
     where id <> v_row.id and dilepas_pada is null and upper(btrim(serial_number)) = upper(v_sn)
  ) then
    raise exception 'S/N % sudah tercatat terpasang di unit/posisi lain.', v_sn using errcode = '23505';
  end if;

  update generator_unit
     set serial_number = v_sn,
         foto_url = v_foto,
         riwayat_koreksi = riwayat_koreksi || jsonb_build_array(jsonb_build_object(
           'pada', now(),
           'oleh', auth.uid(),
           'sn_lama', v_row.serial_number,
           'foto_lama', v_row.foto_url,
           'sn_baru', v_sn,
           'foto_baru', v_foto
         ))
   where id = v_row.id;

  return jsonb_build_object('id', v_row.id, 'berubah', true);
end;
$$;
revoke all on function public.koreksi_generator(uuid, text, text) from public, anon;
grant execute on function public.koreksi_generator(uuid, text, text) to authenticated;

-- 4. Foto yang masih dipakai: tambah unit_peralatan.foto_sn_url dan foto lama di riwayat koreksi -----
create or replace function public.referenced_media_urls(p_exclude_job uuid default null)
returns table (url text)
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_array_elements_text(foto_urls) from laporan_operasional where jsonb_typeof(foto_urls) = 'array'
  union
  select jsonb_array_elements_text(foto_urls) from laporan_operasional_sampah
   where jsonb_typeof(foto_urls) = 'array' and (p_exclude_job is null or job_id <> p_exclude_job)
  union
  select secure_url from preventive_photo_log where secure_url is not null
  union
  select unnest(evidence_urls) from stock_mutations where evidence_urls is not null
  union
  select foto_url from unit_peralatan where foto_url is not null and foto_url <> ''
  union
  select foto_sn_url from unit_peralatan where foto_sn_url is not null and foto_sn_url <> ''
  union
  select foto_url from generator_unit
  union
  select k->>'foto_lama' from generator_unit, jsonb_array_elements(riwayat_koreksi) k where k->>'foto_lama' is not null;
$$;
revoke all on function public.referenced_media_urls(uuid) from public, anon, authenticated;
grant execute on function public.referenced_media_urls(uuid) to service_role;

create or replace function public.preview_report_range(p_from date, p_to date, p_jenis text[] default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, storage
as $$
declare
  v_cutoff date := report_retention_cutoff();
  v_result jsonb;
begin
  perform require_login();
  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'Rentang tanggal tidak valid.' using errcode = '22023';
  end if;

  with sel as (
    select * from laporan_operasional
     where tanggal between p_from and p_to and (p_jenis is null or jenis = any (p_jenis))
  ),
  urls as (
    select distinct jsonb_array_elements_text(foto_urls) as url from sel where jsonb_typeof(foto_urls) = 'array'
  ),
  outside as (
    select jsonb_array_elements_text(foto_urls) as url from laporan_operasional
     where jsonb_typeof(foto_urls) = 'array' and id not in (select id from sel)
    union
    select jsonb_array_elements_text(foto_urls) from laporan_operasional_sampah where jsonb_typeof(foto_urls) = 'array'
    union
    select secure_url from preventive_photo_log
    union
    select unnest(evidence_urls) from stock_mutations where evidence_urls is not null
    union
    select foto_url from unit_peralatan where foto_url is not null and foto_url <> ''
    union
    select foto_sn_url from unit_peralatan where foto_sn_url is not null and foto_sn_url <> ''
    union
    select foto_url from generator_unit
    union
    select k->>'foto_lama' from generator_unit, jsonb_array_elements(riwayat_koreksi) k where k->>'foto_lama' is not null
  )
  select jsonb_build_object(
    'reports', (select count(*) from sel),
    'per_jenis', coalesce((select jsonb_object_agg(jenis, n) from (select jenis, count(*) n from sel group by jenis) t), '{}'::jsonb),
    'per_bulan', coalesce((select jsonb_object_agg(bulan, n) from (select to_char(tanggal, 'YYYY-MM') bulan, count(*) n from sel group by 1) t), '{}'::jsonb),
    'media', (select count(*) from urls),
    'media_shared', (select count(*) from urls where url in (select url from outside)),
    'media_broken', (select count(*) from urls u
                      where u.url like '%/storage/v1/object/public/dokumentasi/%'
                        and not exists (select 1 from storage.objects o
                                         where o.bucket_id = 'dokumentasi'
                                           and o.name = substring(u.url from '/object/public/dokumentasi/(.*)$'))),
    'retention_cutoff', v_cutoff,
    'retention_ok', p_to <= v_cutoff,
    'oldest_report', (select min(tanggal) from laporan_operasional)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.preview_report_range(date, date, text[]) from public, anon;
grant execute on function public.preview_report_range(date, date, text[]) to authenticated;
