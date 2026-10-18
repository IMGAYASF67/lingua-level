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
cd "C:\Users\pc\OneDrive\Desktop\โครงงานเว็ปไซต์วัดระดับภาษาอังกฤษ"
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

```text
Username: admin
Password: Admin1234
```

ก่อนใช้งานจริงควรสร้างไฟล์ `.env` จาก `.env.example` แล้วเปลี่ยน `SESSION_SECRET` และ `ADMIN_PASSWORD`

## คำสั่งตรวจสอบ

```powershell
npm run check
npm test
```

## โครงสร้างโปรเจกต์

```text
server.js              Express API และ static server
database.js            sql.js database helpers
migrate.js             migrate คำถามจาก data/questions.js
data/questions.js      คลังข้อสอบเริ่มต้น
data/lingua_level.db   ฐานข้อมูล SQLite
public/index.html      โครงหน้าเว็บ
public/style.css       UI styles
public/script.js       Frontend logic
test-api.js            สคริปต์ทดสอบ API
```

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
