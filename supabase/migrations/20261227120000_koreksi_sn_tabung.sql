-- Koreksi generator yang sedang terpasang kini juga bisa mengisi, mengubah, atau mengosongkan S/N tabung.
--
-- * Parameter baru p_sn_tabung punya default null (= tidak diubah), jadi aplikasi versi lama yang memanggil dengan
--   tiga parameter tetap berjalan: migrasi ini aman diterapkan sebelum aplikasi baru di-deploy.
-- * Fungsi tiga parameter dihapus agar tidak ada dua fungsi yang sama-sama cocok (panggilan jadi ambigu).
-- * riwayat_koreksi mendapat tabung_lama dan tabung_baru.

begin;
drop function if exists public.koreksi_generator(uuid, text, text);
create or replace function public.koreksi_generator(
  p_id uuid,
  p_sn text,
  p_foto_url text,
  p_sn_tabung text default null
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
  v_tabung text;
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

  -- null = pemanggil tidak mengirim S/N tabung, biarkan; '' = dikosongkan.
  v_tabung := case when p_sn_tabung is null then v_row.sn_tabung else nullif(btrim(p_sn_tabung), '') end;

  -- Tidak ada perubahan: tidak menambah jejak koreksi.
  if v_row.serial_number = v_sn and v_row.foto_url = v_foto and v_row.sn_tabung is not distinct from v_tabung then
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
         sn_tabung = v_tabung,
         foto_url = v_foto,
         riwayat_koreksi = riwayat_koreksi || jsonb_build_array(jsonb_build_object(
           'pada', now(),
           'oleh', auth.uid(),
           'sn_lama', v_row.serial_number,
           'foto_lama', v_row.foto_url,
           'sn_baru', v_sn,
           'foto_baru', v_foto,
           'tabung_lama', v_row.sn_tabung,
           'tabung_baru', v_tabung
         ))
   where id = v_row.id;

  return jsonb_build_object('id', v_row.id, 'berubah', true);
end;
$$;
revoke all on function public.koreksi_generator(uuid, text, text, text) from public, anon;
grant execute on function public.koreksi_generator(uuid, text, text, text) to authenticated;
commit;
