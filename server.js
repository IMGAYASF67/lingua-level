const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const session = require('express-session');

function loadEnvFile() {
    const envPath = path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return;
        const eq = trimmed.indexOf('=');
        if (eq === -1) return;
        const key = trimmed.slice(0, eq).trim();
        const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (key && process.env[key] === undefined) process.env[key] = value;
    });
}

loadEnvFile();

const {
    initDatabase,
    getAllQuestions,
    getAllQuestionsSanitized,
    getDataDirectory,
    getQuestionById,
    getAllQuestionsForAdmin,
    createOrUpdateQuestion,
    setQuestionActive,
    importQuestionsBulk,
    getAdminSummary,
    createUser,
    authenticateUser,
    getUserById,
    updateProfile,
    saveTestResult,
    getTestHistory,
    deleteTestResult,
    clearTestHistory,
    createSessionStore
} = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const DEV_SESSION_SECRET = 'change-this-lingua-level-dev-secret';
const SESSION_SECRET = process.env.SESSION_SECRET || DEV_SESSION_SECRET;
const configuredOrigins = process.env.ALLOWED_ORIGINS || (IS_PRODUCTION ? '' : `http://localhost:${PORT},http://127.0.0.1:${PORT}`);
const allowedOrigins = configuredOrigins
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = getDataDirectory();
const AUDIO_UPLOAD_DIR = path.join(DATA_DIR, 'uploads', 'audio');
const LEGACY_AUDIO_UPLOAD_DIR = path.join(PUBLIC_DIR, 'uploads', 'audio');

function ensureProductionConfig() {
    if (!IS_PRODUCTION) return;

    const missing = [];
    if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === DEV_SESSION_SECRET) missing.push('SESSION_SECRET');
    if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === 'Admin1234') missing.push('ADMIN_PASSWORD');
    if (!process.env.ALLOWED_ORIGINS) missing.push('ALLOWED_ORIGINS');
    if (missing.length) {
        throw new Error(`Missing or unsafe production configuration: ${missing.join(', ')}`);
    }
}

ensureProductionConfig();

if (IS_PRODUCTION) {
    // Required when HTTPS is terminated by a hosting provider's reverse proxy.
    app.set('trust proxy', 1);
}

app.disable('x-powered-by');
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com data:; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'"
    );
    next();
});

app.use(cors({
    credentials: true,
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    }
}));
app.use(express.json({ limit: '1mb' }));
// Current uploads live beside the database so one persistent disk preserves both.
app.use('/uploads/audio', express.static(AUDIO_UPLOAD_DIR));
// Keep existing local uploads working while they are copied to DATA_DIR on startup.
if (path.resolve(AUDIO_UPLOAD_DIR) !== path.resolve(LEGACY_AUDIO_UPLOAD_DIR)) {
    app.use('/uploads/audio', express.static(LEGACY_AUDIO_UPLOAD_DIR));
}
app.use(express.static(PUBLIC_DIR));

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    message: { error: 'Too many requests from this IP, please try again after 15 minutes' },
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/', apiLimiter);

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: { error: 'Too many login attempts. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});

/* === Helper === */
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const LEVEL_INDEX = LEVEL_ORDER.reduce((acc, level, index) => ({ ...acc, [level]: index }), {});
const SKILLS = ['Grammar', 'Vocabulary', 'Reading Comprehension', 'Listening'];
const SKILL_KEY = {
    Grammar: 'grammar',
    Vocabulary: 'vocab',
    'Reading Comprehension': 'reading',
    Listening: 'listening'
};
const LEVEL_THRESHOLDS = {
    A1: 0.55,
    A2: 0.58,
    B1: 0.60,
    B2: 0.62,
    C1: 0.65,
    C2: 0.68
};
const LEVEL_GUIDANCE = {
    A1: {
        bandDescription: 'Foundation level. The learner can handle familiar phrases and simple everyday meaning.',
        recommendation: 'Build daily vocabulary, present simple, and short listening clips before moving to longer passages.'
    },
    A2: {
        bandDescription: 'Basic user. The learner can communicate in routine situations with familiar topics.',
        recommendation: 'Practice short conversations, past/future forms, and common functional vocabulary.'
    },
    B1: {
        bandDescription: 'Independent starter. The learner can understand main points and explain familiar experiences.',
        recommendation: 'Increase mixed-skill practice with paragraph reading, everyday listening, and error correction.'
    },
    B2: {
        bandDescription: 'Independent user. The learner can process more complex ideas and communicate with confidence.',
        recommendation: 'Train inference, academic vocabulary, and longer listening tasks with note-taking.'
    },
    C1: {
        bandDescription: 'Advanced user. The learner handles demanding language with strong control and nuance.',
        recommendation: 'Focus on precision, idioms, formal register, and extended listening from lectures or interviews.'
    },
    C2: {
        bandDescription: 'Mastery range. The learner shows near-native control across complex language tasks.',
        recommendation: 'Maintain accuracy with authentic materials, advanced discourse, and subtle meaning differences.'
    }
};
const BATCH_SIZE = 5;
const MAX_AUDIO_UPLOAD_BYTES = 20 * 1024 * 1024;
function migrateLegacyAudioFiles() {
    if (path.resolve(AUDIO_UPLOAD_DIR) === path.resolve(LEGACY_AUDIO_UPLOAD_DIR) || !fs.existsSync(LEGACY_AUDIO_UPLOAD_DIR)) return;
    fs.mkdirSync(AUDIO_UPLOAD_DIR, { recursive: true });
    let copied = 0;
    for (const entry of fs.readdirSync(LEGACY_AUDIO_UPLOAD_DIR, { withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const source = path.join(LEGACY_AUDIO_UPLOAD_DIR, entry.name);
        const destination = path.join(AUDIO_UPLOAD_DIR, entry.name);
        if (!fs.existsSync(destination)) {
            fs.copyFileSync(source, destination);
            copied += 1;
        }
    }
    if (copied) console.log(`📁 Copied ${copied} legacy audio file(s) to persistent storage`);
}

function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function requireAuth(req, res, next) {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อน' });
    }
    const user = getUserById(req.session.userId);
    if (!user) {
        req.session.destroy(() => {});
        return res.status(401).json({ error: 'Session expired. Please login again.' });
    }
    req.currentUser = user;
    next();
}

function requireAdmin(req, res, next) {
    requireAuth(req, res, () => {
        if (!req.currentUser || req.currentUser.role !== 'admin') {
            return res.status(403).json({ error: 'Admin access required.' });
        }
        next();
    });
}

function isStrongPassword(password) {
    return typeof password === 'string'
        && password.length >= 8
        && /[A-Za-z]/.test(password)
        && /\d/.test(password);
}

function cleanNickname(nickname) {
    if (nickname === undefined || nickname === null) return undefined;
    const value = String(nickname).trim();
    if (!value) return undefined;
    return value.slice(0, 40);
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function normalizeSkill(skill, type) {
    if (skill === 'Reading' || type === 'reading') return 'Reading Comprehension';
    if (skill === 'Listening' || type === 'listening') return 'Listening';
    if (skill === 'Vocabulary' || type === 'vocabulary') return 'Vocabulary';
    return 'Grammar';
}

function skillKey(skill) {
    return SKILL_KEY[skill] || String(skill || 'Grammar').toLowerCase().replace(/\s+/g, '_');
}

function questionWeight(question) {
    const levelIdx = LEVEL_INDEX[question.level] ?? 0;
    const difficulty = clamp(Number(question.difficulty || 3), 1, 5);
    return 1 + (levelIdx * 0.35) + ((difficulty - 3) * 0.12);
}

function emptySkillStats() {
    return SKILLS.reduce((acc, skill) => {
        acc[skill] = { name: skill, correct: 0, total: 0, pct: 0 };
        return acc;
    }, {});
}

function emptyLevelStats() {
    return LEVEL_ORDER.reduce((acc, level) => {
        acc[level] = {
            level,
            correct: 0,
            total: 0,
            pct: 0,
            threshold: Math.round((LEVEL_THRESHOLDS[level] || 0.6) * 100),
            passed: false
        };
        return acc;
    }, {});
}

function buildAssessment(submissions) {
    const skillStats = emptySkillStats();
    const levelStats = emptyLevelStats();
    const results = [];
    let correct = 0;
    let total = 0;
    let answeredCount = 0;
    let weightedIndexSum = 0;
    let totalWeight = 0;

    submissions.forEach(sub => {
        const question = getQuestionById(sub.id);
        if (!question) {
            results.push({ id: sub.id, error: 'Question not found' });
            return;
        }

        const userAnswer = Number.isInteger(Number(sub.answer)) ? Number(sub.answer) : -1;
        const isAnswered = userAnswer >= 0;
        const isCorrect = isAnswered && userAnswer === Number(question.correct);
        const skill = normalizeSkill(question.skill, question.type);
        const weight = questionWeight(question);
        const levelIdx = LEVEL_INDEX[question.level] ?? 0;

        total++;
        if (isAnswered) answeredCount++;
        if (isCorrect) correct++;

        const s = skillStats[skill] || (skillStats[skill] = { name: skill, correct: 0, total: 0, pct: 0 });
        s.total++;
        if (isCorrect) s.correct++;

        const l = levelStats[question.level] || (levelStats[question.level] = {
            level: question.level,
            correct: 0,
            total: 0,
            pct: 0,
            threshold: Math.round((LEVEL_THRESHOLDS[question.level] || 0.6) * 100),
            passed: false
        });
        l.total++;
        if (isCorrect) l.correct++;

        const difficulty = clamp(Number(question.difficulty || 3), 1, 5);
        const answerDelta = isCorrect
            ? 0.45 + Math.max(0, difficulty - 3) * 0.06
            : -0.65 - Math.max(0, difficulty - 3) * 0.05;
        weightedIndexSum += (levelIdx + answerDelta) * weight;
        totalWeight += weight;

        results.push({
            id: question.id,
            isCorrect,
            userAnswer,
            correctAnswer: question.correct,
            explanation: question.explanation,
            level: question.level,
            skill,
            type: question.type,
            difficulty: question.difficulty || 3,
            topic: question.topic || '',
            question: question.question,
            options: question.options,
            audio_url: question.audio_url || '',
            audio_filename: question.audio_filename || ''
        });
    });

    SKILLS.forEach(skill => {
        const stat = skillStats[skill];
        stat.pct = stat.total ? Math.round((stat.correct / stat.total) * 100) : 0;
    });

    let highestPassedIdx = 0;
    let firstWeakLowerIdx = null;
    const levelBreakdown = LEVEL_ORDER.map(level => {
        const stat = levelStats[level];
        stat.pct = stat.total ? Math.round((stat.correct / stat.total) * 100) : 0;
        stat.passed = stat.total > 0 && (stat.correct / stat.total) >= (LEVEL_THRESHOLDS[level] || 0.6);
        if (stat.passed) highestPassedIdx = Math.max(highestPassedIdx, LEVEL_INDEX[level]);
        if (stat.total >= 2 && stat.pct < 45 && firstWeakLowerIdx === null) firstWeakLowerIdx = LEVEL_INDEX[level];
        return stat;
    });

    let estimatedLevelIdx = totalWeight ? Math.round(weightedIndexSum / totalWeight) : 0;
    estimatedLevelIdx = clamp(estimatedLevelIdx, 0, LEVEL_ORDER.length - 1);
    estimatedLevelIdx = Math.max(estimatedLevelIdx, highestPassedIdx);
    if (firstWeakLowerIdx !== null) estimatedLevelIdx = Math.min(estimatedLevelIdx, firstWeakLowerIdx);
    if (answeredCount < 8) estimatedLevelIdx = Math.min(estimatedLevelIdx, 2);

    const level = LEVEL_ORDER[estimatedLevelIdx];
    const score = total ? Math.round((correct / total) * 100) : 0;
    const skillScores = Object.fromEntries(SKILLS.map(skill => [skillKey(skill), skillStats[skill]?.pct || 0]));
    const skillCoverage = SKILLS.filter(skill => (skillStats[skill]?.total || 0) > 0).length;
    const levelCoverage = levelBreakdown.filter(item => item.total > 0).length;
    const unanswered = Math.max(0, total - answeredCount);
    const confidence = Math.round(clamp(
        38 + Math.min(35, answeredCount * 1.1) + skillCoverage * 5 + levelCoverage * 3 - unanswered * 1.2,
        35,
        96
    ));
    const sortedSkills = Object.values(skillStats)
        .filter(item => item.total > 0)
        .sort((a, b) => b.pct - a.pct);
    const strengths = sortedSkills.slice(0, 2).map(item => item.name);
    const weaknesses = [...sortedSkills].reverse().slice(0, 2).map(item => item.name);
    const guidance = LEVEL_GUIDANCE[level] || LEVEL_GUIDANCE.A1;

    return {
        results,
        assessment: {
            level,
            estimatedLevelIdx,
            levelName: guidance.bandDescription,
            score,
            correct,
            total,
            answeredCount,
            confidence,
            skillScores,
            skillBreakdown: Object.fromEntries(SKILLS.map(skill => [skillKey(skill), skillStats[skill]])),
            levelBreakdown,
            strengths,
            weaknesses,
            bandDescription: guidance.bandDescription,
            recommendation: guidance.recommendation
        }
    };
}

function getSkillTargets(mode, availableSkills) {
    const hasListening = availableSkills.includes('Listening');
    if (mode === 'full') {
        return hasListening
            ? { Grammar: 13, Vocabulary: 13, 'Reading Comprehension': 12, Listening: 12 }
            : { Grammar: 17, Vocabulary: 17, 'Reading Comprehension': 16 };
    }
    return hasListening
        ? { Grammar: 8, Vocabulary: 8, 'Reading Comprehension': 8, Listening: 6 }
        : { Grammar: 10, Vocabulary: 10, 'Reading Comprehension': 10 };
}

function pickAdaptiveBatch(submissions, currentLevelIdx, mode) {
    const allQuestions = getAllQuestions();
    const usedIds = new Set((submissions || []).filter(s => s && s.id !== undefined).map(s => Number(s.id)));
    const allAvailable = allQuestions.filter(q => !usedIds.has(Number(q.id)));
    const availableSkills = SKILLS.filter(skill => allAvailable.some(q => normalizeSkill(q.skill, q.type) === skill));
    const selectableSkills = availableSkills.length ? availableSkills : SKILLS.filter(skill => skill !== 'Listening');
    const targets = getSkillTargets(mode, selectableSkills);
    const validSubmissions = (submissions || []).filter(s => s && s.id !== undefined && s.answer !== -1);
    let estimatedLevelIdx = Number.isInteger(Number(currentLevelIdx)) ? Number(currentLevelIdx) : 2;

    if (validSubmissions.length > 0) {
        const { assessment } = buildAssessment(validSubmissions);
        estimatedLevelIdx = assessment.estimatedLevelIdx;
    }
    estimatedLevelIdx = clamp(estimatedLevelIdx, 0, LEVEL_ORDER.length - 1);

    const answeredSkillCounts = selectableSkills.reduce((acc, skill) => ({ ...acc, [skill]: 0 }), {});
    (submissions || []).forEach(sub => {
        const question = sub && sub.id !== undefined ? getQuestionById(sub.id) : null;
        if (!question) return;
        const skill = normalizeSkill(question.skill, question.type);
        if (answeredSkillCounts[skill] !== undefined) answeredSkillCounts[skill]++;
    });

    const selected = [];
    const selectedIds = new Set();
    const candidateLevels = [
        LEVEL_ORDER[estimatedLevelIdx],
        estimatedLevelIdx < LEVEL_ORDER.length - 1 ? LEVEL_ORDER[estimatedLevelIdx + 1] : null,
        estimatedLevelIdx > 0 ? LEVEL_ORDER[estimatedLevelIdx - 1] : null
    ].filter(Boolean);

    function preferredSkills() {
        return [...selectableSkills].sort((a, b) => {
            const deficitA = (targets[a] || 0) - ((answeredSkillCounts[a] || 0) + selected.filter(q => normalizeSkill(q.skill, q.type) === a).length);
            const deficitB = (targets[b] || 0) - ((answeredSkillCounts[b] || 0) + selected.filter(q => normalizeSkill(q.skill, q.type) === b).length);
            return deficitB - deficitA;
        });
    }

    function takeOne(levels, skills) {
        for (const level of levels) {
            for (const skill of skills) {
                const pool = allAvailable.filter(q =>
                    !selectedIds.has(Number(q.id)) &&
                    q.level === level &&
                    normalizeSkill(q.skill, q.type) === skill
                );
                if (pool.length) {
                    shuffle(pool);
                    const picked = pool[0];
                    selected.push(picked);
                    selectedIds.add(Number(picked.id));
                    return true;
                }
            }
        }
        return false;
    }

    const levelPlan = [
        [LEVEL_ORDER[estimatedLevelIdx]],
        [LEVEL_ORDER[estimatedLevelIdx]],
        [LEVEL_ORDER[estimatedLevelIdx]],
        estimatedLevelIdx < LEVEL_ORDER.length - 1 ? [LEVEL_ORDER[estimatedLevelIdx + 1]] : candidateLevels,
        estimatedLevelIdx > 0 ? [LEVEL_ORDER[estimatedLevelIdx - 1]] : candidateLevels
    ];

    for (const levels of levelPlan) {
        const reserveListeningSlot = selectableSkills.includes('Listening') &&
            !selected.some(q => normalizeSkill(q.skill, q.type) === 'Listening');
        if (selected.length >= (reserveListeningSlot ? BATCH_SIZE - 1 : BATCH_SIZE)) break;
        takeOne(levels, preferredSkills());
    }
    if (
        selected.length < BATCH_SIZE &&
        selectableSkills.includes('Listening') &&
        !selected.some(q => normalizeSkill(q.skill, q.type) === 'Listening')
    ) {
        takeOne(candidateLevels, ['Listening']) || takeOne(LEVEL_ORDER, ['Listening']);
    }
    while (selected.length < BATCH_SIZE && takeOne(candidateLevels, preferredSkills())) {}
    while (selected.length < BATCH_SIZE && takeOne(LEVEL_ORDER, preferredSkills())) {}

    const sanitizedBatch = shuffle(selected).map(q => {
        const { correct, explanation, ...safeData } = q;
        safeData.skill = normalizeSkill(safeData.skill, safeData.type);
        safeData.audio_url = safeData.audio_url || '';
        safeData.audio_filename = safeData.audio_filename || '';
        return safeData;
    });

    return { batch: sanitizedBatch, estimatedLevelIdx };
}

function safeAudioFilename(originalName) {
    const rawName = String(originalName || 'listening-audio.mp3');
    const baseName = path.basename(rawName).replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
    const withExtension = baseName.toLowerCase().endsWith('.mp3') ? baseName : `${baseName || 'listening-audio'}.mp3`;
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${withExtension}`;
}

/* === Start Server (async — DB + session ก่อน routes) === */
async function startServer() {
    await initDatabase();
    migrateLegacyAudioFiles();
    console.log('✅ Database initialized');

    // Session middleware — ต้องอยู่ก่อน routes
    const SQLiteSessionStore = createSessionStore(session);
    app.use(session({
        store: new SQLiteSessionStore(),
        secret: SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: {
            maxAge: 30 * 24 * 60 * 60 * 1000,
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production'
        }
    }));

    // ==================== AUTH ====================
    app.post('/api/auth/register', authLimiter, (req, res) => {
        const { username, password, nickname } = req.body;
        if (!username || !password) return res.status(400).json({ error: 'กรุณากรอก username และ password' });
        if (username.length < 3 || username.length > 30) return res.status(400).json({ error: 'Username ต้องมี 3-30 ตัวอักษร' });
        if (!isStrongPassword(password)) return res.status(400).json({ error: 'Password ต้องมีอย่างน้อย 8 ตัวอักษร และมีทั้งตัวอักษรกับตัวเลข' });
        if (!/^[a-zA-Z0-9_-]+$/.test(username)) return res.status(400).json({ error: 'Username ใช้ได้แค่ตัวอักษรภาษาอังกฤษ, ตัวเลข, _ และ -' });
        const user = createUser(username, password, cleanNickname(nickname));
        if (!user) return res.status(409).json({ error: 'Username นี้ถูกใช้แล้ว' });
        req.session.userId = user.id;
        res.json({ success: true, user });
    });

    app.post('/api/auth/login', authLimiter, (req, res) => {
        const { username, password } = req.body;
        if (!username || !password) return res.status(400).json({ error: 'กรุณากรอก username และ password' });
        const user = authenticateUser(username, password);
        if (!user) return res.status(401).json({ error: 'Username หรือ Password ไม่ถูกต้อง' });
        req.session.userId = user.id;
        res.json({ success: true, user });
    });

    app.post('/api/auth/logout', (req, res) => {
        req.session.destroy((err) => {
            if (err) return res.status(500).json({ error: 'ไม่สามารถออกจากระบบได้' });
            res.clearCookie('connect.sid');
            res.json({ success: true });
        });
    });

    app.get('/api/auth/me', (req, res) => {
        if (!req.session || !req.session.userId) return res.json({ user: null });
        const user = getUserById(req.session.userId);
        if (!user) { req.session.destroy(() => {}); return res.json({ user: null }); }
        res.json({ user });
    });

    // ==================== PROFILE ====================
    app.get('/api/profile', requireAuth, (req, res) => {
        res.json({ profile: req.currentUser });
    });

    app.put('/api/profile', requireAuth, (req, res) => {
        const { nickname, avatar_color } = req.body;
        const profileUpdate = {
            nickname: cleanNickname(nickname),
            avatar_color: /^#[0-9A-Fa-f]{6}$/.test(String(avatar_color || '')) ? avatar_color : undefined
        };
        updateProfile(req.session.userId, profileUpdate);
        const user = getUserById(req.session.userId);
        res.json({ success: true, profile: user });
    });

    // ==================== HISTORY ====================
    app.post('/api/history/save', requireAuth, (req, res) => {
        const { result } = req.body;
        if (!result) return res.status(400).json({ error: 'Missing result data' });
        try {
            const id = saveTestResult(req.session.userId, result);
            res.json({ success: true, id });
        } catch (err) { res.status(500).json({ error: 'ไม่สามารถบันทึกผลได้' }); }
    });

    app.get('/api/history', requireAuth, (req, res) => {
        res.json({ history: getTestHistory(req.session.userId) });
    });

    app.delete('/api/history/:id', requireAuth, (req, res) => {
        deleteTestResult(req.session.userId, req.params.id);
        res.json({ success: true });
    });

    app.delete('/api/history', requireAuth, (req, res) => {
        clearTestHistory(req.session.userId);
        res.json({ success: true });
    });

    // ==================== ADMIN ====================
    app.get('/api/admin/summary', requireAdmin, (req, res) => {
        res.json({ summary: getAdminSummary(), admin: req.currentUser });
    });

    app.post('/api/admin/audio', requireAdmin, express.raw({
        type: ['audio/mpeg', 'audio/mp3', 'application/octet-stream'],
        limit: MAX_AUDIO_UPLOAD_BYTES
    }), (req, res) => {
        try {
            const contentType = String(req.get('Content-Type') || 'audio/mpeg').toLowerCase();
            const originalName = String(req.get('X-Filename') || 'listening-audio.mp3');
            const isMp3Name = originalName.toLowerCase().endsWith('.mp3');
            const isMp3Mime = contentType.includes('mpeg') || contentType.includes('mp3') || contentType.includes('octet-stream');
            if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
                return res.status(400).json({ error: 'Missing MP3 file body.' });
            }
            if (req.body.length > MAX_AUDIO_UPLOAD_BYTES) {
                return res.status(413).json({ error: 'MP3 file is too large. Maximum size is 20MB.' });
            }
            if (!isMp3Name && !isMp3Mime) {
                return res.status(400).json({ error: 'Only MP3 audio files are supported.' });
            }

            fs.mkdirSync(AUDIO_UPLOAD_DIR, { recursive: true });
            const filename = safeAudioFilename(originalName);
            const filePath = path.join(AUDIO_UPLOAD_DIR, filename);
            fs.writeFileSync(filePath, req.body);
            res.status(201).json({
                success: true,
                audio: {
                    url: `/uploads/audio/${filename}`,
                    filename: originalName,
                    mime: contentType.includes('octet-stream') ? 'audio/mpeg' : contentType,
                    size: req.body.length
                }
            });
        } catch (err) {
            res.status(500).json({ error: err.message || 'Unable to upload audio.' });
        }
    });

    app.get('/api/admin/questions', requireAdmin, (req, res) => {
        res.json({ questions: getAllQuestionsForAdmin() });
    });

    app.post('/api/admin/questions', requireAdmin, (req, res) => {
        try {
            const question = createOrUpdateQuestion(req.body, req.currentUser.id);
            res.status(201).json({ success: true, question });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message || 'Unable to save question.' });
        }
    });

    app.put('/api/admin/questions/:id', requireAdmin, (req, res) => {
        try {
            const question = createOrUpdateQuestion({ ...req.body, id: req.params.id }, req.currentUser.id);
            res.json({ success: true, question });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message || 'Unable to update question.' });
        }
    });

    app.delete('/api/admin/questions/:id', requireAdmin, (req, res) => {
        setQuestionActive(req.params.id, false);
        res.json({ success: true });
    });

    app.post('/api/admin/questions/:id/restore', requireAdmin, (req, res) => {
        setQuestionActive(req.params.id, true);
        res.json({ success: true });
    });

    app.post('/api/admin/questions/import', requireAdmin, (req, res) => {
        try {
            const count = importQuestionsBulk(req.body.questions, req.currentUser.id);
            res.json({ success: true, count });
        } catch (err) {
            res.status(err.status || 500).json({ error: err.message || 'Unable to import questions.' });
        }
    });

    // ==================== QUESTIONS (เดิม) ====================
    app.get('/api/questions', (req, res) => {
        res.json(getAllQuestionsSanitized());
    });

    app.post('/api/check-single', (req, res) => {
        const { id, answer } = req.body;
        if (id === undefined || answer === undefined) return res.status(400).json({ error: 'Missing id or answer' });
        const question = getQuestionById(id);
        if (!question) return res.status(404).json({ error: 'Question not found' });
        res.json({ id, isCorrect: question.correct === answer, correctAnswer: question.correct, explanation: question.explanation });
    });

    app.post('/api/evaluate-answers', (req, res) => {
        const { submissions } = req.body;
        if (!Array.isArray(submissions)) return res.status(400).json({ error: 'Invalid submissions format.' });
        const { results, assessment } = buildAssessment(submissions);
        res.json({ results, score: assessment.correct, assessment });
    });

    // ==================== CAT ====================
    app.post('/api/next-batch', (req, res) => {
        const { submissions = [], currentLevelIdx, mode = 'normal' } = req.body || {};
        if (!Array.isArray(submissions)) return res.status(400).json({ error: 'Invalid submissions format.' });
        res.json(pickAdaptiveBatch(submissions, currentLevelIdx, mode));
    });

    // ==================== START ====================
    const questions = getAllQuestions();
    console.log(`📦 Loaded ${questions.length} questions from database`);

    app.listen(PORT, () => {
        console.log(`🚀 Server is running on http://localhost:${PORT}`);
    });
}

startServer().catch(err => { console.error('❌ Failed to start server:', err); process.exit(1); });
