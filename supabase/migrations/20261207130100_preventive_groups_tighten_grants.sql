-- Tabel baru di proyek ini otomatis mendapat hak penuh untuk anon/authenticated (default privileges Supabase).
-- RLS sudah menahan tulis, tetapi hak dasar dipangkas agar sama ketatnya dengan preventive_photo_log / prima_assets.
-- (Diterapkan ke produksi sebagai migrasi terpisah tepat setelah 20261207130000_preventive_groups.sql.)
revoke all on public.preventive_groups from anon, authenticated;
grant select on public.preventive_groups to anon, authenticated;
grant insert (name, sort_order, qr_public_id, qr_target), update (name, sort_order, qr_public_id, qr_target) on public.preventive_groups to authenticated;
grant delete on public.preventive_groups to authenticated;

revoke all on public.preventive_group_photo_log from anon, authenticated;
grant select on public.preventive_group_photo_log to anon, authenticated;
