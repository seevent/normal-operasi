-- Isi QR (qr_target) untuk 4 group Access Control yang QR-nya bawaan (qr_target masih null).
-- Nilai dibaca langsung dari gambar QR di Cloudinary (qr_public_id di bawah) dengan jsQR, 7 Des 2026.
-- Dipakai tautan "Link Group" di tab Preventive. Hanya mengisi yang masih kosong dan gambar QR-nya sama.
update public.preventive_groups g
set qr_target = v.target
from (values
  ('PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_TERMINAL_D', 'https://optima.injourneyairports.id/equipment/activity/group-assets/eb705c6d-0224-4d46-afeb-3b5753d03ee9'),
  ('PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_TERMINAL_E', 'https://optima.injourneyairports.id/equipment/activity/group-assets/04e9ee48-c3ad-4ef4-9c3a-00fe3e216597'),
  ('PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_TERMINAL_F', 'https://optima.injourneyairports.id/equipment/activity/group-assets/09edaad0-15b1-4ef9-a277-7e91e2a9136c'),
  ('PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_BREAKDOWN_DAN_LIFT', 'https://optima.injourneyairports.id/equipment/activity/group-assets/5137c547-d601-4103-86af-ba0f0f958d05')
) as v(public_id, target)
where g.qr_public_id = v.public_id and g.qr_target is null;
