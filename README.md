# Lingua Level

เว็บวัดระดับภาษาอังกฤษตามมาตรฐาน CEFR สำหรับโครงงานภาษาอังกฤษ/เทคโนโลยี ใช้ Node.js + Express + sql.js และ frontend แบบ HTML/CSS/JavaScript

## ฟีเจอร์หลัก

- แบบทดสอบ CEFR ระดับ A1-C2
- โหมด Practice, Normal และ Full Test
- ระบบเลือกข้อสอบแบบ adaptive batch
- สมัครสมาชิก/เข้าสู่ระบบ และบันทึกประวัติผลสอบ
- โปรไฟล์พร้อมกราฟคะแนนย้อนหลัง
- หน้า Admin สำหรับเพิ่ม แก้ไข เปิด/ปิด นำเข้า และส่งออกข้อสอบ
- ผลสอบพร้อมคำแนะนำการพัฒนาและใบรับรองที่พิมพ์หรือบันทึกเป็น PDF ได้
- Dark mode และ responsive layout

## วิธีติดตั้ง

```powershell
cd "C:\Users\pc\OneDrive\Desktop\โครงงาน(ล่าสุด)"
npm install
```

## วิธีรัน

```powershell
npm start
```

เปิดเว็บที่:

```text
http://localhost:3000
```

## บัญชีผู้ดูแลระบบ

ระบบจะสร้างบัญชี admin อัตโนมัติถ้ายังไม่มีผู้ดูแลในฐานข้อมูล

> **⚠️ สำคัญ:** ก่อนใช้งานจริงหรือ deploy ต้องสร้างไฟล์ `.env` จาก `.env.example` และเปลี่ยน `ADMIN_PASSWORD` กับ `SESSION_SECRET` เป็นค่าที่ปลอดภัย ถ้ารันใน production โดยไม่ตั้งค่า server จะปฏิเสธเริ่มทำงาน

```text
# ค่าเริ่มต้น (development เท่านั้น)
Username: admin
Password: Admin1234
```

## คำสั่งตรวจสอบ

```powershell
npm run check          # ตรวจ syntax ไฟล์หลัก
npm run test:api       # ทดสอบ API (ต้องรัน server ก่อน)
npm run seed:export    # สร้าง seed database (ข้อสอบอย่างเดียว ไม่มีข้อมูลผู้ใช้)
npm run seed:apply     # ใช้ seed database เป็น database หลัก (ลบข้อมูลเดิม)
```

## โครงสร้างโปรเจกต์

```text
server.js                       Express API และ static server
database.js                     sql.js database helpers
seed-db.js                      สร้าง/ใช้ seed database สำหรับ deploy
render.yaml                     Render deployment blueprint
data/lingua_level.db            ฐานข้อมูล SQLite (ไม่ commit ใน git)
data/lingua_level_seed.db       ข้อสอบอย่างเดียว (ปลอดภัยสำหรับ commit)
public/index.html               โครงหน้าเว็บ
public/style.css                 UI styles
public/script.js                 Frontend logic
test-api.js                      สคริปต์ทดสอบ API
.env.example                     ตัวอย่างไฟล์ environment variables
```

> เก็บสำเนา `data/lingua_level.db` หรือ export ข้อสอบจากหน้า Admin ก่อนเปลี่ยนเครื่องหรือก่อนแก้ไขข้อมูลจำนวนมาก

## วิธีเพิ่มข้อสอบ

1. รันเว็บด้วย `npm start`
2. เข้าสู่ระบบด้วยบัญชี admin
3. เปิดเมนู `ผู้ดูแล`
4. เพิ่มข้อสอบใหม่ หรือ import/export JSON

รูปแบบข้อสอบที่รองรับ:

```json
{
  "type": "grammar",
  "level": "B1",
  "skill": "Grammar",
  "question": "She suggested ______ to the museum.",
  "options": ["to go", "going", "go", "went"],
  "correct": 1,
  "explanation": "suggest + gerund ใช้ going",
  "difficulty": 3,
  "topic": "Gerund"
}
```

---

## 🚀 Deploy ลง Render

### ข้อกำหนด

Render (หรือ host อื่น) จะ **ลบไฟล์ที่เขียนไว้** ทุกครั้งที่ restart/redeploy เว้นแต่จะใช้ **persistent disk** ดังนั้น database, sessions, และไฟล์เสียงจะหายถ้าไม่ตั้งค่าให้ถูกต้อง

### ขั้นตอน

1. **สร้าง seed database** (ข้อสอบอย่างเดียว ปลอดภัยสำหรับ push):

   ```bash
   npm run seed:export
   git add data/lingua_level_seed.db
   ```

2. **Push ขึ้น GitHub** (private repository แนะนำ):

   ```bash
   git add .
   git commit -m "Prepare for deployment"
   git push
   ```

3. **สร้าง Web Service บน Render** → เชื่อม repository → ใช้ Blueprint (`render.yaml`) หรือตั้งค่ามือ:

   | Setting | Value |
   |---------|-------|
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Plan | Starter หรือสูงกว่า (ต้องรองรับ persistent disk) |

4. **เพิ่ม Persistent Disk** ใน Render dashboard:

   | Setting | Value |
   |---------|-------|
   | Mount Path | `/var/data/lingua-level` |
   | Size | 1 GB |

5. **ตั้ง Environment Variables** ใน Render:

   | Variable | Value |
   |----------|-------|
   | `NODE_ENV` | `production` |
   | `DATA_DIR` | `/var/data/lingua-level` |
   | `SESSION_SECRET` | (สุ่มสตริงยาว ≥ 32 ตัวอักษร) |
   | `ADMIN_PASSWORD` | (รหัสผ่านที่แข็งแรง ≥ 8 ตัวอักษร มีตัวอักษร+ตัวเลข) |
   | `ALLOWED_ORIGINS` | `https://your-app.onrender.com` |

6. **Deploy** — Render จะรัน `npm install` แล้ว `npm start`:
   - ครั้งแรก: server จะเห็นว่าไม่มี `lingua_level.db` ใน persistent disk → โหลดจาก `lingua_level_seed.db` อัตโนมัติ
   - ครั้งต่อไป: ใช้ database เดิมใน persistent disk ไม่หาย

### ทำไมต้อง Persistent Disk?

| ไม่มี Persistent Disk | มี Persistent Disk |
|---|---|
| ❌ ข้อมูลผู้ใช้หายทุกครั้งที่ deploy | ✅ ข้อมูลคงอยู่ถาวร |
| ❌ ไฟล์เสียงหาย | ✅ ไฟล์เสียงคงอยู่ |
| ❌ Session ล้าง (ต้อง login ใหม่) | ✅ Session คงอยู่ |

### ความปลอดภัย

- ❌ **อย่า push** `data/lingua_level.db` ขึ้น public GitHub — มี password hashes, ข้อมูลผู้ใช้, คำตอบข้อสอบ
- ✅ **Push ได้** `data/lingua_level_seed.db` — มีแค่ข้อสอบ ไม่มีข้อมูลผู้ใช้
- ✅ ตั้ง `ADMIN_PASSWORD` และ `SESSION_SECRET` เป็นค่าสุ่มที่แข็งแรง ในทุก environment ยกเว้น development
- ✅ Server จะ **ปฏิเสธเริ่มทำงาน** ถ้าตรวจพบ default credentials ใน production mode
