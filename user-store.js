const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const localDatabase = require('./database');

const usePostgres = Boolean(process.env.DATABASE_URL);

const pool = usePostgres ? new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX || 5),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
}) : null;

async function initUserDatabase() {
    if (!usePostgres) {
        console.log('ℹ️ DATABASE_URL not set; using local SQLite for users and sessions.');
        return;
    }
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            nickname TEXT NOT NULL DEFAULT 'ผู้ใช้งาน',
            avatar_color TEXT NOT NULL DEFAULT '#1E3A5F',
            role TEXT NOT NULL DEFAULT 'user',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS test_history (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            mode TEXT NOT NULL,
            score INTEGER NOT NULL,
            level TEXT NOT NULL,
            time_taken INTEGER,
            answers JSONB NOT NULL DEFAULT '[]'::jsonb,
            breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
            level_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb
        );
        CREATE INDEX IF NOT EXISTS test_history_user_date_idx ON test_history(user_id, date DESC);
    `);

    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'Admin1234';
    const existing = await pool.query('SELECT id, password_hash, role FROM users WHERE username = $1', [username]);
    if (!existing.rowCount) {
        await createUser(username, password, 'ผู้ดูแลระบบ', 'admin');
    } else {
        const admin = existing.rows[0];
        if (process.env.ADMIN_PASSWORD && !bcrypt.compareSync(password, admin.password_hash)) {
            await pool.query('UPDATE users SET password_hash = $1, role = $2 WHERE id = $3', [bcrypt.hashSync(password, 10), 'admin', admin.id]);
        } else if (admin.role !== 'admin') {
            await pool.query('UPDATE users SET role = $1 WHERE id = $2', ['admin', admin.id]);
        }
    }
}

async function createUser(username, password, nickname, role = 'user') {
    if (!usePostgres) return localDatabase.createUser(username, password, nickname, role);
    const id = uuidv4();
    const userRole = role === 'admin' ? 'admin' : 'user';
    try {
        const { rows } = await pool.query(
            `INSERT INTO users (id, username, password_hash, nickname, role)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, username, nickname, avatar_color, role, created_at`,
            [id, username, bcrypt.hashSync(password, 10), nickname || 'ผู้ใช้งาน', userRole]
        );
        return rows[0];
    } catch (err) {
        if (err.code === '23505') return null;
        throw err;
    }
}

async function authenticateUser(username, password) {
    if (!usePostgres) return localDatabase.authenticateUser(username, password);
    const { rows } = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    const user = rows[0];
    if (!user || !bcrypt.compareSync(password, user.password_hash)) return null;
    const { password_hash, ...publicUser } = user;
    return publicUser;
}

async function getUserById(id) {
    if (!usePostgres) return localDatabase.getUserById(id);
    const { rows } = await pool.query(
        'SELECT id, username, nickname, avatar_color, role, created_at FROM users WHERE id = $1', [id]
    );
    return rows[0] || null;
}

async function updateProfile(userId, data) {
    if (!usePostgres) return localDatabase.updateProfile(userId, data);
    const fields = [];
    const values = [];
    if (data.nickname !== undefined) { values.push(data.nickname); fields.push(`nickname = $${values.length}`); }
    if (data.avatar_color !== undefined) { values.push(data.avatar_color); fields.push(`avatar_color = $${values.length}`); }
    if (!fields.length) return false;
    values.push(userId);
    await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id = $${values.length}`, values);
    return true;
}

async function saveTestResult(userId, result) {
    if (!usePostgres) return localDatabase.saveTestResult(userId, result);
    const id = result.id || uuidv4();
    await pool.query(
        `INSERT INTO test_history (id, user_id, date, mode, score, level, time_taken, answers, breakdown, level_breakdown)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb)`,
        [id, userId, result.date || new Date().toISOString(), result.mode, result.score, result.level,
            result.timeTaken || 0, JSON.stringify(result.answers || []), JSON.stringify(result.breakdown || {}),
            JSON.stringify(result.levelBreakdown || [])]
    );
    return id;
}

async function getTestHistory(userId) {
    if (!usePostgres) return localDatabase.getTestHistory(userId);
    const { rows } = await pool.query('SELECT * FROM test_history WHERE user_id = $1 ORDER BY date DESC', [userId]);
    return rows.map(row => ({
        id: row.id, date: row.date, mode: row.mode, score: row.score, level: row.level,
        timeTaken: row.time_taken, answers: row.answers, breakdown: row.breakdown, levelBreakdown: row.level_breakdown
    }));
}

async function deleteTestResult(userId, resultId) {
    if (!usePostgres) return localDatabase.deleteTestResult(userId, resultId);
    await pool.query('DELETE FROM test_history WHERE id = $1 AND user_id = $2', [resultId, userId]);
}

async function clearTestHistory(userId) {
    if (!usePostgres) return localDatabase.clearTestHistory(userId);
    await pool.query('DELETE FROM test_history WHERE user_id = $1', [userId]);
}

async function getUserSummary() {
    if (!usePostgres) {
        const summary = localDatabase.getAdminSummary();
        return { users: summary.users, results: summary.results, averageScore: summary.averageScore };
    }
    const { rows } = await pool.query(`
        SELECT (SELECT COUNT(*) FROM users)::int AS users,
               (SELECT COUNT(*) FROM test_history)::int AS results,
               COALESCE((SELECT ROUND(AVG(score)) FROM test_history), 0)::int AS "averageScore"
    `);
    return rows[0];
}

module.exports = {
    pool, usePostgres, initUserDatabase, createUser, authenticateUser, getUserById, updateProfile,
    saveTestResult, getTestHistory, deleteTestResult, clearTestHistory, getUserSummary
};
