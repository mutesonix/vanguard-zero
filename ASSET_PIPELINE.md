# VANGUARD ZERO — Weapon & Gear Asset Pipeline (Nano Banana 2.1 + Auto-Dicut)

ระบบโหลดภาพอาวุธและอุปกรณ์ใน [GearTile.tsx](src/components/GearTile.tsx) รองรับไฟล์ PNG โปร่งใสจาก `public/assets/gear/<kind>.png` อัตโนมัติ (มี SVG fallback อัตโนมัติสำหรับชิ้นที่ยังไม่ได้เจน)

## สถานะ Asset ปัจจุบัน

| Gear Kind | ชื่อในเกม | ไฟล์เป้าหมาย | สถานะ |
| :--- | :--- | :--- | :--- |
| `pistol` | M9-S Service Pistol | `public/assets/gear/pistol.png` | ✅ Dicut & Integrated |
| `rifle` | M41-V Pulse Carbine | `public/assets/gear/rifle.png` | ✅ Dicut & Integrated |
| `shotgun` | M890 Breacher | `public/assets/gear/shotgun.png` | ⏳ รอเจน (ติด quota 429) |
| `railgun` | XM-7 Kinetic Railgun | `public/assets/gear/railgun.png` | ⏳ รอเจน (ติด quota 429) |
| `exo_plate` | Ceramite Exo-Plate | `public/assets/gear/exo_plate.png` | ⏳ รอเจน (ติด quota 429) |
| `drone` | MQ-9X Recon Drone | `public/assets/gear/drone.png` | ⏳ รอเจน (ติด quota 429) |
| `medkit` | Combat Trauma Kit (IFAK-7) | `public/assets/gear/medkit.png` | ⏳ รอเจน (ติด quota 429) |

---

## Prompt สำหรับ Nano Banana 2.1 (อีก 5 ชิ้นที่เหลือ)

วางไฟล์ที่เจนได้ลงในโฟลเดอร์ `raw_assets/gear/` โดยตั้งชื่อตามตารางด้านล่าง แล้วรัน:
```powershell
python scripts/dicut_gear.py
```
สคริปต์จะเจาะพื้นหลังสีเขียว + ลบขอบเขียวเรือง (de-spill) + ครอปขอบพอดีตัว + บันทึกลง `public/assets/gear/<kind>.png` ให้ทันทีโดยไม่ต้องแก้โค้ดเกมเลย!

### 1. `raw_assets/gear/gear_shotgun.jpg`
> Clean horizontal side-profile (facing right) of a heavy matte-black M890 Breacher tactical combat shotgun with perforated barrel heatshield, pump forend, side-saddle red shells, and reinforced stock, centered on a 100% solid flat uniform bright chroma green (#00FF00) background, zero cast shadows, zero floor, zero text, crisp dark military studio lighting.

### 2. `raw_assets/gear/gear_railgun.jpg`
> Clean horizontal side-profile (facing right) of a grounded heavy military XM-7 Kinetic Railgun with twin parallel dark gunmetal electromagnetic accelerator rails, subtle warm amber copper capacitor coils inside the rail gap, heavy tactical scope, centered on a 100% solid flat uniform bright chroma green (#00FF00) background, zero cast shadows, zero floor, zero text, crisp dark military studio lighting.

### 3. `raw_assets/gear/gear_exo_plate.jpg`
> Clean front-facing studio icon render of a rugged charcoal and dark olive-drab Ceramite Exo-Plate ballistic SAPI plate carrier tactical vest with 3 front rifle mag pouches and shoulder armor pads, centered on a 100% solid flat uniform bright chroma green (#00FF00) background, zero cast shadows, zero floor, zero text, crisp dark military studio lighting.

### 4. `raw_assets/gear/gear_drone.jpg`
> Clean slight 3/4 overhead studio icon render of a matte dark-gunmetal military MQ-9X tactical quad-rotor recon combat drone with 4 compact black rotors, optical camera pod, and underbelly micro-gun, centered on a 100% solid flat uniform bright chroma green (#00FF00) background, zero cast shadows, zero floor, zero text, crisp dark military studio lighting.

### 5. `raw_assets/gear/gear_medkit.jpg`
> Clean slight 3/4 front studio icon render of a rugged weathered dark-charcoal and muted-tan military hardcase combat trauma medkit (IFAK-7) with metal latches and a crisp red-and-white tactical medical cross emblem on the lid, centered on a 100% solid flat uniform bright chroma green (#00FF00) background, zero cast shadows, zero floor, zero text, crisp dark military studio lighting.
