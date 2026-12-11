#!/usr/bin/env node
// One-time copy of legacy SQLite accounts and test history into DATABASE_URL.
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const separator = trimmed.indexOf('=');
        if (separator < 0) continue;
        const key = trimmed.slice(0, separator).trim();
        const value = trimmed.slice(separator + 1).trim().replace(/^['"]|['"]$/g, '');
        if (key && process.env[key] === undefined) process.env[key] = value;
    }
}

const { pool, initUserDatabase } = require('./user-store');

async function main() {
    const dataDir = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
    const sqlitePath = path.join(dataDir, 'lingua_level.db');
    if (!fs.existsSync(sqlitePath)) throw new Error(`SQLite database not found: ${sqlitePath}`);

    await initUserDatabase();
    const SQL = await initSqlJs();
    const source = new SQL.Database(fs.readFileSync(sqlitePath));
    const readRows = (sql) => {
        const stmt = source.prepare(sql);
        const rows = [];
        while (stmt.step()) rows.push(stmt.getAsObject());
        stmt.free();
        return rows;
    };
    const users = readRows('SELECT id, username, password_hash, nickname, avatar_color, role, created_at FROM users');
    const history = readRows('SELECT id, user_id, date, mode, score, level, time_taken, answers, breakdown, level_breakdown FROM test_history');
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const userIdMap = new Map();
        for (const user of users) {
            const { rows } = await client.query(
                `INSERT INTO users (id, username, password_hash, nickname, avatar_color, role, created_at)
                 VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::timestamptz, NOW()))
                 ON CONFLICT (username) DO UPDATE SET
                    password_hash = EXCLUDED.password_hash,
                    nickname = EXCLUDED.nickname,
                    avatar_color = EXCLUDED.avatar_color,
                    role = EXCLUDED.role
                 RETURNING id`,
                [user.id, user.username, user.password_hash, user.nickname || 'ผู้ใช้งาน', user.avatar_color || '#1E3A5F', user.role || 'user', user.created_at]
            );
            userIdMap.set(user.id, rows[0].id);
        }
        let migratedHistory = 0;
        for (const item of history) {
            const userId = userIdMap.get(item.user_id);
            if (!userId) continue;
            await client.query(
                `INSERT INTO test_history (id, user_id, date, mode, score, level, time_taken, answers, breakdown, level_breakdown)
                 VALUES ($1, $2, COALESCE($3::timestamptz, NOW()), $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb)
                 ON CONFLICT (id) DO NOTHING`,
                [item.id, userId, item.date, item.mode, item.score, item.level, item.time_taken,
                    item.answers || '[]', item.breakdown || '{}', item.level_breakdown || '[]']
            );
            migratedHistory++;
        }
        await client.query('COMMIT');
        console.log(`Migrated ${users.length} user account(s) and ${migratedHistory} test result(s).`);
        console.log('SQLite source was left unchanged.');
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
        source.close();
        await pool.end();
    }
}

main().catch(err => { console.error('User migration failed:', err.message); process.exitCode = 1; });
