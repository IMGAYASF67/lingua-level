#!/usr/bin/env node
/**
 * seed-db.js — Create a clean, publishable seed database.
 *
 * This script exports ONLY questions from the current database into a new
 * sanitized file at data/lingua_level_seed.db.  No users, sessions, test
 * history, or password hashes are included — making it safe to commit to a
 * public GitHub repository.
 *
 * The seed database is loaded automatically at startup when the main database
 * file does not exist (e.g., on the very first deploy with a fresh persistent
 * disk).
 *
 * Usage:
 *   node seed-db.js              # export questions from current DB
 *   node seed-db.js --apply      # copy seed → main DB (dangerous; resets all user data)
 */

const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const MAIN_DB  = path.join(DATA_DIR, 'lingua_level.db');
const SEED_DB  = path.join(DATA_DIR, 'lingua_level_seed.db');

async function exportSeed() {
    const SQL = await initSqlJs();

    if (!fs.existsSync(MAIN_DB)) {
        console.error('❌ Main database not found at', MAIN_DB);
        console.error('   Run "npm start" once to create it, then run this script.');
        process.exit(1);
    }

    const source = new SQL.Database(fs.readFileSync(MAIN_DB));
    const seed   = new SQL.Database();

    // Create a clean questions table
    seed.run(`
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
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            audio_url TEXT,
            audio_filename TEXT,
            audio_mime TEXT,
            audio_size INTEGER DEFAULT 0
        )
    `);

    // Copy all active questions (skip soft-deleted ones)
    const stmt = source.prepare('SELECT * FROM questions WHERE COALESCE(is_active, 1) = 1 ORDER BY id');
    let count = 0;

    seed.run('BEGIN TRANSACTION');
    while (stmt.step()) {
        const q = stmt.getAsObject();
        seed.run(
            `INSERT INTO questions
                (id, type, level, skill, question, options, correct, explanation,
                 difficulty, topic, is_active, created_by, updated_at,
                 audio_url, audio_filename, audio_mime, audio_size)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, CURRENT_TIMESTAMP, ?, ?, ?, ?)`,
            [
                q.id, q.type, q.level, q.skill, q.question, q.options,
                q.correct, q.explanation, q.difficulty || 3, q.topic || '',
                q.audio_url || null, q.audio_filename || null,
                q.audio_mime || null, q.audio_size || 0
            ]
        );
        count++;
    }
    seed.run('COMMIT');
    stmt.free();

    // Write seed file
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(SEED_DB, Buffer.from(seed.export()));

    // Sync audio files from DATA_DIR/uploads/audio to public/uploads/audio so Git tracks them
    const sourceAudioDir = path.join(DATA_DIR, 'uploads', 'audio');
    const targetAudioDir = path.resolve(__dirname, 'public', 'uploads', 'audio');
    if (fs.existsSync(sourceAudioDir)) {
        fs.mkdirSync(targetAudioDir, { recursive: true });
        let audioCopied = 0;
        for (const file of fs.readdirSync(sourceAudioDir)) {
            const src = path.join(sourceAudioDir, file);
            const dst = path.join(targetAudioDir, file);
            if (fs.statSync(src).isFile() && !fs.existsSync(dst)) {
                fs.copyFileSync(src, dst);
                audioCopied++;
            }
        }
        if (audioCopied > 0) {
            console.log(`📁 Synced ${audioCopied} audio file(s) to public/uploads/audio for deployment.`);
        }
    }

    source.close();
    seed.close();

    console.log(`✅ Exported ${count} questions to ${SEED_DB}`);
    console.log('   This file is safe to commit — it contains no user data.');
}

async function applySeed() {
    if (!fs.existsSync(SEED_DB)) {
        console.error('❌ Seed database not found at', SEED_DB);
        console.error('   Run "node seed-db.js" first to create the seed.');
        process.exit(1);
    }
    if (fs.existsSync(MAIN_DB)) {
        console.error('⚠️  Main database already exists. This would DELETE all user data.');
        console.error('   To proceed, delete', MAIN_DB, 'manually, then re-run with --apply.');
        process.exit(1);
    }
    fs.copyFileSync(SEED_DB, MAIN_DB);
    console.log('✅ Seed database applied as main database.');
    console.log('   Start the server to create the admin account automatically.');
}

(async () => {
    const flag = process.argv[2];
    if (flag === '--apply') {
        await applySeed();
    } else {
        await exportSeed();
    }
})();
