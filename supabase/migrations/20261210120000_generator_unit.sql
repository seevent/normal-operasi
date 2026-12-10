-- Tab Generator: S/N & foto generator per unit X-Ray, kode sumber Bapeten per unit, S/N tabung per generator.
--
-- * generator_unit: satu baris per pemasangan generator pada satu posisi (Vertikal/Horizontal) sebuah unit.
--   dilepas_pada IS NULL = generator yang sedang terpasang. Riwayat tidak pernah dihapus, hanya ditutup.
-- * Penulisan hanya lewat fungsi server (ganti_generator, isi_generator_awal) agar pelepasan generator
--   lama, pemindahan antar-unit, dan pemasangan baru terjadi dalam satu transaksi.
-- * unit_peralatan.kode_sumber: kode sumber Bapeten, tidak wajib, unik (1 kode = 1 unit).
--   Izin tulis unit_peralatan sengaja tidak diubah (keputusan pengguna).

-- 1. Kode sumber Bapeten ---------------------------------------------------------------------------
alter table public.unit_peralatan add column if not exists kode_sumber text;
alter table public.unit_peralatan drop constraint if exists unit_peralatan_kode_sumber_not_blank;
alter table public.unit_peralatan add constraint unit_peralatan_kode_sumber_not_blank
  check (kode_sumber is null or btrim(kode_sumber) <> '');
create unique index if not exists unit_peralatan_kode_sumber_unique
  on public.unit_peralatan (upper(btrim(kode_sumber))) where kode_sumber is not null;

-- 2. Tabel generator_unit ---------------------------------------------------------------------------
create table if not exists public.generator_unit (
  id                   uuid primary key default gen_random_uuid(),
  id_unit              uuid not null references public.unit_peralatan(id) on delete cascade,
  posisi               text not null check (posisi in ('Vertikal', 'Horizontal')),
  serial_number        text not null check (btrim(serial_number) <> ''),
  sn_tabung            text check (sn_tabung is null or btrim(sn_tabung) <> ''),
  foto_url             text not null check (foto_url ~ '^https://'),
  dipasang_pada        timestamptz not null default now(),
  dipasang_kembali     boolean not null default false,
  sumber               text not null check (sumber in ('perbaikan', 'kegiatan', 'data_awal')),
  id_laporan           uuid references public.laporan_operasional(id) on delete set null,
  teknisi              text,
  dilepas_pada         timestamptz,
  kondisi_dilepas      text check (kondisi_dilepas in ('Rusak', 'Normal', 'Dipindah')),
  catatan_dilepas      text,
  dipindah_ke_unit     uuid references public.unit_peralatan(id) on delete set null,
  dilepas_oleh_laporan uuid references public.laporan_operasional(id) on delete set null,
  created_at           timestamptz not null default now(),
  check ((dilepas_pada is null) = (kondisi_dilepas is null))
);

-- Satu generator aktif per posisi per unit, dan satu S/N aktif di satu tempat saja.
create unique index if not exists generator_unit_aktif_per_posisi
  on public.generator_unit (id_unit, posisi) where dilepas_pada is null;
create unique index if not exists generator_unit_sn_aktif
  on public.generator_unit (upper(btrim(serial_number))) where dilepas_pada is null;
create index if not exists generator_unit_id_unit on public.generator_unit (id_unit, posisi, dipasang_pada desc);
create index if not exists generator_unit_id_laporan on public.generator_unit (id_laporan);

alter table public.generator_unit enable row level security;
drop policy if exists generator_unit_select on public.generator_unit;
create policy generator_unit_select on public.generator_unit for select to anon, authenticated using (true);
revoke all on public.generator_unit from anon, authenticated;
grant select on public.generator_unit to anon, authenticated;

-- 3. Unit harus berjenis X-Ray (Mirroring X-Ray tidak termasuk) ------------------------------------
create or replace function public.generator_assert_xray(p_unit uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from unit_peralatan u
      join tipe_peralatan t on t.id = u.id_tipe
      join jenis_peralatan j on j.id = t.id_jenis
     where u.id = p_unit and j.nama = 'X-Ray'
  ) then
    raise exception 'Unit bukan X-Ray atau tidak ditemukan.' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.generator_assert_xray(uuid) from public, anon, authenticated;

-- 4. Ganti generator (dari tab Perbaikan / Kegiatan, tanpa login) ----------------------------------
-- p_items: [{ "posisi": "Vertikal", "sn": "...", "sn_tabung": "..."|null, "foto_url": "https://...",
--             "kondisi_lama": "Rusak"|"Normal", "catatan": "..."|null }]  (1 atau 2 item)
create or replace function public.ganti_generator(
  p_unit uuid,
  p_items jsonb,
  p_id_laporan uuid default null,
  p_teknisi text default null,
  p_sumber text default 'perbaikan'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_posisi text;
  v_sn text;
  v_tabung text;
  v_foto text;
  v_kondisi text;
  v_catatan text;
  v_now timestamptz := now();
  v_lain generator_unit%rowtype;
  v_aktif generator_unit%rowtype;
  v_kembali boolean;
  v_hasil jsonb := '[]'::jsonb;
  v_baru jsonb;
begin
  if p_sumber not in ('perbaikan', 'kegiatan') then
    raise exception 'Sumber tidak valid.' using errcode = '22023';
  end if;
  perform generator_assert_xray(p_unit);
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 2 then
    raise exception 'Isi 1 atau 2 generator.' using errcode = '22023';
  end if;
  if (select count(distinct x->>'posisi') from jsonb_array_elements(p_items) x) <> jsonb_array_length(p_items) then
    raise exception 'Posisi generator tidak boleh sama.' using errcode = '22023';
  end if;
  if (select count(distinct upper(btrim(x->>'sn'))) from jsonb_array_elements(p_items) x) <> jsonb_array_length(p_items) then
    raise exception 'S/N generator yang sama tidak boleh dipakai untuk dua posisi.' using errcode = '22023';
  end if;
  if p_id_laporan is not null and not exists (select 1 from laporan_operasional where id = p_id_laporan) then
    raise exception 'Laporan tidak ditemukan.' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_posisi  := v_item->>'posisi';
    v_sn      := btrim(coalesce(v_item->>'sn', ''));
    v_tabung  := nullif(btrim(coalesce(v_item->>'sn_tabung', '')), '');
    v_foto    := btrim(coalesce(v_item->>'foto_url', ''));
    v_kondisi := coalesce(v_item->>'kondisi_lama', 'Rusak');
    v_catatan := nullif(btrim(coalesce(v_item->>'catatan', '')), '');

    if v_posisi not in ('Vertikal', 'Horizontal') then
      raise exception 'Posisi generator tidak valid.' using errcode = '22023';
    end if;
    if v_sn = '' then
      raise exception 'S/N generator % wajib diisi.', lower(v_posisi) using errcode = '22023';
    end if;
    if v_foto !~ '^https://' then
      raise exception 'Foto generator % wajib diunggah.', lower(v_posisi) using errcode = '22023';
    end if;
    if v_kondisi not in ('Rusak', 'Normal') then
      raise exception 'Kondisi generator lama tidak valid.' using errcode = '22023';
    end if;

    select * into v_aktif from generator_unit
     where id_unit = p_unit and posisi = v_posisi and dilepas_pada is null for update;

    -- Laporan yang sama dikirim ulang: tidak mencatat dua kali.
    if found and p_id_laporan is not null and v_aktif.id_laporan = p_id_laporan
       and upper(btrim(v_aktif.serial_number)) = upper(v_sn) then
      v_hasil := v_hasil || jsonb_build_object('posisi', v_posisi, 'id', v_aktif.id, 'ulang', true);
      continue;
    end if;

    -- S/N yang sama sudah terpasang di posisi ini: tidak ada penggantian.
    if found and upper(btrim(v_aktif.serial_number)) = upper(v_sn) then
      raise exception 'S/N % sudah tercatat terpasang di posisi % unit ini.', v_sn, lower(v_posisi) using errcode = '22023';
    end if;

    -- S/N sedang aktif di unit/posisi lain: lepas otomatis dari sana (dipindah).
    select * into v_lain from generator_unit
     where upper(btrim(serial_number)) = upper(v_sn) and dilepas_pada is null for update;
    if found then
      update generator_unit
         set dilepas_pada = v_now, kondisi_dilepas = 'Dipindah', dipindah_ke_unit = p_unit,
             dilepas_oleh_laporan = p_id_laporan
       where id = v_lain.id;
    end if;

    -- Lepas generator lama di posisi tujuan.
    if v_aktif.id is not null then
      update generator_unit
         set dilepas_pada = v_now, kondisi_dilepas = v_kondisi, catatan_dilepas = v_catatan,
             dilepas_oleh_laporan = p_id_laporan
       where id = v_aktif.id;
    end if;

    v_kembali := exists (
      select 1 from generator_unit
       where id_unit = p_unit and posisi = v_posisi and dilepas_pada is not null
         and upper(btrim(serial_number)) = upper(v_sn)
    );

    insert into generator_unit (id_unit, posisi, serial_number, sn_tabung, foto_url, dipasang_pada,
                                dipasang_kembali, sumber, id_laporan, teknisi)
    values (p_unit, v_posisi, v_sn, v_tabung, v_foto, v_now, v_kembali, p_sumber, p_id_laporan,
            nullif(btrim(coalesce(p_teknisi, '')), ''))
    returning jsonb_build_object('posisi', posisi, 'id', id, 'dipasang_kembali', dipasang_kembali) into v_baru;
    v_hasil := v_hasil || v_baru;
    v_aktif := null;
  end loop;

  return v_hasil;
end;
$$;
revoke all on function public.ganti_generator(uuid, jsonb, uuid, text, text) from public;
grant execute on function public.ganti_generator(uuid, jsonb, uuid, text, text) to anon, authenticated;

-- 5. Isi data awal (admin login): hanya untuk posisi yang belum tercatat -----------------------------
create or replace function public.isi_generator_awal(
  p_unit uuid,
  p_posisi text,
  p_sn text,
  p_foto_url text,
  p_sn_tabung text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_sn text := btrim(coalesce(p_sn, ''));
begin
  if auth.uid() is null then
    raise exception 'Isi data awal hanya untuk akun yang login (masuk lewat tab Data).' using errcode = '42501';
  end if;
  perform generator_assert_xray(p_unit);
  if p_posisi not in ('Vertikal', 'Horizontal') then
    raise exception 'Posisi generator tidak valid.' using errcode = '22023';
  end if;
  if v_sn = '' then
    raise exception 'S/N generator wajib diisi.' using errcode = '22023';
  end if;
  if btrim(coalesce(p_foto_url, '')) !~ '^https://' then
    raise exception 'Foto generator wajib diunggah.' using errcode = '22023';
  end if;
  if exists (select 1 from generator_unit where id_unit = p_unit and posisi = p_posisi and dilepas_pada is null) then
    raise exception 'Posisi % unit ini sudah tercatat. Penggantian dicatat lewat tab Perbaikan atau Kegiatan.', lower(p_posisi)
      using errcode = '23505';
  end if;
  if exists (select 1 from generator_unit where upper(btrim(serial_number)) = upper(v_sn) and dilepas_pada is null) then
    raise exception 'S/N % sudah tercatat terpasang di unit lain.', v_sn using errcode = '23505';
  end if;

  insert into generator_unit (id_unit, posisi, serial_number, sn_tabung, foto_url, sumber)
  values (p_unit, p_posisi, v_sn, nullif(btrim(coalesce(p_sn_tabung, '')), ''), btrim(p_foto_url), 'data_awal')
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.isi_generator_awal(uuid, text, text, text, text) from public, anon;
grant execute on function public.isi_generator_awal(uuid, text, text, text, text) to authenticated;

-- 6. Foto generator ikut dihitung "masih dipakai" saat pengosongan Sampah dan pratinjau rentang ------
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
  select foto_url from generator_unit;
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
    select foto_url from generator_unit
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
