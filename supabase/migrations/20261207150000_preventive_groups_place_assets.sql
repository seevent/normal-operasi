-- Group asset untuk peralatan pemeriksaan, mengikuti Group Asset di OPTIMA (tangkapan layar pengguna, 7 Des 2026).
-- 10 group, 101 aset aktif non-Access Control (seluruhnya). Setiap aset dicocokkan dengan nama PERSIS di prima_assets,
-- kecuali dua ketetapan pengguna:
--   * Optima "X-Ray Bagasi Red Lane No.1 Arrival F" / "No.2 Arrival umrah" = aset "Red Lane No.1 Arr F" / "No.2 Arr Umroh".
--   * Body Scanner PSCP Umrah: nama aset No.4 -> No.5 (ESE071000074799) dan No.6 -> No.7 (ESE071000074800), sama dengan Optima.
-- QR group TIDAK diisi di sini: diunggah lewat tab Data (Unggah QR), yang membaca isi QR dan mengisi qr_public_id/qr_target.
-- Sebelum QR diunggah, server menolak foto group (record_preventive_group_photo) dan Storing melewati group tersebut.
-- Idempoten: group yang namanya sudah ada tidak dibuat ulang; keanggotaan ditimpa sesuai daftar ini.

begin;

update public.prima_assets set name = 'Body Scanner PSCP Umrah No.5' where equipment_number = 'ESE071000074799' and name = 'Body Scanner PSCP Umrah No.4';
update public.prima_assets set name = 'Body Scanner PSCP Umrah No.7' where equipment_number = 'ESE071000074800' and name = 'Body Scanner PSCP Umrah No.6';

insert into public.preventive_groups (name, sort_order)
select v.name, v.sort_order
from (values
  ('PSCP D', 10),
  ('PSCP E', 11),
  ('PSCP F', 12),
  ('PSCP UMRAH', 13),
  ('SSCP E', 14),
  ('SSCP F', 15),
  ('TRANSFER DESK', 16),
  ('HBSCP 1.1 - 2.3', 17),
  ('HBSCP 2.4 - 2.8', 18),
  ('T2 CUSTOM', 19)
) as v(name, sort_order)
where not exists (select 1 from public.preventive_groups g where upper(btrim(g.name)) = upper(v.name));

update public.prima_assets a
set group_id = g.id
from (values
  ('ESE011000074748', 'PSCP D'),
  ('ESE011000074749', 'PSCP D'),
  ('ESE011000074750', 'PSCP D'),
  ('ESE011000074751', 'PSCP D'),
  ('ESE011000074752', 'PSCP D'),
  ('ESE051000074801', 'PSCP D'),
  ('ESE051000074802', 'PSCP D'),
  ('ESE051000074803', 'PSCP D'),
  ('ESE051000074804', 'PSCP D'),
  ('ESE051000074805', 'PSCP D'),
  ('ESE061000074772', 'PSCP D'),
  ('ESE061000074773', 'PSCP D'),
  ('ESE061000074774', 'PSCP D'),
  ('ESE071000074793', 'PSCP D'),
  ('ESE071000074794', 'PSCP D'),
  ('ESE091000074897', 'PSCP D'),
  ('ESE011000074753', 'PSCP E'),
  ('ESE011000074754', 'PSCP E'),
  ('ESE011000074755', 'PSCP E'),
  ('ESE011000074756', 'PSCP E'),
  ('ESE011000074757', 'PSCP E'),
  ('ESE051000074807', 'PSCP E'),
  ('ESE051000074808', 'PSCP E'),
  ('ESE051000074809', 'PSCP E'),
  ('ESE051000074810', 'PSCP E'),
  ('ESE051000074811', 'PSCP E'),
  ('ESE061000074777', 'PSCP E'),
  ('ESE061000292207', 'PSCP E'),
  ('ESE061000074778', 'PSCP E'),
  ('ESE061000074779', 'PSCP E'),
  ('ESE071000074795', 'PSCP E'),
  ('ESE091000074898', 'PSCP E'),
  ('ESE011000074759', 'PSCP F'),
  ('ESE011000074760', 'PSCP F'),
  ('ESE011000074761', 'PSCP F'),
  ('ESE011000074762', 'PSCP F'),
  ('ESE051000074815', 'PSCP F'),
  ('ESE051000074816', 'PSCP F'),
  ('ESE051000074817', 'PSCP F'),
  ('ESE051000074818', 'PSCP F'),
  ('ESE061000074782', 'PSCP F'),
  ('ESE061000074783', 'PSCP F'),
  ('ESE061000074784', 'PSCP F'),
  ('ESE061000074785', 'PSCP F'),
  ('ESE071000074796', 'PSCP F'),
  ('ESE071000074797', 'PSCP F'),
  ('ESE011000074764', 'PSCP UMRAH'),
  ('ESE011000074765', 'PSCP UMRAH'),
  ('ESE011000074766', 'PSCP UMRAH'),
  ('ESE011000074767', 'PSCP UMRAH'),
  ('ESE011000074768', 'PSCP UMRAH'),
  ('ESE011000074769', 'PSCP UMRAH'),
  ('ESE011000074770', 'PSCP UMRAH'),
  ('ESE051000074821', 'PSCP UMRAH'),
  ('ESE051000074822', 'PSCP UMRAH'),
  ('ESE051000074823', 'PSCP UMRAH'),
  ('ESE051000074824', 'PSCP UMRAH'),
  ('ESE051000074825', 'PSCP UMRAH'),
  ('ESE051000074826', 'PSCP UMRAH'),
  ('ESE061000074787', 'PSCP UMRAH'),
  ('ESE061000074788', 'PSCP UMRAH'),
  ('ESE061000074789', 'PSCP UMRAH'),
  ('ESE061000074790', 'PSCP UMRAH'),
  ('ESE061000074791', 'PSCP UMRAH'),
  ('ESE061000074792', 'PSCP UMRAH'),
  ('ESE071000074798', 'PSCP UMRAH'),
  ('ESE071000074799', 'PSCP UMRAH'),
  ('ESE071000074800', 'PSCP UMRAH'),
  ('ESE091000074899', 'PSCP UMRAH'),
  ('ESE011000074758', 'SSCP E'),
  ('ESE051000074813', 'SSCP E'),
  ('ESE051000074814', 'SSCP E'),
  ('ESE061000074781', 'SSCP E'),
  ('ESE011000074763', 'SSCP F'),
  ('ESE051000074819', 'SSCP F'),
  ('ESE051000074820', 'SSCP F'),
  ('ESE061000074786', 'SSCP F'),
  ('ESE051000074806', 'TRANSFER DESK'),
  ('ESE051000074812', 'TRANSFER DESK'),
  ('ESE061000074776', 'TRANSFER DESK'),
  ('ESE061000290177', 'TRANSFER DESK'),
  ('ESE021000074730', 'HBSCP 1.1 - 2.3'),
  ('ESE021000074731', 'HBSCP 1.1 - 2.3'),
  ('ESE021000074732', 'HBSCP 1.1 - 2.3'),
  ('ESE021000074733', 'HBSCP 1.1 - 2.3'),
  ('ESE021000074734', 'HBSCP 1.1 - 2.3'),
  ('ESE021000074735', 'HBSCP 1.1 - 2.3'),
  ('ESE021000074736', 'HBSCP 1.1 - 2.3'),
  ('ESE021000074737', 'HBSCP 1.1 - 2.3'),
  ('ESE021000074738', 'HBSCP 1.1 - 2.3'),
  ('ESE021000074739', 'HBSCP 2.4 - 2.8'),
  ('ESE021000074740', 'HBSCP 2.4 - 2.8'),
  ('ESE021000074741', 'HBSCP 2.4 - 2.8'),
  ('ESE021000074742', 'HBSCP 2.4 - 2.8'),
  ('ESE021000074743', 'HBSCP 2.4 - 2.8'),
  ('ESE091000074900', 'HBSCP 2.4 - 2.8'),
  ('ESE011000074771', 'T2 CUSTOM'),
  ('ESE021000074744', 'T2 CUSTOM'),
  ('ESE021000074745', 'T2 CUSTOM'),
  ('ESE021000074746', 'T2 CUSTOM'),
  ('ESE021000074747', 'T2 CUSTOM')
) as v(equipment_number, group_name)
join public.preventive_groups g on upper(btrim(g.name)) = upper(v.group_name)
where a.equipment_number = v.equipment_number;

commit;
