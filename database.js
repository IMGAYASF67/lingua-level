/**
 * database.js — SQLite Database Connection & Helper Functions
 * ใช้ sql.js (pure JavaScript SQLite) — ไม่ต้อง compile native module
 */

const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// Keep mutable application data outside the source directory in production.
// Set DATA_DIR to a persistent disk path on the hosting provider.
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const DB_PATH = path.join(DATA_DIR, 'lingua_level.db');

let db = null;
const DEFAULT_ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin1234';

/**
 * บันทึก database ลงไฟล์
 */
function saveDatabase() {
    if (!db) return;
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
}

function tableHasColumn(table, column) {
    const stmt = db.prepare(`PRAGMA table_info(${table})`);
    let found = false;
    while (stmt.step()) {
        const row = stmt.getAsObject();
        if (row.name === column) {
            found = true;
            break;
        }
    }
    stmt.free();
    return found;
}

function ensureColumn(table, column, definition) {
    if (!tableHasColumn(table, column)) {
        db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
}

/**
 * Auto-save ทุก 30 วินาที
 */
let autoSaveInterval = null;

/**
 * Initialize database — ต้องเรียกก่อนใช้งาน
 */
async function initDatabase() {
    const SQL = await initSqlJs();

    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    // ถ้าไฟล์ database มีอยู่แล้ว ให้โหลด
    const SEED_PATH = path.join(DATA_DIR, 'lingua_level_seed.db');
    const REPO_SEED_PATH = path.join(__dirname, 'data', 'lingua_level_seed.db');
    if (fs.existsSync(DB_PATH)) {
        const fileBuffer = fs.readFileSync(DB_PATH);
        db = new SQL.Database(fileBuffer);
    } else if (fs.existsSync(SEED_PATH) || fs.existsSync(REPO_SEED_PATH)) {
        // First deploy — bootstrap from the seed (questions only, no user data)
        console.log('📦 Main database not found; bootstrapping from seed database…');
        const seedPath = fs.existsSync(SEED_PATH) ? SEED_PATH : REPO_SEED_PATH;
        const seedBuffer = fs.readFileSync(seedPath);
        db = new SQL.Database(seedBuffer);
    } else {
        db = new SQL.Database();
    }

    // เปิด foreign keys
    db.run('PRAGMA foreign_keys = ON');

    // สร้าง tables
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            nickname TEXT DEFAULT 'ผู้ใช้งาน',
            avatar_color TEXT DEFAULT '#1E3A5F',
            role TEXT DEFAULT 'user',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS questions (
            id INTEGER PRIMARY KEY,
            type TEXT NOT NULL,
            level TEXT NOT NULL,
            skill TEXT NOT NULL,
            question TEXT NOT NULL,
            options TEXT NOT NULL,
            correct INTEGER NOT NULL,
            explanation TEXT NOT NULL,
            difficulty INTEGER DEFAULT 3,
            topic TEXT DEFAULT '',
            is_active INTEGER DEFAULT 1,
            created_by TEXT,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS test_history (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            date DATETIME DEFAULT CURRENT_TIMESTAMP,
            mode TEXT NOT NULL,
            score INTEGER NOT NULL,
            level TEXT NOT NULL,
            time_taken INTEGER,
            answers TEXT,
            breakdown TEXT,
            level_breakdown TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS sessions (
            sid TEXT PRIMARY KEY,
            sess TEXT NOT NULL,
            expired DATETIME NOT NULL
        )
    `);

    ensureColumn('users', 'role', "TEXT DEFAULT 'user'");
    ensureColumn('questions', 'difficulty', 'INTEGER DEFAULT 3');
    ensureColumn('questions', 'topic', "TEXT DEFAULT ''");
    ensureColumn('questions', 'is_active', 'INTEGER DEFAULT 1');
    ensureColumn('questions', 'created_by', 'TEXT');
    ensureColumn('questions', 'updated_at', 'DATETIME');
    ensureColumn('questions', 'audio_url', 'TEXT');
    ensureColumn('questions', 'audio_filename', 'TEXT');
    ensureColumn('questions', 'audio_mime', 'TEXT');
    ensureColumn('questions', 'audio_size', 'INTEGER DEFAULT 0');

    ensureDefaultAdmin();

    saveDatabase();

    // Auto-save ทุก 30 วินาที
    autoSaveInterval = setInterval(saveDatabase, 30000);

    // Save เมื่อ process จะปิด
    process.on('exit', saveDatabase);
    process.on('SIGINT', () => { saveDatabase(); process.exit(); });
    process.on('SIGTERM', () => { saveDatabase(); process.exit(); });

    return db;
}

/**
 * ดึง database instance
 */
function getDb() {
    if (!db) throw new Error('Database not initialized. Call initDatabase() first.');
    return db;
}

function getDataDirectory() {
    return DATA_DIR;
}

/* ==========================================================================
   QUESTION HELPERS
   ========================================================================== */

function getAllQuestions() {
    const stmt = db.prepare('SELECT * FROM questions WHERE COALESCE(is_active, 1) = 1 ORDER BY id');
    const results = [];
    while (stmt.step()) {
        const row = stmt.getAsObject();
        row.options = JSON.parse(row.options);
        results.push(row);
    }
    stmt.free();
    return results;
}

function getAllQuestionsSanitized() {
    const stmt = db.prepare('SELECT id, type, level, skill, question, options, difficulty, topic, audio_url, audio_filename, audio_mime, audio_size FROM questions WHERE COALESCE(is_active, 1) = 1 ORDER BY id');
    const results = [];
    while (stmt.step()) {
        const row = stmt.getAsObject();
        row.options = JSON.parse(row.options);
        results.push(row);
    }
    stmt.free();
    return results;
}

function getQuestionById(id) {
    const stmt = db.prepare('SELECT * FROM questions WHERE id = ?');
    stmt.bind([id]);
    if (stmt.step()) {
        const row = stmt.getAsObject();
        row.options = JSON.parse(row.options);
        stmt.free();
        return row;
    }
    stmt.free();
    return null;
}

function getQuestionCount() {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM questions WHERE COALESCE(is_active, 1) = 1');
    stmt.step();
    const result = stmt.getAsObject();
    stmt.free();
    return result.count;
}

function addQuestion(q) {
    db.run(
        `INSERT OR REPLACE INTO questions
        (id, type, level, skill, question, options, correct, explanation, difficulty, topic, is_active, created_by, audio_url, audio_filename, audio_mime, audio_size, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
            q.id,
            q.type,
            q.level,
            q.skill,
            q.question,
            JSON.stringify(q.options),
            q.correct,
            q.explanation,
            q.difficulty || 3,
            q.topic || '',
            q.is_active === undefined ? 1 : Number(Boolean(q.is_active)),
            q.created_by || null,
            q.audio_url || null,
            q.audio_filename || null,
            q.audio_mime || null,
            q.audio_size || 0
        ]
    );
}

function addQuestionsBulk(questions) {
    db.run('BEGIN TRANSACTION');
    try {
        for (const q of questions) {
            addQuestion(q);
        }
        db.run('COMMIT');
        saveDatabase();
    } catch (err) {
        db.run('ROLLBACK');
        throw err;
    }
}

function getAllQuestionsForAdmin() {
    const stmt = db.prepare('SELECT * FROM questions ORDER BY COALESCE(is_active, 1) DESC, id DESC');
    const results = [];
    while (stmt.step()) {
        const row = stmt.getAsObject();
        row.options = JSON.parse(row.options);
        row.is_active = Number(row.is_active) === 1;
        results.push(row);
    }
    stmt.free();
    return results;
}

function getNextQuestionId() {
    const stmt = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 as next_id FROM questions');
    stmt.step();
    const result = stmt.getAsObject();
    stmt.free();
    return result.next_id;
}

function normalizeQuestionPayload(q) {
    const options = Array.isArray(q.options) ? q.options : [];
    let type = String(q.type || '').trim();
    let skill = String(q.skill || '').trim();
    if (!skill && type === 'grammar') skill = 'Grammar';
    if (!skill && type === 'vocabulary') skill = 'Vocabulary';
    if (!skill && type === 'reading') skill = 'Reading Comprehension';
    if (skill === 'Reading') skill = 'Reading Comprehension';
    if (type === 'listening') skill = 'Listening';
    if (skill === 'Listening') type = 'listening';
    return {
        id: q.id ? Number(q.id) : getNextQuestionId(),
        type,
        level: String(q.level || '').trim(),
        skill,
        question: String(q.question || '').trim(),
        options: options.map(o => String(o || '').trim()),
        correct: Number(q.correct),
        explanation: String(q.explanation || '').trim(),
        difficulty: Math.min(5, Math.max(1, Number(q.difficulty || 3))),
        topic: String(q.topic || '').trim(),
        is_active: q.is_active === undefined ? 1 : Number(Boolean(q.is_active)),
        created_by: q.created_by || null,
        audio_url: String(q.audio_url || '').trim(),
        audio_filename: String(q.audio_filename || '').trim(),
        audio_mime: String(q.audio_mime || '').trim(),
        audio_size: Math.max(0, Number(q.audio_size || 0))
    };
}

function validateQuestionPayload(q) {
    const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    const skills = ['Grammar', 'Vocabulary', 'Reading Comprehension', 'Listening'];
    const types = ['grammar', 'vocabulary', 'reading', 'listening'];
    if (!types.includes(q.type)) return 'Invalid question type.';
    if (!levels.includes(q.level)) return 'Invalid CEFR level.';
    if (!skills.includes(q.skill)) return 'Invalid skill.';
    if (!q.question) return 'Question text is required.';
    if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some(o => !o)) return 'Exactly 4 options are required.';
    if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct > 3) return 'Correct answer must be 0-3.';
    if (!q.explanation) return 'Explanation is required.';
    if ((q.type === 'listening' || q.skill === 'Listening') && !q.audio_url) return 'Listening questions require an MP3 audio file.';
    return null;
}

function createOrUpdateQuestion(rawQuestion, actorId) {
    const q = normalizeQuestionPayload({ ...rawQuestion, created_by: actorId });
    const error = validateQuestionPayload(q);
    if (error) {
        const err = new Error(error);
        err.status = 400;
        throw err;
    }
    addQuestion(q);
    saveDatabase();
    return getQuestionById(q.id);
}

function setQuestionActive(id, isActive) {
    db.run('UPDATE questions SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [Number(Boolean(isActive)), id]);
    saveDatabase();
    return true;
}

function importQuestionsBulk(questions, actorId) {
    if (!Array.isArray(questions)) {
        const err = new Error('Questions must be an array.');
        err.status = 400;
        throw err;
    }
    const normalized = questions.map(q => normalizeQuestionPayload({ ...q, created_by: actorId }));
    const firstError = normalized.map(validateQuestionPayload).find(Boolean);
    if (firstError) {
        const err = new Error(firstError);
        err.status = 400;
        throw err;
    }
    db.run('BEGIN TRANSACTION');
    try {
        normalized.forEach(addQuestion);
        db.run('COMMIT');
        saveDatabase();
        return normalized.length;
    } catch (err) {
        db.run('ROLLBACK');
        throw err;
    }
}

function getAdminSummary() {
    const summary = {};
    const scalar = (sql) => {
        const stmt = db.prepare(sql);
        stmt.step();
        const row = stmt.getAsObject();
        stmt.free();
        return Object.values(row)[0] || 0;
    };
    summary.users = scalar('SELECT COUNT(*) as count FROM users');
    summary.questions = scalar('SELECT COUNT(*) as count FROM questions WHERE COALESCE(is_active, 1) = 1');
    summary.inactiveQuestions = scalar('SELECT COUNT(*) as count FROM questions WHERE COALESCE(is_active, 1) = 0');
    summary.results = scalar('SELECT COUNT(*) as count FROM test_history');
    summary.averageScore = Math.round(scalar('SELECT COALESCE(AVG(score), 0) as avg_score FROM test_history'));
    return summary;
}

/* ==========================================================================
   USER / AUTH HELPERS
   ========================================================================== */

function createUser(username, password, nickname, role = 'user') {
    const id = uuidv4();
    const password_hash = bcrypt.hashSync(password, 10);
    const nick = nickname || 'ผู้ใช้งาน';
    const userRole = role === 'admin' ? 'admin' : 'user';

    try {
        db.run(
            'INSERT INTO users (id, username, password_hash, nickname, role) VALUES (?, ?, ?, ?, ?)',
            [id, username, password_hash, nick, userRole]
        );
        saveDatabase();
        return { id, username, nickname: nick, avatar_color: '#1E3A5F', role: userRole };
    } catch (err) {
        if (err.message.includes('UNIQUE constraint')) {
            return null; // username ซ้ำ
        }
        throw err;
    }
}

function ensureDefaultAdmin() {
    const existing = db.prepare('SELECT id, password_hash, role FROM users WHERE username = ? LIMIT 1');
    existing.bind([DEFAULT_ADMIN_USERNAME]);
    const adminExistsAsUser = existing.step();
    const row = adminExistsAsUser ? existing.getAsObject() : null;
    existing.free();

    if (row) {
        // อัปเดตรหัสผ่านให้ตรงกับ ADMIN_PASSWORD ที่ตั้งไว้ใน Environment Variable
        if (process.env.ADMIN_PASSWORD) {
            const matches = bcrypt.compareSync(DEFAULT_ADMIN_PASSWORD, row.password_hash);
            if (!matches) {
                const newHash = bcrypt.hashSync(DEFAULT_ADMIN_PASSWORD, 10);
                db.run('UPDATE users SET password_hash = ?, role = ? WHERE id = ?', [newHash, 'admin', row.id]);
                saveDatabase();
                console.log(`🔐 Updated password for admin user '${DEFAULT_ADMIN_USERNAME}' from environment variable`);
            }
        } else if (row.role !== 'admin') {
            db.run('UPDATE users SET role = ? WHERE id = ?', ['admin', row.id]);
            saveDatabase();
        }
    } else {
        createUser(DEFAULT_ADMIN_USERNAME, DEFAULT_ADMIN_PASSWORD, 'ผู้ดูแลระบบ', 'admin');
    }
}

function authenticateUser(username, password) {
    const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
    stmt.bind([username]);
    if (!stmt.step()) {
        stmt.free();
        return null;
    }
    const user = stmt.getAsObject();
    stmt.free();

    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) return null;

    return {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        avatar_color: user.avatar_color,
        role: user.role || 'user',
        created_at: user.created_at
    };
}

function getUserById(id) {
    const stmt = db.prepare('SELECT id, username, nickname, avatar_color, role, created_at FROM users WHERE id = ?');
    stmt.bind([id]);
    if (stmt.step()) {
        const user = stmt.getAsObject();
        stmt.free();
        return user;
    }
    stmt.free();
    return null;
}

function updateProfile(userId, data) {
    const updates = [];
    const params = [];

    if (data.nickname !== undefined) {
        updates.push('nickname = ?');
        params.push(data.nickname);
    }
    if (data.avatar_color !== undefined) {
        updates.push('avatar_color = ?');
        params.push(data.avatar_color);
    }

    if (updates.length === 0) return false;

    params.push(userId);
    db.run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    saveDatabase();
    return true;
}

/* ==========================================================================
   TEST HISTORY HELPERS
   ========================================================================== */

function saveTestResult(userId, result) {
    const id = result.id || uuidv4();
    db.run(
        'INSERT INTO test_history (id, user_id, date, mode, score, level, time_taken, answers, breakdown, level_breakdown) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
            id,
            userId,
            result.date || new Date().toISOString(),
            result.mode,
            result.score,
            result.level,
            result.timeTaken || 0,
            JSON.stringify(result.answers || []),
            JSON.stringify(result.breakdown || {}),
            JSON.stringify(result.levelBreakdown || [])
        ]
    );
    saveDatabase();
    return id;
}

function getTestHistory(userId) {
    const stmt = db.prepare('SELECT * FROM test_history WHERE user_id = ? ORDER BY date DESC');
    stmt.bind([userId]);
    const results = [];
    while (stmt.step()) {
        const row = stmt.getAsObject();
        results.push({
            id: row.id,
            date: row.date,
            mode: row.mode,
            score: row.score,
            level: row.level,
            timeTaken: row.time_taken,
            answers: JSON.parse(row.answers || '[]'),
            breakdown: JSON.parse(row.breakdown || '{}'),
            levelBreakdown: JSON.parse(row.level_breakdown || '[]')
        });
    }
    stmt.free();
    return results;
}

function deleteTestResult(userId, resultId) {
    db.run('DELETE FROM test_history WHERE id = ? AND user_id = ?', [resultId, userId]);
    saveDatabase();
    return true;
}

function clearTestHistory(userId) {
    db.run('DELETE FROM test_history WHERE user_id = ?', [userId]);
    saveDatabase();
}

/* ==========================================================================
   SESSION STORE (Custom for express-session)
   ========================================================================== */

/**
 * SQLite Session Store สำหรับ express-session
 */
function createSessionStore(session) {
    const Store = session.Store;

    class SQLiteSessionStore extends Store {
        constructor(options) {
            super(options);
            // ลบ sessions ที่หมดอายุทุก 15 นาที
            setInterval(() => this.clearExpired(), 15 * 60 * 1000);
        }

        get(sid, callback) {
            try {
                const stmt = db.prepare('SELECT sess FROM sessions WHERE sid = ? AND expired > datetime(\'now\')');
                stmt.bind([sid]);
                if (stmt.step()) {
                    const row = stmt.getAsObject();
                    stmt.free();
                    callback(null, JSON.parse(row.sess));
                } else {
                    stmt.free();
                    callback(null, null);
                }
            } catch (err) {
                callback(err);
            }
        }

        set(sid, sess, callback) {
            try {
                const maxAge = sess.cookie && sess.cookie.maxAge ? sess.cookie.maxAge : 86400000;
                const expired = new Date(Date.now() + maxAge).toISOString();
                db.run(
                    'INSERT OR REPLACE INTO sessions (sid, sess, expired) VALUES (?, ?, ?)',
                    [sid, JSON.stringify(sess), expired]
                );
                saveDatabase();
                callback(null);
            } catch (err) {
                callback(err);
            }
        }

        destroy(sid, callback) {
            try {
                db.run('DELETE FROM sessions WHERE sid = ?', [sid]);
                saveDatabase();
                callback(null);
            } catch (err) {
                callback(err);
            }
        }

        clearExpired() {
            try {
                db.run("DELETE FROM sessions WHERE expired < datetime('now')");
                saveDatabase();
            } catch (err) {
                console.error('Error clearing expired sessions:', err);
            }
        }
    }

    return SQLiteSessionStore;
}

/* ==========================================================================
   EXPORTS
   ========================================================================== */

module.exports = {
    initDatabase,
    getDb,
    getDataDirectory,
    saveDatabase,
    // Questions
    getAllQuestions,
    getAllQuestionsSanitized,
    getQuestionById,
    getQuestionCount,
    addQuestion,
    addQuestionsBulk,
    getAllQuestionsForAdmin,
    createOrUpdateQuestion,
    setQuestionActive,
    importQuestionsBulk,
    getAdminSummary,
    // Auth
    createUser,
    authenticateUser,
    getUserById,
    updateProfile,
    // History
    saveTestResult,
    getTestHistory,
    deleteTestResult,
    clearTestHistory,
    // Session
    createSessionStore
};
