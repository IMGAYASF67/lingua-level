/**
 * migrate.js — ย้ายข้อมูลจาก data/questions.js → SQLite Database
 * รันครั้งเดียว: node migrate.js
 */

const { initDatabase, addQuestionsBulk, getQuestionCount } = require('./database');
const questions = require('./data/questions');

async function migrate() {
    console.log('=== Lingua Level: Database Migration ===\n');

    await initDatabase();

    // ตรวจสอบว่ามีข้อมูลอยู่แล้วหรือไม่
    const existingCount = getQuestionCount();
    if (existingCount > 0) {
        console.log(`⚠️  พบข้อสอบ ${existingCount} ข้อในฐานข้อมูลแล้ว`);
        console.log('   กำลังเขียนทับข้อมูลเดิม (INSERT OR REPLACE)...\n');
    }

    try {
        console.log(`📦 กำลัง migrate ข้อสอบ ${questions.length} ข้อ จาก questions.js → SQLite...`);

        addQuestionsBulk(questions);

        const newCount = getQuestionCount();
        console.log(`✅ สำเร็จ! ข้อสอบในฐานข้อมูล: ${newCount} ข้อ`);

        // แสดงสรุปตามระดับ
        const { getDb } = require('./database');
        const db = getDb();

        console.log('\n📊 สรุปตามระดับ:');
        const levelStmt = db.prepare('SELECT level, COUNT(*) as count FROM questions GROUP BY level ORDER BY level');
        while (levelStmt.step()) {
            const row = levelStmt.getAsObject();
            console.log(`   ${row.level}: ${row.count} ข้อ`);
        }
        levelStmt.free();

        console.log('\n📝 สรุปตามทักษะ:');
        const skillStmt = db.prepare('SELECT skill, COUNT(*) as count FROM questions GROUP BY skill ORDER BY skill');
        while (skillStmt.step()) {
            const row = skillStmt.getAsObject();
            console.log(`   ${row.skill}: ${row.count} ข้อ`);
        }
        skillStmt.free();

        console.log('\n🎉 Migration เสร็จสมบูรณ์! ตอนนี้ server.js จะใช้ข้อมูลจาก SQLite แล้ว');

    } catch (err) {
        console.error('❌ Migration Error:', err.message);
        process.exit(1);
    }
}

migrate().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
