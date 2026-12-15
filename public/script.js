/* ==========================================================================
   CEFR DATA & CONSTANTS
   ========================================================================== */
const CEFR = [
    { level: "A1", name: "Beginner", color: "#E74C3C", desc: "เข้าใจและใช้ประโยคง่ายๆ ในชีวิตประจำวัน แนะนำตัวเองได้", ability: "สั่งอาหาร ทักทาย บอกชื่อ-ที่อยู่" },
    { level: "A2", name: "Elementary", color: "#E67E22", desc: "สื่อสารเรื่องง่ายๆ ที่เป็นกิจวัตร แลกเปลี่ยนข้อมูลพื้นฐานได้", ability: "ซื้อของ ถามทาง เล่าเรื่องราวง่ายๆ" },
    { level: "B1", name: "Intermediate", color: "#F5A623", desc: "เข้าใจใจความสำคัญของเรื่องที่คุ้นเคย สื่อสารในสถานการณ์ท่องเที่ยว", ability: "เขียนเรียงความง่ายๆ อธิบายประสบการณ์" },
    { level: "B2", name: "Upper-Intermediate", color: "#2E86C1", desc: "เข้าใจเนื้อหาที่ซับซ้อน สื่อสารกับเจ้าของภาษาได้อย่างคล่องแคล่ว", ability: "อภิปราย ให้เหตุผล เขียนรายงาน" },
    { level: "C1", name: "Advanced", color: "#27AE60", desc: "ใช้ภาษาอย่างคล่องแคล่วในบริบทวิชาการและวิชาชีพ", ability: "นำเสนองานวิชาการ เขียนบทความ" },
    { level: "C2", name: "Mastery", color: "#8E44AD", desc: "เข้าใจทุกอย่างที่อ่านและฟัง สื่อสารได้ใกล้เคียงเจ้าของภาษา", ability: "อ่านวรรณกรรม แปลภาษา เขียนงานวิจัย" }
];

const MODES = [
    { id: "practice", icon: '<i class="fas fa-book-open"></i>', color: "var(--success)", title: "ฝึกซ้อม (Practice)", desc: "ฝึกทำได้ไม่จำกัด รู้คำตอบทันที ไม่มีเวลา", detail: "ไม่จำกัดข้อ | ไม่จำกัดเวลา | เฉลยทันที", suitable: "เหมาะสำหรับผู้เริ่มต้นหรือต้องการฝึกฝน", btn: "เริ่มฝึก", qCount: "ไม่จำกัด", time: "ไม่จำกัด" },
    { id: "normal", icon: '<i class="fas fa-clock"></i>', color: "var(--primary)", title: "ทดสอบปกติ (Normal)", desc: "ทดสอบมาตรฐาน ใช้เวลาประมาณ 50 นาที", detail: "30 ข้อ | 50 นาที | ครอบคลุมทุกระดับ", suitable: "เหมาะสำหรับผู้ที่ต้องการทราบระดับ", btn: "เริ่มทดสอบ", qCount: "30 ข้อ", time: "50 นาที", featured: true },
    { id: "full", icon: '<i class="fas fa-trophy"></i>', color: "#8E44AD", title: "ทดสอบเต็มรูปแบบ (Full Test)", desc: "ครอบคลุมทุกทักษะ แม่นยำที่สุด ใช้เวลา 90 นาที", detail: "50 ข้อ | 90 นาที | แม่นยำสูงสุด", suitable: "เหมาะสำหรับผู้ที่ต้องการผลที่แม่นยำ", btn: "เริ่ม Full Test", qCount: "50 ข้อ", time: "90 นาที" }
];

const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const BATCH_SIZE = 5;
const SKILL_CONFIG = [
    { key: 'grammar', name: 'Grammar', skill: 'Grammar', type: 'grammar', icon: 'fa-spell-check', color: 'var(--primary)', action: 'Review tense, sentence structure, and error spotting for 15 minutes a day.' },
    { key: 'vocab', name: 'Vocabulary', skill: 'Vocabulary', type: 'vocabulary', icon: 'fa-layer-group', color: 'var(--accent)', action: 'Build a word journal with synonym, collocation, and phrasal verb notes.' },
    { key: 'reading', name: 'Reading', skill: 'Reading Comprehension', type: 'reading', icon: 'fa-book-open-reader', color: 'var(--success)', action: 'Read short passages with timed main idea and inference practice.' },
    { key: 'listening', name: 'Listening', skill: 'Listening', type: 'listening', icon: 'fa-headphones', color: '#0f766e', action: 'Listen to short clips twice, then summarize speaker intent and key details.' }
];

/* ==========================================================================
   GLOBAL STATE
   ========================================================================== */
let Q = [];
let currentPage = 'home', selectedMode = null, quizQuestions = [], currentQIdx = 0, userAnswers = [];
let timerInterval = null, timeLeft = 0, startTime = 0;
let practiceCorrect = 0, practiceTotal = 0, testInProgress = false, isGeneratingBatch = false;

// Practice State
let practiceUsedIds = new Set();

// Answer timestamp tracking — records when each answer was given (ms since epoch)
let answerTimestamps = [];

// CAT State (Simplified - logic moved to backend)
let catEstimatedLevel = 2; // index into LEVEL_ORDER, starts at B1
let catTotalBatches = 6; // 6 for normal (30 qs), 10 for full (50 qs)
let catCurrentBatch = 0;

// Auth State
let currentUser = null; // { id, username, nickname, avatar_color }
let currentAdminQuestions = [];
let adminEditingQuestionId = null;
let adminSearchTerm = '';
let adminSkillFilter = 'all';
let lastResultForCertificate = null;


/* ==========================================================================
   🎮 SOUND EFFECTS & GAMIFIED JUICE (Web Audio API & Confetti)
   ========================================================================== */
let isSoundEnabled = localStorage.getItem('lingua_sound') !== 'false';

const SoundFX = {
    ctx: null,
    init() {
        if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    },
    playNote(freq, type, startTime, duration, startVol = 0.15) {
        if (!isSoundEnabled) return;
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime + startTime);
            gain.gain.setValueAtTime(0.001, this.ctx.currentTime + startTime);
            gain.gain.exponentialRampToValueAtTime(startVol, this.ctx.currentTime + startTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + startTime + duration);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(this.ctx.currentTime + startTime);
            osc.stop(this.ctx.currentTime + startTime + duration + 0.05);
        } catch (e) {}
    },
    correct() {
        // Duolingo-style signature happy chime: C5 (523Hz) -> E5 (659Hz) -> G5 (784Hz)
        this.playNote(523.25, 'sine', 0, 0.18, 0.18);
        this.playNote(659.25, 'sine', 0.08, 0.20, 0.20);
        this.playNote(783.99, 'sine', 0.16, 0.28, 0.25);
    },
    wrong() {
        if (!isSoundEnabled) return;
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        try {
            // Soft friendly descending bonk
            const t = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(260, t);
            osc.frequency.exponentialRampToValueAtTime(175, t + 0.22);
            gain.gain.setValueAtTime(0.18, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + 0.25);
        } catch (e) {}
    },
    click() {
        // High-frequency tactile tap
        this.playNote(850, 'sine', 0, 0.035, 0.04);
    },
    celebrate() {
        // Victory fanfare
        this.playNote(523.25, 'triangle', 0, 0.12, 0.18);
        this.playNote(659.25, 'triangle', 0.12, 0.12, 0.18);
        this.playNote(783.99, 'triangle', 0.24, 0.14, 0.20);
        this.playNote(1046.50, 'triangle', 0.38, 0.45, 0.25);
    }
};

function toggleSoundEffect() {
    isSoundEnabled = !isSoundEnabled;
    localStorage.setItem('lingua_sound', isSoundEnabled ? 'true' : 'false');
    updateSoundToggleUI();
    if (isSoundEnabled) SoundFX.click();
}

function updateSoundToggleUI() {
    const btn = document.getElementById('soundToggle');
    if (!btn) return;
    if (isSoundEnabled) {
        btn.innerHTML = '<i class="fas fa-volume-high"></i>';
        btn.classList.remove('muted');
        btn.title = 'ปิดเสียงเอฟเฟกต์';
    } else {
        btn.innerHTML = '<i class="fas fa-volume-xmark"></i>';
        btn.classList.add('muted');
        btn.title = 'เปิดเสียงเอฟเฟกต์';
    }
}

function spawnConfetti(originEl) {
    const colors = ['#58cc02', '#1cb0f6', '#ff9600', '#ff4b4b', '#ce82ff', '#ffc800'];
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    if (originEl && originEl.getBoundingClientRect) {
        const rect = originEl.getBoundingClientRect();
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
    }
    const count = 18;
    for (let i = 0; i < count; i++) {
        const particle = document.createElement('div');
        particle.className = 'duo-confetti-particle';
        const color = colors[Math.floor(Math.random() * colors.length)];
        const size = Math.floor(Math.random() * 8) + 6;
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.floor(Math.random() * 90) + 40;
        const tx = Math.cos(angle) * distance;
        const ty = Math.sin(angle) * distance - 30;
        const tr = (Math.random() - 0.5) * 720;
        
        particle.style.width = size + 'px';
        particle.style.height = (Math.random() > 0.4 ? size : size * 1.6) + 'px';
        particle.style.backgroundColor = color;
        particle.style.left = x + 'px';
        particle.style.top = y + 'px';
        particle.style.setProperty('--tx', tx + 'px');
        particle.style.setProperty('--ty', ty + 'px');
        particle.style.setProperty('--tr', tr + 'deg');
        particle.style.borderRadius = Math.random() > 0.5 ? '50%' : '3px';

        document.body.appendChild(particle);
        setTimeout(() => particle.remove(), 900);
    }
}

// Global button click sound
document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn, .nav-links a, .test-sel-card, .cefr-card, .step-item');
    if (btn && !btn.disabled) {
        SoundFX.click();
    }
}, { passive: true });

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));
}

function escapeAttr(value) {
    return escapeHTML(value).replace(/`/g, '&#96;');
}

function getSkillConfig(skillOrKey) {
    return SKILL_CONFIG.find(item => item.skill === skillOrKey || item.key === skillOrKey || item.name === skillOrKey) || SKILL_CONFIG[0];
}

function getSkillScoreMap(assessment) {
    const scores = assessment?.skillScores || {};
    const breakdown = assessment?.skillBreakdown || {};
    return SKILL_CONFIG.reduce((acc, item) => {
        acc[item.key] = Number(scores[item.key] ?? breakdown[item.key]?.pct ?? 0);
        return acc;
    }, {});
}

function renderAudioPlayer(url, label = 'Listening audio') {
    if (!url) return '';
    return `<div class="audio-player-card"><div><i class="fas fa-headphones"></i><span>${escapeHTML(label)}</span></div><audio controls preload="metadata" src="${escapeAttr(url)}"></audio></div>`;
}

/* ==========================================================================
   NAVIGATION & INITIALIZATION
   ========================================================================== */
function navigateTo(page, mode) {
    if (page === 'admin' && !isAdminUser()) {
        page = 'home';
        mode = undefined;
        history.replaceState(null, '', location.pathname + location.search);
    }
    if (testInProgress && page !== 'test') { 
        showModal('ออกจากข้อสอบ', 'คุณกำลังทำข้อสอบอยู่ ต้องการออกจากการทดสอบหรือไม่? ความคืบหน้ารอบนี้จะไม่ถูกบันทึก', [
            { text: 'ทำต่อ', cls: 'btn btn-sm btn-outline', fn: hideModal },
            { text: 'ออกจากข้อสอบ', cls: 'btn btn-sm btn-danger', fn: () => { hideModal(); endTest(); navigateTo(page, mode); } }
        ]);
        return;
    }
    document.querySelectorAll('.page-section').forEach(s => { 
        s.classList.remove('active'); 
        s.style.display = 'none'; 
    });
    const el = document.getElementById('page-' + page); 
    if (el) { 
        el.style.display = 'block'; 
        requestAnimationFrame(() => el.classList.add('active')); 
    }
    document.querySelectorAll('.nav-links a').forEach(a => a.classList.toggle('active', a.dataset.page === page));
    currentPage = page; 
    document.getElementById('navLinks').classList.remove('open'); 
    window.scrollTo(0, 0);
    
    if (page === 'test') showTestSelection(mode);
    if (page === 'profile') renderProfile();
    if (page === 'admin') renderAdmin();
}

document.getElementById('hamburger').addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('navLinks').classList.toggle('open');
});

// Close mobile navigation drawer when clicking outside
document.addEventListener('click', (e) => {
    const navLinks = document.getElementById('navLinks');
    const hamburger = document.getElementById('hamburger');
    if (navLinks && navLinks.classList.contains('open')) {
        if (!navLinks.contains(e.target) && !hamburger.contains(e.target)) {
            navLinks.classList.remove('open');
        }
    }
});

function scrollToEl(id) { 
    navigateTo('home'); 
    setTimeout(() => { 
        const e = document.getElementById(id); 
        if (e) e.scrollIntoView({ behavior: 'smooth' }); 
    }, 100); 
}

async function init() {
    try {
        const res = await fetch('/api/questions');
        Q = await res.json();
    } catch(e) {
        console.error("Failed to fetch questions:", e);
        showToast("ไม่สามารถโหลดข้อสอบได้ กรุณาลองใหม่อีกครั้ง", "error");
    }
    
    // Check auth status
    await checkAuth();
    
    renderCEFR(); 
    renderTestTypesHome(); 
    renderTestSelCards(); 
    initStatsObserver();
    
    window.addEventListener('beforeunload', e => { 
        if (testInProgress) { e.preventDefault(); e.returnValue = ''; } 
    });
    
    if (location.hash) { 
        const p = location.hash.slice(1); 
        if (['home', 'test', 'profile', 'admin', 'about'].includes(p)) navigateTo(p); 
    }
}

/* ==========================================================================
   UI RENDERING (HOME & ABOUT)
   ========================================================================== */
function renderCEFR() { 
    const w = document.getElementById('cefrScroll'); 
    w.innerHTML = CEFR.map(c => `<div class="cefr-card"><span class="cefr-badge" style="background:${c.color}">${c.level}</span><h4>${c.name}</h4><p>${c.desc}</p><p style="margin-top:6px;font-size:11px;color:var(--primary)">✦ ${c.ability}</p></div>`).join(''); 
}

function renderTestTypesHome() { 
    const w = document.getElementById('testTypesHome'); 
    w.innerHTML = MODES.map(m => `<div class="type-card${m.featured ? ' featured' : ''}"><div class="type-icon">${m.icon}</div>${m.featured ? '<span class="badge">แนะนำ</span>' : ''}<h3>${m.title}</h3><p>${m.desc}</p><button class="btn btn-sm btn-primary" onclick="navigateTo('test','${m.id}')">${m.btn}</button></div>`).join(''); 
}

function initStatsObserver() { 
    let done = false; 
    const obs = new IntersectionObserver(entries => { 
        if (entries[0].isIntersecting && !done) { 
            done = true; 
            document.querySelectorAll('#statsGrid .stat-item h3').forEach(el => { 
                const t = +el.dataset.target; 
                let c = 0; 
                const step = Math.ceil(t / 60); 
                const iv = setInterval(() => { 
                    c += step; 
                    if (c >= t) { c = t; clearInterval(iv); } 
                    el.textContent = c.toLocaleString() + '+'; 
                }, 20); 
            }); 
        } 
    }, { threshold: 0.3 }); 
    obs.observe(document.getElementById('statsGrid')); 
}

/* ==========================================================================
   TEST SELECTION
   ========================================================================== */
function renderTestSelCards() { 
    document.getElementById('testSelCards').innerHTML = MODES.map(m => `<button type="button" class="test-sel-card" data-mode="${m.id}" aria-pressed="false" onclick="selectMode('${m.id}')"><span class="icon">${m.icon}</span><span class="mode-copy"><strong class="mode-title">${m.title}</strong><span class="mode-desc">${m.desc}</span><span class="meta"><span>${m.qCount}</span><span>${m.time}</span></span><span class="mode-suitable">${m.suitable}</span></span><span class="mode-selected-mark" aria-hidden="true"><i class="fas fa-check"></i></span></button>`).join(''); 
}

function showTestSelection(mode) {
    document.getElementById('testSelectionScreen').style.display = 'block';
    document.getElementById('quizContainer').style.display = 'none';
    document.getElementById('resultsContainer').style.display = 'none';
    if (mode) selectMode(mode);
}

function selectMode(mode) { 
    selectedMode = mode; 
    document.querySelectorAll('.test-sel-card').forEach(c => {
        const selected = c.dataset.mode === mode;
        c.classList.toggle('selected', selected);
        c.setAttribute('aria-pressed', String(selected));
    });
    document.getElementById('startTestBtnWrap').style.display = 'block'; 
    const selectedModeInfo = MODES.find(item => item.id === mode);
    const startButton = document.querySelector('#startTestBtnWrap button');
    if (selectedModeInfo && startButton) {
        const details = mode === 'practice' ? selectedModeInfo.time : `${selectedModeInfo.qCount} · ${selectedModeInfo.time}`;
        startButton.innerHTML = `<i class="fas fa-rocket"></i> ${selectedModeInfo.btn} · ${details}`;
        startButton.setAttribute('aria-label', `เริ่ม${selectedModeInfo.title} ${details}`);
    }
}

/* ==========================================================================
   QUIZ ENGINE & API INTEGRATION
   ========================================================================== */
function shuffle(a) { 
    for (let i = a.length - 1; i > 0; i--) { 
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]]; 
    } 
    return a; 
}

function getNextPracticeQuestion() {
    let available = Q.filter(q => !practiceUsedIds.has(q.id));
    if (available.length === 0) {
        practiceUsedIds = new Set();
        available = [...Q];
        showToast('คุณทำครบทุกข้อแล้ว! เริ่มรอบใหม่', 'success');
    }
    shuffle(available);
    const q = available[0];
    practiceUsedIds.add(q.id);
    return q;
}

// Fetch Next Batch from Backend API
async function fetchNextBatch(isFirst = false) {
    isGeneratingBatch = true;
    const qc = document.getElementById('quizContainer');
    qc.style.opacity = '0.6';
    
    const btnNext = document.getElementById('btnNextQ');
    const origText = btnNext.innerHTML;
    if (!isFirst) {
        btnNext.innerHTML = '<i class="fas fa-spinner fa-spin"></i> กำลังโหลด...';
        btnNext.disabled = true;
    }

    try {
        const submissions = isFirst ? [] : quizQuestions.map((q, i) => {
            return {
                id: q.id,
                answer: userAnswers[i] !== undefined ? userAnswers[i] : -1,
                answeredAt: answerTimestamps[i] || 0
            };
        });

        const res = await fetch('/api/next-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                submissions: submissions, 
                currentLevelIdx: catEstimatedLevel,
                mode: selectedMode
            })
        });
        
        if (!res.ok) throw new Error("API Error");
        
        const data = await res.json();
        const newBatch = data.batch;
        catEstimatedLevel = data.estimatedLevelIdx;

        quizQuestions = quizQuestions.concat(newBatch);
        userAnswers = userAnswers.concat(new Array(newBatch.length).fill(-1));
        answerTimestamps = answerTimestamps.concat(new Array(newBatch.length).fill(0));
        catCurrentBatch++;
        
        if (!isFirst) {
            renderQNav();
            currentQIdx++;
        }
    } catch(e) {
        console.error("Failed to fetch next batch:", e);
        showToast("ไม่สามารถโหลดข้อสอบได้ โปรดตรวจสอบการเชื่อมต่อ", "error");
    } finally {
        qc.style.opacity = '1';
        if (!isFirst) {
            btnNext.innerHTML = origText;
            btnNext.disabled = false;
        }
        isGeneratingBatch = false;
    }
}

async function startTest() {
    if (!selectedMode) return;
    const isPractice = selectedMode === 'practice';
    practiceCorrect = 0; practiceTotal = 0; testInProgress = true; startTime = Date.now();
    
    document.getElementById('testSelectionScreen').style.display = 'none';
    const qc = document.getElementById('quizContainer'); 
    qc.style.display = 'block';

    if (isPractice) {
        practiceUsedIds = new Set();
        quizQuestions = [getNextPracticeQuestion()];
        currentQIdx = 0;
        userAnswers = [-1];
    } else {
        catEstimatedLevel = 2; // Start at B1
        catCurrentBatch = 0;
        catTotalBatches = selectedMode === 'normal' ? 6 : 10;
        quizQuestions = [];
        userAnswers = [];
        answerTimestamps = [];
        
        // Show loading state while fetching first batch
        qc.style.opacity = '0.5';
        await fetchNextBatch(true);
        qc.style.opacity = '1';
        currentQIdx = 0;
    }
    
    document.getElementById('quizTimer').style.display = isPractice ? 'none' : 'block';
    document.getElementById('btnStopPractice').style.display = isPractice ? 'inline-flex' : 'none';
    document.getElementById('btnSubmitTest').style.display = isPractice ? 'none' : 'inline-flex';
    document.getElementById('practiceScore').style.display = isPractice ? 'block' : 'none';
    document.getElementById('qNavPanel').style.display = isPractice ? 'none' : 'block';
    
    if (!isPractice) {
        timeLeft = selectedMode === 'normal' ? 3000 : 5400;
        updateTimerDisplay();
        timerInterval = setInterval(timerTick, 1000);
        renderQNav();
    }
    renderQuestion();
}

function timerTick() { 
    timeLeft--; 
    updateTimerDisplay(); 
    if (timeLeft <= 0) { 
        clearInterval(timerInterval); 
        showToast('หมดเวลา! กำลังส่งคำตอบ...', 'error'); 
        setTimeout(submitTest, 1000); 
    } 
}

function updateTimerDisplay() { 
    const m = Math.floor(timeLeft / 60), s = timeLeft % 60; 
    const el = document.getElementById('quizTimer'); 
    el.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; 
    el.className = 'timer' + (timeLeft <= 300 ? ' red' : timeLeft <= 600 ? ' orange' : ''); 
}

function renderQuestion() {
    if (!quizQuestions[currentQIdx]) return;
    
    const q = quizQuestions[currentQIdx]; 
    const isPractice = selectedMode === 'practice'; 
    const total = isPractice ? quizQuestions.length : catTotalBatches * BATCH_SIZE;
    
    document.getElementById('qNumber').textContent = isPractice ? `ข้อ ${practiceTotal + 1}` : `ข้อ ${currentQIdx + 1} / ${total}`;
    document.getElementById('qTypeBadge').textContent = q.skill + ' • ' + q.level;
    document.getElementById('qLabel').textContent = `ระดับ ${q.level} — ${q.type}`;
    document.getElementById('qText').textContent = q.question;
    const supportBox = document.getElementById('readingPassage');
    supportBox.className = 'reading-passage';
    supportBox.innerHTML = '';
    if (q.audio_url) {
        supportBox.classList.add('listening-passage');
        supportBox.innerHTML = renderAudioPlayer(q.audio_url, q.audio_filename || 'Listening audio');
        supportBox.style.display = 'block';
    } else {
        supportBox.style.display = 'none';
    }
    document.getElementById('progressBar').style.width = isPractice ? '100%' : `${((currentQIdx + 1) / total) * 100}%`;
    
    if (isPractice) document.getElementById('practiceScore').innerHTML = `<i class="fas fa-check-circle" style="color:var(--success)"></i> ${practiceCorrect} / ${practiceTotal} ข้อ`;
    
    const letters = ['A', 'B', 'C', 'D']; 
    const wrap = document.getElementById('optionsWrap');
    wrap.innerHTML = '';
    q.options.forEach((option, i) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn' + (userAnswers[currentQIdx] === i ? ' selected' : '');
        btn.setAttribute('aria-label', `ตัวเลือก ${letters[i]}`);
        btn.addEventListener('click', () => selectAnswer(i));

        const letter = document.createElement('span');
        letter.className = 'option-letter';
        letter.textContent = letters[i];

        const text = document.createElement('span');
        text.textContent = option;

        btn.append(letter, text);
        wrap.appendChild(btn);
    });
    
    document.getElementById('explanationBox').className = 'explanation-box'; 
    document.getElementById('explanationBox').textContent = '';
    
    if (!isPractice && userAnswers[currentQIdx] !== -1) { 
        highlightSelected(); 
    }
    
    if (isPractice) {
        document.getElementById('btnPrevQ').style.display = currentQIdx > 0 ? 'inline-flex' : 'none';
    } else {
        updateQNav();
        const isLastQuestion = currentQIdx === total - 1;
        const batchStart = (catCurrentBatch - 1) * BATCH_SIZE;
        document.getElementById('btnNextQ').style.display = isLastQuestion ? 'none' : 'inline-flex';
        document.getElementById('btnPrevQ').style.display = currentQIdx > batchStart ? 'inline-flex' : 'none';
    }
}

async function selectAnswer(idx) {
    const q = quizQuestions[currentQIdx]; 
    const isPractice = selectedMode === 'practice';
    
    if (isPractice) {
        userAnswers[currentQIdx] = idx; 
        practiceTotal++;
        
        const btns = document.querySelectorAll('.option-btn');
        btns.forEach(b => { b.disabled = true; b.onclick = null; });
        
        try {
            const res = await fetch('/api/check-single', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: q.id, answer: idx })
            });
            const data = await res.json();
            
            btns.forEach((b, i) => { 
                if (i === data.correctAnswer) b.classList.add('correct'); 
                if (i === idx && idx !== data.correctAnswer) b.classList.add('wrong'); 
            });
            
            if (data.isCorrect) {
                practiceCorrect++;
                SoundFX.correct();
                spawnConfetti(btns[data.correctAnswer]);
            } else {
                SoundFX.wrong();
            }
            
            document.getElementById('practiceScore').innerHTML = `<i class="fas fa-check-circle" style="color:var(--success)"></i> ${practiceCorrect} / ${practiceTotal} ข้อ`;
            const eb = document.getElementById('explanationBox'); 
            eb.className = 'explanation-box show'; 
            eb.textContent = data.explanation;
        } catch(e) { console.error('selectAnswer API error', e); }
    } else { 
        SoundFX.click();
        userAnswers[currentQIdx] = idx; 
        answerTimestamps[currentQIdx] = Date.now();
        highlightSelected(); 
        updateQNav(); 
    }
}

function highlightSelected() { 
    document.querySelectorAll('.option-btn').forEach((b, i) => { 
        b.classList.toggle('selected', i === userAnswers[currentQIdx]); 
    }); 
}

async function nextQuestion() {
    if (isGeneratingBatch) return;
    
    if (selectedMode === 'practice') {
        const nextQ = getNextPracticeQuestion();
        quizQuestions.push(nextQ);
        userAnswers.push(-1);
        currentQIdx = quizQuestions.length - 1;
        renderQuestion(); 
        return;
    }
    
    const nextIdx = currentQIdx + 1;
    const batchEnd = catCurrentBatch * BATCH_SIZE;
    const isEndOfBatch = nextIdx >= batchEnd;
    const allBatchesDone = catCurrentBatch >= catTotalBatches;

    if (!isEndOfBatch && nextIdx < quizQuestions.length) {
        currentQIdx++;
        renderQuestion();
        return;
    }

    if (isEndOfBatch && !allBatchesDone) {
        await fetchNextBatch(false);
        renderQuestion();
    }
}

function prevQuestion() {
    if (selectedMode !== 'practice') {
        const batchStart = (catCurrentBatch - 1) * BATCH_SIZE;
        if (currentQIdx > batchStart) { currentQIdx--; renderQuestion(); }
    } else {
        if (currentQIdx > 0) { currentQIdx--; renderQuestion(); }
    }
}

function goToQuestion(i) {
    if (selectedMode !== 'practice') {
        const batchStart = (catCurrentBatch - 1) * BATCH_SIZE;
        const batchEnd = catCurrentBatch * BATCH_SIZE;
        if (i >= batchStart && i < batchEnd) { currentQIdx = i; renderQuestion(); }
    } else {
        currentQIdx = i; renderQuestion();
    }
}

function renderQNav() {
    const g = document.getElementById('qNavGrid');
    const total = selectedMode === 'practice' ? quizQuestions.length : catTotalBatches * BATCH_SIZE;
    let html = '';
    for (let i = 0; i < total; i++) {
        const exists = i < quizQuestions.length;
        const inCurrentBatch = selectedMode !== 'practice' && i >= (catCurrentBatch - 1) * BATCH_SIZE && i < catCurrentBatch * BATCH_SIZE;
        const clickable = exists && (selectedMode === 'practice' || inCurrentBatch);
        html += `<button class="q-nav-item ${exists ? 'unanswered' : 'unanswered'}" onclick="${clickable ? `goToQuestion(${i})` : ''}" ${!clickable ? 'style="opacity:0.4;cursor:default"' : ''}>${i + 1}</button>`;
    }
    g.innerHTML = html;
    updateQNav();
}

function toggleQuestionNav() {
    const panel = document.getElementById('qNavPanel');
    const toggle = document.getElementById('qNavToggle');
    const isOpen = panel.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
}

function updateQNav() {
    const items = document.querySelectorAll('.q-nav-item');
    items.forEach((b, i) => {
        if (i >= quizQuestions.length) {
            b.className = 'q-nav-item unanswered';
            b.style.opacity = '0.4';
            b.style.cursor = 'default';
        } else if (i === currentQIdx) {
            b.className = 'q-nav-item current';
            b.style.opacity = '1';
            b.style.cursor = 'pointer';
        } else if (userAnswers[i] !== undefined && userAnswers[i] !== -1) {
            b.className = 'q-nav-item answered';
            b.style.opacity = '1';
            b.style.cursor = 'pointer';
        } else {
            b.className = 'q-nav-item unanswered';
            b.style.opacity = '1';
            b.style.cursor = 'pointer';
        }
    });
    const total = selectedMode === 'practice' ? quizQuestions.length : catTotalBatches * BATCH_SIZE;
    const answered = userAnswers.filter(answer => answer !== undefined && answer !== -1).length;
    const summary = document.getElementById('qNavSummary');
    if (summary) summary.textContent = `ตอบแล้ว ${answered} / ${total} ข้อ`;
}

function confirmSubmit() { 
    showModal('ส่งคำตอบ', 'คุณต้องการส่งคำตอบหรือไม่? ข้อที่ไม่ได้ตอบจะนับเป็นผิด', [
        { text: 'ยกเลิก', cls: 'btn btn-sm btn-outline', fn: hideModal }, 
        { text: 'ส่งคำตอบ', cls: 'btn btn-sm btn-primary', fn: () => { hideModal(); submitTest(); } }
    ]); 
}

function stopPractice() {
    testInProgress = false; 
    if (timerInterval) clearInterval(timerInterval);
    document.getElementById('quizContainer').style.display = 'none'; 
    const rc = document.getElementById('resultsContainer'); 
    rc.style.display = 'block';
    rc.innerHTML = `<h2 style="margin-bottom:20px;color:var(--primary)">สรุปการฝึกซ้อม</h2><div class="result-level-circle" style="background:var(--primary)"><span style="font-size:36px">${practiceCorrect}</span><small>/ ${practiceTotal} ข้อ</small></div><p style="font-size:18px;margin:16px 0">คุณตอบถูก ${practiceTotal > 0 ? Math.round(practiceCorrect / practiceTotal * 100) : 0}%</p><button class="btn btn-primary" onclick="showTestSelection()">ทดสอบอีกครั้ง</button>`;
}

function buildStudyRecommendations(level, breakdown) {
    const skills = [
        { key: 'grammar', name: 'Grammar', score: breakdown.grammar || 0, action: 'ทบทวน tense, sentence structure และ error spotting วันละ 15 นาที' },
        { key: 'vocab', name: 'Vocabulary', score: breakdown.vocab || 0, action: 'ทำ word journal แยก synonym, collocation และ phrasal verbs' },
        { key: 'reading', name: 'Reading', score: breakdown.reading || 0, action: 'ฝึกอ่านบทความสั้น จับ main idea และ inference โดยจับเวลา' }
    ].sort((a, b) => a.score - b.score);

    const weakest = skills[0];
    const strongest = skills[skills.length - 1];
    const levelAdvice = {
        A1: 'เริ่มจากประโยคพื้นฐาน คำศัพท์ชีวิตประจำวัน และ present simple ให้แน่น',
        A2: 'เพิ่มบทสนทนาสถานการณ์จริง preposition และ past/future tense',
        B1: 'ฝึกอ่านย่อหน้ากลาง ๆ และเขียนอธิบายเหตุผลสั้น ๆ',
        B2: 'เพิ่ม academic vocabulary, complex sentence และ reading inference',
        C1: 'ฝึกอ่านบทความเชิงวิเคราะห์และสรุปใจความด้วยภาษาของตัวเอง',
        C2: 'รักษาความแม่นด้วยคำศัพท์ขั้นสูง idiom และ nuance ของภาษา'
    };

    return {
        strongest,
        weakest,
        focus: levelAdvice[level] || levelAdvice.A1,
        plan: [
            `วันที่ 1-2: ${weakest.action}`,
            `วันที่ 3-4: ทำแบบฝึก ${weakest.name} อย่างน้อย 20 ข้อแล้วจดข้อผิด`,
            `วันที่ 5-6: ฝึก ${strongest.name} ต่อเนื่องเพื่อรักษาจุดแข็ง`,
            'วันที่ 7: ทำแบบทดสอบ Normal อีกครั้งแล้วเทียบคะแนนรายทักษะ'
        ]
    };
}

function renderRecommendationCard(level, breakdown) {
    const rec = buildStudyRecommendations(level, breakdown);
    return `
<div class="recommendation-card">
    <div>
        <h3><i class="fas fa-compass"></i> แผนพัฒนาที่แนะนำ</h3>
        <p>${escapeHTML(rec.focus)}</p>
    </div>
    <div class="recommendation-grid">
        <div><span>จุดแข็ง</span><strong>${escapeHTML(rec.strongest.name)} ${rec.strongest.score}%</strong></div>
        <div><span>ควรโฟกัส</span><strong>${escapeHTML(rec.weakest.name)} ${rec.weakest.score}%</strong></div>
    </div>
    <ol class="study-plan">${rec.plan.map(item => `<li>${escapeHTML(item)}</li>`).join('')}</ol>
</div>`;
}

function printCertificate() {
    if (!lastResultForCertificate) {
        showToast('ยังไม่มีผลสอบสำหรับออกใบรับรอง', 'error');
        return;
    }
    const data = lastResultForCertificate;
    const certWindow = window.open('', '_blank', 'width=900,height=700');
    if (!certWindow) {
        showToast('กรุณาอนุญาต popup เพื่อสร้างใบรับรอง', 'error');
        return;
    }
    const displayName = escapeHTML(currentUser?.nickname || currentUser?.username || 'Lingua Level Learner');
    certWindow.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>Lingua Level Certificate</title><style>
        body{font-family:Tahoma,Arial,sans-serif;background:#f6f7f1;margin:0;padding:40px;color:#101820}
        .cert{min-height:620px;border:10px solid #164e63;background:#fff;padding:52px;text-align:center}
        .brand{font-size:18px;font-weight:700;color:#164e63;text-transform:uppercase;letter-spacing:0}
        h1{font-size:42px;margin:26px 0 8px}
        .name{font-size:32px;font-weight:800;margin:20px 0;color:#ea580c}
        .level{display:inline-flex;align-items:center;justify-content:center;width:120px;height:120px;border-radius:50%;background:${data.color};color:#fff;font-size:46px;font-weight:800;margin:20px auto}
        .meta{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:34px}
        .meta div{border:1px solid #d8e0dc;padding:14px;border-radius:8px}
        .foot{margin-top:34px;color:#64706b;font-size:13px}
        @media print{body{background:#fff;padding:0}.cert{border-width:8px}}
    </style></head><body><div class="cert">
        <div class="brand">Lingua Level CEFR Assessment</div>
        <h1>Certificate of English Level</h1>
        <p>ขอมอบใบรับรองผลการประเมินภาษาอังกฤษให้แก่</p>
        <div class="name">${displayName}</div>
        <div class="level">${escapeHTML(data.level)}</div>
        <h2>${escapeHTML(data.cefrName)}</h2>
        <div class="meta">
            <div><strong>${data.score}%</strong><br>คะแนนรวม</div>
            <div><strong>${escapeHTML(data.mode)}</strong><br>รูปแบบ</div>
            <div><strong>${escapeHTML(new Date(data.date).toLocaleDateString('th-TH'))}</strong><br>วันที่สอบ</div>
        </div>
        <div class="foot">เอกสารนี้สร้างจากระบบ Lingua Level สำหรับโครงงานวัดระดับภาษาอังกฤษตามกรอบ CEFR</div>
    </div><script>window.onload=()=>{window.print();}</script></body></html>`);
    certWindow.document.close();
}

async function submitTestLegacy() {
    testInProgress = false; 
    if (timerInterval) clearInterval(timerInterval);
    
    document.getElementById('quizContainer').style.display = 'none'; 
    const rc = document.getElementById('resultsContainer'); 
    rc.style.display = 'block';
    rc.innerHTML = '<div style="text-align:center;padding:50px"><i class="fas fa-spinner fa-spin fa-3x" style="color:var(--primary);margin-bottom:15px"></i><br>กำลังประมวลผลผลลัพธ์...</div>';
    
    const submissions = quizQuestions.map((q, i) => ({
        id: q.id,
        answer: userAnswers[i] === undefined ? -1 : userAnswers[i],
        answeredAt: answerTimestamps[i] || 0
    }));
    
    let evaluatedResults = [];
    try {
        const res = await fetch('/api/evaluate-answers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ submissions })
        });
        const data = await res.json();
        evaluatedResults = data.results;
    } catch(e) { console.error('evaluate-answers error:', e); return; }

    let correct = 0, gC = 0, gT = 0, vC = 0, vT = 0, rC = 0, rT = 0;
    evaluatedResults.forEach((r) => {
        if (r.isCorrect) correct++;
        if (r.skill === 'Grammar') { gT++; if (r.isCorrect) gC++; } 
        else if (r.skill === 'Vocabulary') { vT++; if (r.isCorrect) vC++; } 
        else { rT++; if (r.isCorrect) rC++; }
    });
    
    const total = selectedMode === 'practice' ? practiceTotal : catTotalBatches * BATCH_SIZE;
    const pct = Math.round(correct / total * 100);
    const gPct = gT ? Math.round(gC / gT * 100) : 0, vPct = vT ? Math.round(vC / vT * 100) : 0, rPct = rT ? Math.round(rC / rT * 100) : 0;
    
    const lvStats = {};
    LEVEL_ORDER.forEach(l => lvStats[l] = { correct: 0, total: 0 });
    evaluatedResults.forEach((r) => {
        lvStats[r.level].total++;
        if (r.isCorrect) lvStats[r.level].correct++;
    });
    
    let level = 'A1';
    for (let i = 0; i < LEVEL_ORDER.length; i++) {
        const lv = LEVEL_ORDER[i];
        const s = lvStats[lv];
        if (s.total === 0) continue;
        const rate = s.correct / s.total;
        if (rate >= 0.6) { level = lv; } else { break; }
    }
    
    const cefrData = CEFR.find(c => c.level === level);
    const timeTaken = Math.round((Date.now() - startTime) / 1000);
    const fakePercentile = Math.min(95, Math.max(20, pct + Math.floor(Math.random() * 10)));
    const timeStr = `${Math.floor(timeTaken / 60)} นาที ${timeTaken % 60} วินาที`;
    
    const lvBreakdown = LEVEL_ORDER.map(lv => {
        const s = lvStats[lv];
        const r = s.total > 0 ? Math.round(s.correct / s.total * 100) : 0;
        const passed = s.total > 0 && (s.correct / s.total) >= 0.6;
        return { level: lv, correct: s.correct, total: s.total, pct: r, passed };
    });
    
    const result = { id: Date.now(), date: new Date().toISOString(), mode: selectedMode, score: pct, level, timeTaken, answers: userAnswers, breakdown: { grammar: gPct, vocab: vPct, reading: rPct }, levelBreakdown: lvBreakdown };
    lastResultForCertificate = {
        level,
        cefrName: cefrData.name,
        color: cefrData.color,
        score: pct,
        mode: selectedMode,
        date: result.date
    };
    
    const lvBarHtml = lvBreakdown.map(lb => {
        const c = CEFR.find(x => x.level === lb.level);
        return `<div class="skill-bar-item"><div class="label"><span>${lb.level} ${c.name} ${lb.passed ? '<i class="fas fa-check-circle" style="color:var(--success)"></i>' : (lb.total > 0 ? '<i class="fas fa-times-circle" style="color:var(--danger)"></i>' : '—')}</span><span>${lb.correct}/${lb.total} (${lb.pct}%)</span></div><div class="skill-bar-track"><div class="skill-bar-fill" style="width:0;background:${c.color}" data-w="${lb.pct}"></div></div></div>`;
    }).join('');
    
    rc.innerHTML = `
<div class="result-level-circle" style="background:${cefrData.color}"><span>${level}</span><small>${cefrData.name}</small></div>
<h2 style="margin:12px 0">ระดับภาษาอังกฤษของคุณคือ ${level}</h2>
<p style="color:var(--text-sec);margin-bottom:20px">${cefrData.desc}</p>
<div class="score-ring-wrap"><svg viewBox="0 0 120 120" width="160" height="160"><circle cx="60" cy="60" r="50" fill="none" stroke="#e0e0e0" stroke-width="10"/><circle cx="60" cy="60" r="50" fill="none" stroke="${cefrData.color}" stroke-width="10" stroke-dasharray="${Math.PI * 100}" stroke-dashoffset="${Math.PI * 100 * (1 - pct / 100)}" stroke-linecap="round"/></svg><div class="pct" id="pctCounter">0%</div></div>
<p>คะแนน: ${correct} / ${total} (${pct}%)</p>
<p style="color:var(--text-sec)">เวลาที่ใช้: ${timeStr}</p>
<p style="color:var(--success);margin:8px 0">คุณทำได้ดีกว่า ${fakePercentile}% ของผู้ทดสอบ</p>
<div class="skill-bars" style="margin-bottom:10px">
<h3 style="font-size:16px;margin-bottom:12px;text-align:center"><i class="fas fa-chart-bar"></i> ผลตามระดับ CEFR (ผ่าน ≥60%)</h3>
${lvBarHtml}
</div>
<div class="skill-bars">
<h3 style="font-size:16px;margin-bottom:12px;text-align:center"><i class="fas fa-pen-alt"></i> ผลตามทักษะ</h3>
<div class="skill-bar-item"><div class="label"><span>Grammar</span><span>${gPct}%</span></div><div class="skill-bar-track"><div class="skill-bar-fill" style="width:0;background:var(--primary)" data-w="${gPct}"></div></div></div>
<div class="skill-bar-item"><div class="label"><span>Vocabulary</span><span>${vPct}%</span></div><div class="skill-bar-track"><div class="skill-bar-fill" style="width:0;background:var(--accent)" data-w="${vPct}"></div></div></div>
<div class="skill-bar-item"><div class="label"><span>Reading</span><span>${rPct}%</span></div><div class="skill-bar-track"><div class="skill-bar-fill" style="width:0;background:var(--success)" data-w="${rPct}"></div></div></div>
</div>
${renderRecommendationCard(level, result.breakdown)}
<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:20px 0">
<button class="btn btn-sm btn-primary" onclick='saveResult(${JSON.stringify(JSON.stringify(result))})'><i class="fas fa-save"></i> บันทึกผล</button>
<button class="btn btn-sm btn-outline" onclick="showTestSelection()"><i class="fas fa-redo"></i> ทดสอบอีกครั้ง</button>
<button class="btn btn-sm btn-outline" onclick="printCertificate()"><i class="fas fa-certificate"></i> บันทึก PDF</button>
<button class="btn btn-sm btn-outline" onclick="shareResult('${level}',${pct})"><i class="fas fa-share-alt"></i> แชร์ผล</button>
<button class="btn btn-sm btn-outline" onclick="toggleReview()"><i class="fas fa-eye"></i> ดูเฉลยทั้งหมด</button>
</div>
<div class="review-section" id="reviewSection" style="display:none">${evaluatedResults.map((r, i) => { const isC = r.isCorrect; return `<div class="review-item ${isC ? 'correct-review' : 'wrong-review'}"><div class="ri-q">${i + 1}. [${escapeHTML(r.level)}] ${escapeHTML(r.question)}</div><div class="ri-detail">คำตอบของคุณ: ${r.userAnswer === -1 ? 'ไม่ตอบ' : escapeHTML(r.options[r.userAnswer])} ${isC ? '<i class="fas fa-check-circle" style="color:var(--success)"></i>' : '<i class="fas fa-times-circle" style="color:var(--danger)"></i>'} | เฉลย: ${escapeHTML(r.options[r.correctAnswer])}<br>${escapeHTML(r.explanation)}</div></div>`; }).join('')}</div>`;
    
    setTimeout(() => { 
        let c = 0; 
        const iv = setInterval(() => { 
            c += 2; 
            if (c > pct) { c = pct; clearInterval(iv); } 
            document.getElementById('pctCounter').textContent = c + '%'; 
        }, 20); 
        document.querySelectorAll('.skill-bar-fill').forEach(b => b.style.width = b.dataset.w + '%'); 
    }, 200);
    
    SoundFX.celebrate();
    launchConfetti();
}

/* ==========================================================================
   PROFILE & DATA MANAGEMENT
   ========================================================================== */
function toggleReview() { 
    const r = document.getElementById('reviewSection'); 
    r.style.display = r.style.display === 'none' ? 'block' : 'none'; 
}

function shareResult(level, pct) { 
    navigator.clipboard.writeText(`🎓 ผลทดสอบ Lingua Level\nระดับ: ${level}\nคะแนน: ${pct}%\nทดสอบเลยที่ Lingua Level!`)
    .then(() => showToast('คัดลอกผลลัพธ์แล้ว!', 'success')); 
}

function renderAssessmentRecommendationCard(level, breakdown, assessment) {
    const attempted = SKILL_CONFIG.filter(item => (assessment?.skillBreakdown?.[item.key]?.total || 0) > 0);
    const skills = (attempted.length ? attempted : SKILL_CONFIG)
        .map(item => ({ ...item, score: breakdown[item.key] || 0 }))
        .sort((a, b) => a.score - b.score);
    const weakest = skills[0] || SKILL_CONFIG[0];
    const strongest = skills[skills.length - 1] || SKILL_CONFIG[0];
    const focusText = assessment?.recommendation || buildStudyRecommendations(level, breakdown).focus;
    return `
<div class="recommendation-card assessment-card">
    <div>
        <h3><i class="fas fa-compass"></i> แผนพัฒนาที่เหมาะกับผลสอบนี้</h3>
        <p>${escapeHTML(focusText)}</p>
    </div>
    <div class="recommendation-grid">
        <div><span>จุดแข็ง</span><strong>${escapeHTML(strongest.name)} ${strongest.score}%</strong></div>
        <div><span>ควรโฟกัส</span><strong>${escapeHTML(weakest.name)} ${weakest.score}%</strong></div>
    </div>
    <ol class="study-plan">
        <li>${escapeHTML(weakest.action)}</li>
        <li>ทำแบบฝึก mixed skill อย่างน้อย 20 ข้อ แล้วจดข้อผิดพลาดที่ซ้ำกัน</li>
        <li>กลับมาทำ Normal Test อีกครั้งหลังฝึกครบ 7 วันเพื่อเทียบผล</li>
    </ol>
</div>`;
}

async function submitTest() {
    testInProgress = false;
    if (timerInterval) clearInterval(timerInterval);

    document.getElementById('quizContainer').style.display = 'none';
    const rc = document.getElementById('resultsContainer');
    rc.style.display = 'block';
    rc.innerHTML = '<div style="text-align:center;padding:50px"><i class="fas fa-spinner fa-spin fa-3x" style="color:var(--primary);margin-bottom:15px"></i><br>กำลังประมวลผลระดับภาษา...</div>';

    const submissions = quizQuestions.map((q, i) => ({
        id: q.id,
        answer: userAnswers[i] === undefined ? -1 : userAnswers[i],
        answeredAt: answerTimestamps[i] || 0
    }));
    let evaluatedResults = [];
    let assessment = null;

    try {
        const res = await fetch('/api/evaluate-answers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ submissions, mode: selectedMode })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Evaluation failed');
        evaluatedResults = (data.results || []).filter(item => !item.error);
        assessment = data.assessment || null;
    } catch (e) {
        console.error('evaluate-answers error:', e);
        rc.innerHTML = `<div class="profile-auth-prompt"><h3>ประมวลผลไม่สำเร็จ</h3><p>${escapeHTML(e.message || 'กรุณาลองใหม่อีกครั้ง')}</p><button class="btn btn-primary" onclick="showTestSelection()">กลับไปหน้าแบบทดสอบ</button></div>`;
        return;
    }

    const correct = assessment?.correct ?? evaluatedResults.filter(r => r.isCorrect).length;
    const total = assessment?.total || evaluatedResults.length || submissions.length || 1;
    const pct = assessment?.score ?? Math.round((correct / total) * 100);
    const level = assessment?.level || 'A1';
    const cefrData = CEFR.find(c => c.level === level) || CEFR[0];
    const timeTaken = Math.round((Date.now() - startTime) / 1000);
    const timeStr = `${Math.floor(timeTaken / 60)} นาที ${timeTaken % 60} วินาที`;
    const breakdown = getSkillScoreMap(assessment);
    const confidence = assessment?.confidence || 50;
    const lvBreakdown = assessment?.levelBreakdown || LEVEL_ORDER.map(lv => ({ level: lv, correct: 0, total: 0, pct: 0, passed: false, threshold: 60 }));

    const result = {
        id: Date.now(),
        date: new Date().toISOString(),
        mode: selectedMode,
        score: pct,
        level,
        timeTaken,
        answers: userAnswers,
        breakdown,
        levelBreakdown: lvBreakdown,
        assessment: {
            confidence,
            strengths: assessment?.strengths || [],
            weaknesses: assessment?.weaknesses || [],
            recommendation: assessment?.recommendation || '',
            bandDescription: assessment?.bandDescription || ''
        }
    };

    lastResultForCertificate = {
        level,
        cefrName: cefrData.name,
        color: cefrData.color,
        score: pct,
        mode: selectedMode,
        date: result.date
    };

    const lvBarHtml = lvBreakdown.map(lb => {
        const c = CEFR.find(x => x.level === lb.level) || CEFR[0];
        const status = lb.passed ? '<i class="fas fa-check-circle" style="color:var(--success)"></i>' : (lb.total > 0 ? '<i class="fas fa-times-circle" style="color:var(--warning)"></i>' : '-');
        return `<div class="skill-bar-item"><div class="label"><span>${escapeHTML(lb.level)} ${escapeHTML(c.name)} ${status}</span><span>${lb.correct}/${lb.total} (${lb.pct}%)</span></div><div class="skill-bar-track"><div class="skill-bar-fill" style="width:0;background:${c.color}" data-w="${lb.pct}"></div></div></div>`;
    }).join('');

    const skillBarHtml = SKILL_CONFIG.map(item => {
        const stat = assessment?.skillBreakdown?.[item.key];
        const totalText = stat ? ` ${stat.correct}/${stat.total}` : '';
        return `<div class="skill-bar-item"><div class="label"><span><i class="fas ${item.icon}"></i> ${item.name}</span><span>${breakdown[item.key]}%${totalText}</span></div><div class="skill-bar-track"><div class="skill-bar-fill" style="width:0;background:${item.color}" data-w="${breakdown[item.key]}"></div></div></div>`;
    }).join('');

    const reviewHtml = evaluatedResults.map((r, i) => {
        const isC = r.isCorrect;
        const userText = r.userAnswer === -1 ? 'ไม่ตอบ' : (r.options?.[r.userAnswer] || '-');
        const correctText = r.options?.[r.correctAnswer] || '-';
        return `<div class="review-item ${isC ? 'correct-review' : 'wrong-review'}">
            ${r.audio_url ? renderAudioPlayer(r.audio_url, r.audio_filename || 'Listening audio') : ''}
            <div class="ri-q">${i + 1}. [${escapeHTML(r.level)} / ${escapeHTML(r.skill)}] ${escapeHTML(r.question)}</div>
            <div class="ri-detail">คำตอบของคุณ: ${escapeHTML(userText)} ${isC ? '<i class="fas fa-check-circle" style="color:var(--success)"></i>' : '<i class="fas fa-times-circle" style="color:var(--warning)"></i>'} | เฉลย: ${escapeHTML(correctText)}<br>${escapeHTML(r.explanation)}</div>
        </div>`;
    }).join('');

    rc.innerHTML = `
<div class="result-level-circle" style="background:${cefrData.color}"><span>${level}</span><small>${escapeHTML(cefrData.name)}</small></div>
<h2 style="margin:12px 0">ระดับภาษาอังกฤษของคุณคือ ${level}</h2>
<p style="color:var(--text-sec);margin-bottom:16px">${escapeHTML(assessment?.bandDescription || cefrData.desc)}</p>
<div class="score-ring-wrap"><svg viewBox="0 0 120 120" width="160" height="160"><circle cx="60" cy="60" r="50" fill="none" stroke="#e0e0e0" stroke-width="10"/><circle cx="60" cy="60" r="50" fill="none" stroke="${cefrData.color}" stroke-width="10" stroke-dasharray="${Math.PI * 100}" stroke-dashoffset="${Math.PI * 100 * (1 - pct / 100)}" stroke-linecap="round"/></svg><div class="pct" id="pctCounter">0%</div></div>
<p>คะแนน: ${correct} / ${total} (${pct}%)</p>
<p style="color:var(--text-sec)">เวลาที่ใช้: ${timeStr}</p>
<div class="assessment-grid">
    <div><span>ความมั่นใจของผล</span><strong>${confidence}%</strong></div>
    <div><span>ตอบแล้ว</span><strong>${assessment?.answeredCount || total}/${total}</strong></div>
    <div><span>รูปแบบ</span><strong>${escapeHTML(selectedMode || '-')}</strong></div>
</div>
<div class="confidence-meter" aria-label="assessment confidence"><span style="width:${confidence}%"></span></div>
<div class="skill-bars" style="margin-bottom:10px">
<h3 style="font-size:16px;margin-bottom:12px;text-align:center"><i class="fas fa-chart-bar"></i> ผลตามระดับ CEFR</h3>
${lvBarHtml}
</div>
<div class="skill-bars">
<h3 style="font-size:16px;margin-bottom:12px;text-align:center"><i class="fas fa-pen-alt"></i> ผลตามทักษะ</h3>
${skillBarHtml}
</div>
${renderAssessmentRecommendationCard(level, breakdown, assessment)}
<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:20px 0">
<button class="btn btn-sm btn-primary" onclick='saveResult(${JSON.stringify(JSON.stringify(result))})'><i class="fas fa-save"></i> บันทึกผล</button>
<button class="btn btn-sm btn-outline" onclick="showTestSelection()"><i class="fas fa-redo"></i> ทดสอบอีกครั้ง</button>
<button class="btn btn-sm btn-outline" onclick="printCertificate()"><i class="fas fa-certificate"></i> บันทึก PDF</button>
<button class="btn btn-sm btn-outline" onclick="shareResult('${level}',${pct})"><i class="fas fa-share-alt"></i> แชร์ผล</button>
<button class="btn btn-sm btn-outline" onclick="toggleReview()"><i class="fas fa-eye"></i> ดูเฉลยทั้งหมด</button>
</div>
<div class="review-section" id="reviewSection" style="display:none">${reviewHtml}</div>`;

    setTimeout(() => {
        let c = 0;
        const iv = setInterval(() => {
            c += 2;
            if (c > pct) { c = pct; clearInterval(iv); }
            const counter = document.getElementById('pctCounter');
            if (counter) counter.textContent = c + '%';
        }, 20);
        document.querySelectorAll('.skill-bar-fill').forEach(b => b.style.width = b.dataset.w + '%');
    }, 200);

    if (selectedMode === 'full') launchConfetti();
}

async function saveResult(jsonStr) {
    try {
        const r = JSON.parse(jsonStr);
        
        if (currentUser) {
            // บันทึกลง Server
            const res = await fetch('/api/history/save', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ result: r })
            });
            const data = await res.json();
            if (data.success) {
                showToast('บันทึกผลสำเร็จ! (ซิงค์กับ Server)', 'success');
            } else {
                throw new Error(data.error);
            }
        } else {
            // Fallback: บันทึกใน localStorage
            let h = JSON.parse(localStorage.getItem('englishTest_history') || '[]'); 
            h.push(r); 
            localStorage.setItem('englishTest_history', JSON.stringify(h));
            
            let p = JSON.parse(localStorage.getItem('englishTest_profile') || '{}'); 
            if (!p.joinDate) p.joinDate = new Date().toISOString(); 
            if (!p.nickname) p.nickname = 'ผู้ใช้งาน'; 
            localStorage.setItem('englishTest_profile', JSON.stringify(p)); 
            
            showToast('บันทึกผลสำเร็จ! (เข้าสู่ระบบเพื่อซิงค์ข้ามอุปกรณ์)', 'success');
        }
    } catch (e) { 
        console.error('Save error:', e);
        showToast('ไม่สามารถบันทึกข้อมูลได้', 'error'); 
    }
}

function endTest() { 
    testInProgress = false; 
    if (timerInterval) clearInterval(timerInterval); 
    document.getElementById('quizContainer').style.display = 'none'; 
    document.getElementById('resultsContainer').style.display = 'none'; 
    showTestSelection(); 
}

async function renderProfile() {
    const el = document.getElementById('profileContent');
    
    let p, h;
    
    if (currentUser) {
        // ดึงจาก Server
        try {
            const [profileRes, historyRes] = await Promise.all([
                fetch('/api/profile'),
                fetch('/api/history')
            ]);
            const profileData = await profileRes.json();
            const historyData = await historyRes.json();
            p = { nickname: profileData.profile.nickname, avatar_color: profileData.profile.avatar_color, joinDate: profileData.profile.created_at };
            h = historyData.history || [];
        } catch(e) {
            console.error('Profile fetch error:', e);
            p = {}; h = [];
        }
    } else {
        // Fallback: localStorage
        p = JSON.parse(localStorage.getItem('englishTest_profile') || '{}'); 
        h = JSON.parse(localStorage.getItem('englishTest_history') || '[]');
    }
    
    const nick = p.nickname || 'ผู้ใช้งาน'; 
    const color = /^#[0-9A-Fa-f]{6}$/.test(String(p.avatar_color || '')) ? p.avatar_color : '#1E3A5F'; 
    const initials = nick.slice(0, 2);
    const safeNick = escapeHTML(nick);
    const safeInitials = escapeHTML(initials);
    const authBadge = currentUser 
        ? '<span class="auth-status-badge online"><i class="fas fa-cloud"></i> ซิงค์แล้ว</span>' 
        : '<span class="auth-status-badge offline"><i class="fas fa-laptop"></i> เฉพาะเครื่องนี้</span>';
    
    // แสดง prompt ให้ login ถ้ายังไม่ login
    const loginPrompt = !currentUser ? `<div class="profile-auth-prompt"><div class="auth-prompt-icon"><i class="fas fa-lock" style="font-size:32px;color:var(--primary)"></i></div><h3>เข้าสู่ระบบเพื่อซิงค์ข้อมูล</h3><p>สมัครสมาชิกหรือเข้าสู่ระบบเพื่อดูประวัติข้ามอุปกรณ์ บันทึกผลอัตโนมัติ</p><button class="btn btn-sm btn-primary" onclick="showAuthModal()"><i class="fas fa-sign-in-alt"></i> เข้าสู่ระบบ / สมัคร</button></div>` : '';
    
    if (h.length === 0) { 
        el.innerHTML = `${loginPrompt}<div class="profile-header"><div class="profile-avatar" style="background:${color}">${safeInitials}</div><div class="profile-info"><h2>${safeNick} ${currentUser ? `<button class="edit-nick" onclick="editNickname()" aria-label="แก้ไขชื่อ"><i class="fas fa-pen"></i></button>` : ''} ${authBadge}</h2><p style="color:var(--text-sec)">ยังไม่มีผลการทดสอบ</p></div></div><div class="empty-state"><div class="empty-state-art" aria-hidden="true"><span>A1</span><span>B2</span><span>C1</span></div><p>ยังไม่มีประวัติการทดสอบ เริ่มทดสอบแรกได้เลย!</p><button class="btn btn-primary" onclick="navigateTo('test')">เริ่มทดสอบ</button></div>`; 
        return; 
    }
    
    const avgScore = Math.round(h.reduce((s, t) => s + t.score, 0) / h.length);
    const bestLevel = h.reduce((b, t) => { const order = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']; return order.indexOf(t.level) > order.indexOf(b) ? t.level : b; }, 'A1');
    const totalTime = h.reduce((s, t) => s + (t.timeTaken || 0), 0); 
    const bestCefr = CEFR.find(c => c.level === bestLevel);
    const avgG = Math.round(h.reduce((s, t) => s + (t.breakdown?.grammar || 0), 0) / h.length);
    const avgV = Math.round(h.reduce((s, t) => s + (t.breakdown?.vocab || 0), 0) / h.length);
    const avgR = Math.round(h.reduce((s, t) => s + (t.breakdown?.reading || 0), 0) / h.length);
    const avgL = Math.round(h.reduce((s, t) => s + (t.breakdown?.listening || 0), 0) / h.length);
    const skills = [{ name: 'Grammar', val: avgG }, { name: 'Vocabulary', val: avgV }, { name: 'Reading', val: avgR }, { name: 'Listening', val: avgL }];
    const strongest = skills.reduce((a, b) => a.val > b.val ? a : b); 
    const weakest = skills.reduce((a, b) => a.val < b.val ? a : b);
    const last10 = h.slice(-10); 
    const chartPts = last10.map((t, i) => ({ x: 30 + i * (340 / Math.max(last10.length - 1, 1)), y: 180 - t.score * 1.6 }));
    const polyline = chartPts.map(p => `${p.x},${p.y}`).join(' ');
    
    el.innerHTML = `
${loginPrompt}
<div class="profile-header"><div class="profile-avatar" style="background:${color}">${safeInitials}</div><div class="profile-info"><h2>${safeNick} <button class="edit-nick" onclick="editNickname()" aria-label="แก้ไขชื่อ"><i class="fas fa-pen"></i></button> ${authBadge}</h2><p style="color:var(--text-sec)">${p.joinDate ? 'สมาชิกตั้งแต่ ' + new Date(p.joinDate).toLocaleDateString('th-TH') : ''}</p><span class="cefr-badge" style="background:${bestCefr.color}">${bestLevel}</span></div></div>
<div class="profile-stats">
<div class="p-stat-card"><div class="val">${h.length}</div><div class="lbl">ครั้งที่ทดสอบ</div></div>
<div class="p-stat-card"><div class="val">${avgScore}%</div><div class="lbl">คะแนนเฉลี่ย</div></div>
<div class="p-stat-card"><div class="val">${bestLevel}</div><div class="lbl">ระดับสูงสุด</div></div>
<div class="p-stat-card"><div class="val">${Math.round(totalTime / 60)}</div><div class="lbl">นาทีฝึกรวม</div></div>
</div>
<div class="chart-wrap"><h3 style="margin-bottom:12px;font-size:16px">คะแนนย้อนหลัง (${last10.length} ครั้งล่าสุด)</h3><svg class="chart-svg" viewBox="0 0 400 200"><line x1="30" y1="180" x2="370" y2="180" stroke="#ddd" stroke-width="1"/><line x1="30" y1="100" x2="370" y2="100" stroke="#ddd" stroke-width="1" stroke-dasharray="4"/><line x1="30" y1="20" x2="370" y2="20" stroke="#ddd" stroke-width="1" stroke-dasharray="4"/><text x="5" y="183" font-size="10" fill="#999">0%</text><text x="5" y="103" font-size="10" fill="#999">50%</text><text x="0" y="23" font-size="10" fill="#999">100%</text>${chartPts.length > 1 ? `<polyline points="${polyline}" fill="none" stroke="var(--primary)" stroke-width="2"/>` : ''} ${chartPts.map(pt => `<circle cx="${pt.x}" cy="${pt.y}" r="4" fill="var(--primary)"/>`).join('')}</svg></div>
<div style="background:var(--card);padding:24px;border-radius:12px;box-shadow:var(--shadow);margin-bottom:24px"><h3 style="margin-bottom:16px;font-size:16px">ทักษะ</h3>
<div class="skill-bars">${skills.map(s => `<div class="skill-bar-item"><div class="label"><span>${s.name}</span><span>${s.val}%</span></div><div class="skill-bar-track"><div class="skill-bar-fill" style="width:${s.val}%;background:var(--primary)"></div></div></div>`).join('')}</div>
<p style="margin-top:12px;font-size:14px"><i class="fas fa-dumbbell" style="color:var(--success)"></i> จุดแข็ง: <b>${strongest.name}</b> | <i class="fas fa-chart-line" style="color:var(--accent)"></i> ควรพัฒนา: <b>${weakest.name}</b></p></div>
<div style="background:var(--card);padding:24px;border-radius:12px;box-shadow:var(--shadow);margin-bottom:24px;overflow-x:auto"><h3 style="margin-bottom:16px;font-size:16px">ประวัติการทดสอบ</h3>
<table class="history-table"><thead><tr><th>วันที่</th><th>รูปแบบ</th><th>คะแนน</th><th>ระดับ</th><th>เวลา</th></tr></thead><tbody>${[...h].reverse().map(t => { const levelData = CEFR.find(c => c.level === t.level) || CEFR[0]; return `<tr><td>${new Date(t.date).toLocaleDateString('th-TH')}</td><td>${escapeHTML(t.mode)}</td><td>${Number(t.score) || 0}%</td><td><span class="cefr-badge" style="background:${levelData.color};padding:2px 8px;font-size:12px">${escapeHTML(t.level)}</span></td><td>${Math.round((t.timeTaken || 0) / 60)} นาที</td></tr>`; }).join('')}</tbody></table></div>
<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-sm btn-danger" onclick="clearData()" aria-label="ล้างข้อมูลทั้งหมด"><i class="fas fa-trash"></i> ล้างข้อมูลทั้งหมด</button><button class="btn btn-sm btn-outline" onclick="exportData()" aria-label="ส่งออกข้อมูล"><i class="fas fa-download"></i> ส่งออกข้อมูล</button></div>`;
}

function showInputModal(title, label, value, onSubmit) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalMsg').innerHTML = `<label class="modal-input-label" for="modalTextInput">${escapeHTML(label)}</label><input id="modalTextInput" class="modal-input" type="text" value="${escapeAttr(value || '')}" maxlength="40">`;
    document.getElementById('modalBtns').innerHTML = '<button class="btn btn-sm btn-outline" id="modalCancelBtn">ยกเลิก</button><button class="btn btn-sm btn-primary" id="modalSaveBtn">บันทึก</button>';
    document.getElementById('modalCancelBtn').addEventListener('click', hideModal);
    document.getElementById('modalSaveBtn').addEventListener('click', () => {
        const nextValue = document.getElementById('modalTextInput').value.trim();
        hideModal();
        onSubmit(nextValue);
    });
    document.getElementById('modalOverlay').classList.add('show');
    setTimeout(() => document.getElementById('modalTextInput')?.focus(), 50);
}

async function editNickname() { 
    const currentNick = currentUser?.nickname || JSON.parse(localStorage.getItem('englishTest_profile') || '{}').nickname || '';
    showInputModal('แก้ไขชื่อเล่น', 'ชื่อที่แสดงบนเว็บ', currentNick, async (n) => {
    if (n && n.trim()) { 
        if (currentUser) {
            try {
                await fetch('/api/profile', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nickname: n.trim() })
                });
                currentUser.nickname = n.trim();
                updateNavAuth();
            } catch(e) { console.error('Update nickname error:', e); }
        } else {
            let p = JSON.parse(localStorage.getItem('englishTest_profile') || '{}'); 
            p.nickname = n.trim(); 
            localStorage.setItem('englishTest_profile', JSON.stringify(p)); 
        }
        renderProfile(); 
    } 
    });
}

function clearData() { 
    showModal('ล้างข้อมูลทั้งหมด', 'ข้อมูลทั้งหมดจะถูกลบ ไม่สามารถกู้คืนได้', [
        { text: 'ยกเลิก', cls: 'btn btn-sm btn-outline', fn: hideModal }, 
        { text: 'ลบทั้งหมด', cls: 'btn btn-sm btn-danger', fn: async () => { 
            if (currentUser) {
                try { await fetch('/api/history', { method: 'DELETE' }); } catch(e) {}
            }
            localStorage.removeItem('englishTest_history'); 
            localStorage.removeItem('englishTest_profile'); 
            hideModal(); 
            renderProfile(); 
            showToast('ล้างข้อมูลสำเร็จ', 'success'); 
        } }
    ]); 
}

async function exportData() { 
    let data;
    if (currentUser) {
        try {
            const [profileRes, historyRes] = await Promise.all([
                fetch('/api/profile'),
                fetch('/api/history')
            ]);
            const p = await profileRes.json();
            const h = await historyRes.json();
            data = { profile: p.profile, history: h.history };
        } catch(e) {
            data = { profile: {}, history: [] };
        }
    } else {
        data = { 
            profile: JSON.parse(localStorage.getItem('englishTest_profile') || '{}'), 
            history: JSON.parse(localStorage.getItem('englishTest_history') || '[]') 
        };
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); 
    const url = URL.createObjectURL(blob); 
    const a = document.createElement('a'); 
    a.href = url; 
    a.download = 'lingua_level_data.json'; 
    a.click(); 
    URL.revokeObjectURL(url); 
    showToast('ส่งออกข้อมูลสำเร็จ', 'success'); 
}

/* ==========================================================================
   ADMIN CONSOLE
   ========================================================================== */
function isAdminUser() {
    return currentUser && currentUser.role === 'admin';
}

async function renderAdmin() {
    const el = document.getElementById('adminContent');
    if (!el) return;

    if (!currentUser) {
        el.innerHTML = `<div class="profile-auth-prompt"><div class="auth-prompt-icon"><i class="fas fa-lock" style="font-size:32px;color:var(--primary)"></i></div><h3>เข้าสู่ระบบผู้ดูแล</h3><p>ต้องเข้าสู่ระบบด้วยบัญชี admin ก่อนจัดการคลังข้อสอบ</p><button class="btn btn-primary" onclick="showAuthModal()"><i class="fas fa-sign-in-alt"></i> เข้าสู่ระบบ</button></div>`;
        return;
    }

    if (!isAdminUser()) {
        el.innerHTML = `<div class="profile-auth-prompt"><div class="auth-prompt-icon"><i class="fas fa-shield-halved" style="font-size:32px;color:var(--warning)"></i></div><h3>ไม่มีสิทธิ์เข้าถึง</h3><p>บัญชีนี้ยังไม่ใช่ผู้ดูแลระบบ กรุณาใช้บัญชี admin</p></div>`;
        return;
    }

    el.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin fa-2x" style="color:var(--primary)"></i><p>กำลังโหลดข้อมูลหลังบ้าน...</p></div>';
    try {
        const [summaryRes, questionsRes] = await Promise.all([
            fetch('/api/admin/summary'),
            fetch('/api/admin/questions')
        ]);
        if (!summaryRes.ok || !questionsRes.ok) throw new Error('Unable to load admin data');
        const summaryData = await summaryRes.json();
        const questionsData = await questionsRes.json();
        currentAdminQuestions = questionsData.questions || [];
        el.innerHTML = renderAdminDashboard(summaryData.summary || {}, currentAdminQuestions);
        setTimeout(syncAdminListeningFields, 0);
    } catch (err) {
        console.error('Admin load error:', err);
        el.innerHTML = `<div class="profile-auth-prompt"><h3>โหลดหลังบ้านไม่สำเร็จ</h3><p>กรุณาตรวจสอบ server หรือสิทธิ์ผู้ดูแล</p><button class="btn btn-primary" onclick="renderAdmin()">ลองใหม่</button></div>`;
    }
}

function renderAdminDashboard(summary, questions) {
    const activeCount = questions.filter(q => q.is_active).length;
    const inactiveCount = questions.length - activeCount;
    const listeningCount = questions.filter(q => q.type === 'listening' || q.skill === 'Listening').length;
    return `
<div class="admin-summary-grid">
    <div class="p-stat-card"><div class="val">${summary.questions || activeCount}</div><div class="lbl">ข้อสอบใช้งาน</div></div>
    <div class="p-stat-card"><div class="val">${summary.inactiveQuestions || inactiveCount}</div><div class="lbl">ข้อสอบปิดอยู่</div></div>
    <div class="p-stat-card"><div class="val">${summary.users || 0}</div><div class="lbl">ผู้ใช้</div></div>
    <div class="p-stat-card"><div class="val">${summary.averageScore || 0}%</div><div class="lbl">คะแนนเฉลี่ย</div></div>
    <div class="p-stat-card"><div class="val">${listeningCount}</div><div class="lbl">Listening</div></div>
</div>
<div class="admin-layout">
    <section class="admin-panel">
        ${renderAdminQuestionForm()}
    </section>
    <section class="admin-panel admin-question-list-panel">
        <div class="admin-tools">
            <div>
                <h3>รายการข้อสอบ</h3>
                <p>${questions.length} ข้อทั้งหมด</p>
            </div>
            <div>
                <button class="btn btn-sm btn-outline" onclick="exportAdminQuestions()"><i class="fas fa-download"></i> Export</button>
                <button class="btn btn-sm btn-outline" onclick="showImportQuestions()"><i class="fas fa-upload"></i> Import</button>
            </div>
        </div>
        <div class="admin-filter-row">
            <label><i class="fas fa-search"></i><input id="adminFilterText" type="search" placeholder="ค้นหา ID, คำถาม, หัวข้อ" value="${escapeAttr(adminSearchTerm)}" oninput="applyAdminQuestionFilters()"></label>
            <select id="adminFilterSkill" onchange="applyAdminQuestionFilters()">
                <option value="all"${adminSkillFilter === 'all' ? ' selected' : ''}>ทุกทักษะ</option>
                ${SKILL_CONFIG.map(item => `<option value="${item.skill}"${adminSkillFilter === item.skill ? ' selected' : ''}>${item.name}</option>`).join('')}
                <option value="audio"${adminSkillFilter === 'audio' ? ' selected' : ''}>มีไฟล์เสียง</option>
                <option value="inactive"${adminSkillFilter === 'inactive' ? ' selected' : ''}>ปิดใช้งาน</option>
            </select>
        </div>
        <div class="admin-table-wrap" id="adminQuestionTableWrap">${renderAdminQuestionTable(getFilteredAdminQuestions(questions))}</div>
        <div id="adminImportBox" class="admin-import-box" style="display:none">
            <textarea id="adminImportText" rows="7" placeholder='วาง JSON array ของข้อสอบ เช่น [{"type":"grammar",...}]'></textarea>
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">
                <button class="btn btn-sm btn-outline" onclick="hideImportQuestions()">ยกเลิก</button>
                <button class="btn btn-sm btn-primary" onclick="importAdminQuestions()">นำเข้า</button>
            </div>
        </div>
    </section>
</div>`;
}

function renderAdminQuestionForm(question = null) {
    const q = question || {
        type: 'grammar',
        level: 'A1',
        skill: 'Grammar',
        question: '',
        options: ['', '', '', ''],
        correct: 0,
        explanation: '',
        difficulty: 3,
        topic: '',
        is_active: true,
        audio_url: '',
        audio_filename: '',
        audio_mime: '',
        audio_size: 0
    };
    if (q.skill === 'Listening') q.type = 'listening';
    if (ADMIN_SKILL_BY_TYPE[q.type]) q.skill = ADMIN_SKILL_BY_TYPE[q.type];
    adminEditingQuestionId = question ? q.id : null;
    return `
<form id="adminQuestionForm" class="admin-form" onsubmit="saveAdminQuestion(event)">
    <div class="admin-form-title">
        <h3>${question ? 'แก้ไขข้อสอบ #' + q.id : 'เพิ่มข้อสอบใหม่'}</h3>
        ${question ? '<button type="button" class="btn btn-sm btn-outline" onclick="resetAdminForm()">ยกเลิกแก้ไข</button>' : ''}
    </div>
    <div class="admin-form-grid">
        <label>ประเภท<select id="adminType" onchange="syncAdminTypeFields()"><option value="grammar"${q.type === 'grammar' ? ' selected' : ''}>Grammar</option><option value="vocabulary"${q.type === 'vocabulary' ? ' selected' : ''}>Vocabulary</option><option value="reading"${q.type === 'reading' ? ' selected' : ''}>Reading</option><option value="listening"${q.type === 'listening' ? ' selected' : ''}>Listening</option></select></label>
        <label>ระดับ<select id="adminLevel">${LEVEL_ORDER.map(lv => `<option value="${lv}"${q.level === lv ? ' selected' : ''}>${lv}</option>`).join('')}</select></label>
        <label>ทักษะ<select id="adminSkill" onchange="syncAdminSkillFields()"${q.type === 'listening' || q.skill === 'Listening' ? ' disabled' : ''}><option value="Grammar"${q.skill === 'Grammar' ? ' selected' : ''}>Grammar</option><option value="Vocabulary"${q.skill === 'Vocabulary' ? ' selected' : ''}>Vocabulary</option><option value="Reading Comprehension"${q.skill === 'Reading Comprehension' ? ' selected' : ''}>Reading Comprehension</option><option value="Listening"${q.skill === 'Listening' ? ' selected' : ''}>Listening</option></select></label>
        <label>ความยาก<input id="adminDifficulty" type="number" min="1" max="5" value="${Number(q.difficulty || 3)}"></label>
    </div>
    <div class="audio-upload-card" id="adminAudioCard">
        <div>
            <strong><i class="fas fa-headphones"></i> ไฟล์เสียงสำหรับ Listening</strong>
            <p>รองรับ MP3 สูงสุด 20MB และจะแสดงในข้อสอบ Normal/Full โดยอัตโนมัติเมื่อคำถามเป็น Listening</p>
        </div>
        <input id="adminAudioUrl" type="hidden" value="${escapeAttr(q.audio_url || '')}">
        <input id="adminAudioFilename" type="hidden" value="${escapeAttr(q.audio_filename || '')}">
        <input id="adminAudioMime" type="hidden" value="${escapeAttr(q.audio_mime || '')}">
        <input id="adminAudioSize" type="hidden" value="${Number(q.audio_size || 0)}">
        <input id="adminAudioFile" type="file" accept="audio/mpeg,audio/mp3,.mp3">
        <button class="btn btn-sm btn-outline" type="button" onclick="uploadAdminAudio()"><i class="fas fa-upload"></i> Upload MP3</button>
        <div id="adminAudioPreview">${q.audio_url ? renderAudioPlayer(q.audio_url, q.audio_filename || 'Listening audio') : '<span class="audio-empty">ยังไม่ได้เลือกไฟล์เสียง</span>'}</div>
    </div>
    <label>หัวข้อ<input id="adminTopic" type="text" maxlength="80" value="${escapeAttr(q.topic || '')}" placeholder="เช่น Tense, Idiom, Main idea"></label>
    <label>คำถาม<textarea id="adminQuestionText" rows="3" required>${escapeHTML(q.question || '')}</textarea></label>
    <div class="admin-options">
        ${[0,1,2,3].map(i => `<label>ตัวเลือก ${String.fromCharCode(65 + i)}<input id="adminOption${i}" type="text" required value="${escapeAttr(q.options?.[i] || '')}"></label>`).join('')}
    </div>
    <div class="admin-form-grid">
        <label>เฉลย<select id="adminCorrect">${[0,1,2,3].map(i => `<option value="${i}"${Number(q.correct) === i ? ' selected' : ''}>${String.fromCharCode(65 + i)}</option>`).join('')}</select></label>
        <label class="admin-check"><input id="adminActive" type="checkbox"${q.is_active === false ? '' : ' checked'}> เปิดใช้งาน</label>
    </div>
    <label>คำอธิบาย<textarea id="adminExplanation" rows="3" required>${escapeHTML(q.explanation || '')}</textarea></label>
    <button class="btn btn-primary" type="submit"><i class="fas fa-save"></i> ${question ? 'บันทึกการแก้ไข' : 'เพิ่มข้อสอบ'}</button>
</form>`;
}

function getFilteredAdminQuestions(questions = currentAdminQuestions) {
    const term = String(adminSearchTerm || '').trim().toLowerCase();
    return questions.filter(q => {
        const textMatch = !term || [
            q.id,
            q.level,
            q.skill,
            q.type,
            q.topic,
            q.question
        ].some(value => String(value || '').toLowerCase().includes(term));
        let filterMatch = true;
        if (adminSkillFilter === 'audio') filterMatch = Boolean(q.audio_url);
        else if (adminSkillFilter === 'inactive') filterMatch = !q.is_active;
        else if (adminSkillFilter !== 'all') filterMatch = q.skill === adminSkillFilter;
        return textMatch && filterMatch;
    });
}

function applyAdminQuestionFilters() {
    adminSearchTerm = document.getElementById('adminFilterText')?.value || '';
    adminSkillFilter = document.getElementById('adminFilterSkill')?.value || 'all';
    const wrap = document.getElementById('adminQuestionTableWrap');
    if (wrap) wrap.innerHTML = renderAdminQuestionTable(getFilteredAdminQuestions());
}

function renderAdminQuestionTableModern(questions) {
    if (!questions.length) return '<div class="empty-state"><p>ไม่พบข้อสอบตามเงื่อนไขที่ค้นหา</p></div>';
    return `<table class="history-table admin-question-table"><thead><tr><th>ID</th><th>ระดับ</th><th>ทักษะ</th><th>คำถาม</th><th>เสียง</th><th>สถานะ</th><th></th></tr></thead><tbody>${questions.map(q => {
        const cefrColor = CEFR.find(c => c.level === q.level)?.color || 'var(--primary)';
        const skill = getSkillConfig(q.skill);
        return `
<tr class="${q.is_active ? '' : 'is-inactive'}">
    <td>${q.id}</td>
    <td><span class="cefr-badge" style="background:${cefrColor};padding:2px 8px;font-size:12px">${escapeHTML(q.level)}</span></td>
    <td><span class="admin-skill-chip"><i class="fas ${skill.icon}"></i>${escapeHTML(q.skill)}</span></td>
    <td><strong>${escapeHTML(q.topic || q.type || '')}</strong><br>${escapeHTML(q.question).slice(0, 130)}${String(q.question || '').length > 130 ? '...' : ''}</td>
    <td class="audio-cell">${q.audio_url ? '<i class="fas fa-volume-high"></i><span>MP3</span>' : '<span class="muted">-</span>'}</td>
    <td>${q.is_active ? '<span class="status-pill online">ใช้งาน</span>' : '<span class="status-pill offline">ปิดอยู่</span>'}</td>
    <td class="admin-actions"><button class="btn btn-sm btn-outline" onclick="editAdminQuestion(${q.id})" title="แก้ไข"><i class="fas fa-pen"></i></button>${q.is_active ? `<button class="btn btn-sm btn-danger" onclick="toggleAdminQuestion(${q.id}, false)" title="ปิดใช้งาน"><i class="fas fa-ban"></i></button>` : `<button class="btn btn-sm btn-success" onclick="toggleAdminQuestion(${q.id}, true)" title="เปิดใช้งาน"><i class="fas fa-rotate-left"></i></button>`}</td>
</tr>`;
    }).join('')}</tbody></table>`;
}

function renderAdminQuestionTable(questions) {
    return renderAdminQuestionTableModern(questions);
}

function collectAdminQuestionPayload() {
    const type = document.getElementById('adminType').value;
    const isListening = type === 'listening';
    return {
        type,
        level: document.getElementById('adminLevel').value,
        skill: document.getElementById('adminSkill').value,
        difficulty: Number(document.getElementById('adminDifficulty').value),
        topic: document.getElementById('adminTopic').value.trim(),
        question: document.getElementById('adminQuestionText').value.trim(),
        options: [0, 1, 2, 3].map(i => document.getElementById('adminOption' + i).value.trim()),
        correct: Number(document.getElementById('adminCorrect').value),
        explanation: document.getElementById('adminExplanation').value.trim(),
        is_active: document.getElementById('adminActive').checked,
        audio_url: isListening ? document.getElementById('adminAudioUrl')?.value || '' : '',
        audio_filename: isListening ? document.getElementById('adminAudioFilename')?.value || '' : '',
        audio_mime: isListening ? document.getElementById('adminAudioMime')?.value || '' : '',
        audio_size: isListening ? Number(document.getElementById('adminAudioSize')?.value || 0) : 0
    };
}

const ADMIN_SKILL_BY_TYPE = {
    grammar: 'Grammar',
    vocabulary: 'Vocabulary',
    reading: 'Reading Comprehension',
    listening: 'Listening'
};

const ADMIN_TYPE_BY_SKILL = {
    Grammar: 'grammar',
    Vocabulary: 'vocabulary',
    'Reading Comprehension': 'reading',
    Listening: 'listening'
};

function updateAdminSkillLockState() {
    const type = document.getElementById('adminType');
    const skill = document.getElementById('adminSkill');
    if (!type || !skill) return;
    skill.disabled = type.value === 'listening';
    const card = document.getElementById('adminAudioCard');
    if (card) card.classList.toggle('is-required', type.value === 'listening' || skill.value === 'Listening');
}

function syncAdminTypeFields() {
    const type = document.getElementById('adminType');
    const skill = document.getElementById('adminSkill');
    if (!type || !skill) return;
    skill.value = ADMIN_SKILL_BY_TYPE[type.value] || 'Grammar';
    updateAdminSkillLockState();
}

function syncAdminSkillFields() {
    const type = document.getElementById('adminType');
    const skill = document.getElementById('adminSkill');
    if (!type || !skill) return;
    type.value = ADMIN_TYPE_BY_SKILL[skill.value] || 'grammar';
    updateAdminSkillLockState();
}

function syncAdminListeningFields() {
    const type = document.getElementById('adminType');
    const skill = document.getElementById('adminSkill');
    if (!type || !skill) return;
    if (type.value === 'listening') skill.value = 'Listening';
    else if (skill.value === 'Listening') skill.value = ADMIN_SKILL_BY_TYPE[type.value] || 'Grammar';
    updateAdminSkillLockState();
}

async function uploadAdminAudio() {
    const input = document.getElementById('adminAudioFile');
    const file = input?.files?.[0];
    if (!file) {
        showToast('กรุณาเลือกไฟล์ MP3 ก่อน', 'error');
        return;
    }
    if (!file.name.toLowerCase().endsWith('.mp3')) {
        showToast('รองรับเฉพาะไฟล์ .mp3', 'error');
        return;
    }
    if (file.size > 20 * 1024 * 1024) {
        showToast('ไฟล์เสียงต้องไม่เกิน 20MB', 'error');
        return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'listening-audio.mp3';
    const preview = document.getElementById('adminAudioPreview');
    if (preview) preview.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';

    try {
        const res = await fetch('/api/admin/audio', {
            method: 'POST',
            headers: {
                'Content-Type': file.type || 'audio/mpeg',
                'X-Filename': safeName
            },
            body: file
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');
        document.getElementById('adminAudioUrl').value = data.audio.url;
        document.getElementById('adminAudioFilename').value = data.audio.filename || safeName;
        document.getElementById('adminAudioMime').value = data.audio.mime || 'audio/mpeg';
        document.getElementById('adminAudioSize').value = data.audio.size || file.size;
        if (preview) preview.innerHTML = renderAudioPlayer(data.audio.url, data.audio.filename || safeName);
        document.getElementById('adminType').value = 'listening';
        document.getElementById('adminSkill').value = 'Listening';
        syncAdminListeningFields();
        showToast('Upload MP3 สำเร็จ', 'success');
    } catch (err) {
        if (preview) preview.innerHTML = '<span class="audio-empty">Upload ไม่สำเร็จ</span>';
        showToast(err.message, 'error');
    }
}

async function saveAdminQuestion(event) {
    event.preventDefault();
    const payload = collectAdminQuestionPayload();
    if ((payload.type === 'listening' || payload.skill === 'Listening') && !payload.audio_url) {
        showToast('คำถาม Listening ต้อง upload MP3 ก่อนบันทึก', 'error');
        return;
    }
    const url = adminEditingQuestionId ? `/api/admin/questions/${adminEditingQuestionId}` : '/api/admin/questions';
    const method = adminEditingQuestionId ? 'PUT' : 'POST';
    try {
        const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Save failed');
        showToast('บันทึกข้อสอบสำเร็จ', 'success');
        adminEditingQuestionId = null;
        await renderAdmin();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function editAdminQuestion(id) {
    const q = currentAdminQuestions.find(item => Number(item.id) === Number(id));
    if (!q) return;
    const panel = document.querySelector('.admin-panel');
    if (panel) panel.innerHTML = renderAdminQuestionForm(q);
    setTimeout(syncAdminListeningFields, 0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetAdminForm() {
    adminEditingQuestionId = null;
    const panel = document.querySelector('.admin-panel');
    if (panel) panel.innerHTML = renderAdminQuestionForm();
    setTimeout(syncAdminListeningFields, 0);
}

function toggleAdminQuestion(id, active) {
    showModal(active ? 'เปิดใช้งานข้อสอบ' : 'ปิดใช้งานข้อสอบ', active ? 'ต้องการนำข้อสอบนี้กลับมาใช้งานหรือไม่?' : 'ข้อสอบนี้จะไม่ถูกนำไปออกในแบบทดสอบ แต่ข้อมูลยังไม่ถูกลบถาวร', [
        { text: 'ยกเลิก', cls: 'btn btn-sm btn-outline', fn: hideModal },
        { text: active ? 'เปิดใช้งาน' : 'ปิดใช้งาน', cls: active ? 'btn btn-sm btn-success' : 'btn btn-sm btn-danger', fn: async () => {
            hideModal();
            const url = active ? `/api/admin/questions/${id}/restore` : `/api/admin/questions/${id}`;
            const method = active ? 'POST' : 'DELETE';
            const res = await fetch(url, { method });
            if (res.ok) {
                showToast('อัปเดตสถานะข้อสอบแล้ว', 'success');
                renderAdmin();
            } else {
                showToast('อัปเดตสถานะไม่สำเร็จ', 'error');
            }
        } }
    ]);
}

function exportAdminQuestions() {
    const data = currentAdminQuestions.map(q => ({
        id: q.id,
        type: q.type,
        level: q.level,
        skill: q.skill,
        question: q.question,
        options: q.options,
        correct: q.correct,
        explanation: q.explanation,
        difficulty: q.difficulty,
        topic: q.topic,
        is_active: q.is_active,
        audio_url: q.audio_url || '',
        audio_filename: q.audio_filename || '',
        audio_mime: q.audio_mime || '',
        audio_size: q.audio_size || 0
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lingua_level_questions.json';
    a.click();
    URL.revokeObjectURL(url);
}

function showImportQuestions() {
    document.getElementById('adminImportBox').style.display = 'block';
}

function hideImportQuestions() {
    document.getElementById('adminImportBox').style.display = 'none';
}

async function importAdminQuestions() {
    try {
        const parsed = JSON.parse(document.getElementById('adminImportText').value);
        const questions = Array.isArray(parsed) ? parsed : parsed.questions;
        if (!Array.isArray(questions)) throw new Error('Import data must be a JSON array or an object with a questions array.');
        const res = await fetch('/api/admin/questions/import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ questions })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Import failed');
        showToast(`นำเข้า ${data.count} ข้อสำเร็จ`, 'success');
        renderAdmin();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

/* ==========================================================================
   UTILITY FUNCTIONS
   ========================================================================== */
function showToast(msg, type) { 
    const t = document.getElementById('toastEl'); 
    t.textContent = msg; 
    t.className = 'toast ' + type + ' show'; 
    setTimeout(() => t.classList.remove('show'), 3000); 
}

function showModal(title, msg, btns) { 
    document.getElementById('modalTitle').textContent = title; 
    document.getElementById('modalMsg').textContent = msg; 
    document.getElementById('modalBtns').innerHTML = btns.map((b, i) => `<button class="${b.cls}" id="mbtn${i}">${b.text}</button>`).join(''); 
    btns.forEach((b, i) => document.getElementById('mbtn' + i).addEventListener('click', b.fn)); 
    document.getElementById('modalOverlay').classList.add('show'); 
}

function hideModal() { 
    document.getElementById('modalOverlay').classList.remove('show'); 
}

function launchConfetti() {
    const colors = ['#E74C3C', '#F5A623', '#27AE60', '#2E86C1', '#8E44AD']; 
    for (let i = 0; i < 50; i++) { 
        const c = document.createElement('div'); 
        c.className = 'confetti-piece'; 
        c.style.cssText = `left:${Math.random() * 100}vw;top:-10px;width:${6 + Math.random() * 8}px;height:${6 + Math.random() * 8}px;background:${colors[i % 5]};border-radius:${Math.random() > 0.5 ? '50%' : '0'};opacity:1;animation:confettiFall ${2 + Math.random() * 2}s ease-out forwards;`; 
        document.body.appendChild(c); 
        setTimeout(() => c.remove(), 4000); 
    }
    if (!document.getElementById('confettiStyle')) { 
        const s = document.createElement('style'); 
        s.id = 'confettiStyle'; 
        s.textContent = '@keyframes confettiFall{0%{transform:translateY(0) rotate(0);opacity:1}100%{transform:translateY(100vh) rotate(720deg);opacity:0}}'; 
        document.head.appendChild(s); 
    }
}

/* ==========================================================================
   AUTH FUNCTIONS
   ========================================================================== */

async function checkAuth() {
    try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (data.user) {
            currentUser = data.user;
        } else {
            currentUser = null;
        }
    } catch(e) {
        currentUser = null;
    }
    updateNavAuth();
}

function updateNavAuth() {
    const loginBtn = document.getElementById('navLoginBtn');
    const userInfo = document.getElementById('navUserInfo');
    const avatar = document.getElementById('navAvatar');
    const username = document.getElementById('navUsername');
    const adminNavItem = document.getElementById('adminNavItem');
    const canAccessAdmin = isAdminUser();

    if (adminNavItem) {
        adminNavItem.style.display = canAccessAdmin ? '' : 'none';
    }
    if (!canAccessAdmin && currentPage === 'admin') {
        navigateTo('home');
    }
    
    if (currentUser) {
        loginBtn.style.display = 'none';
        userInfo.style.display = 'flex';
        const nick = currentUser.nickname || currentUser.username;
        const color = currentUser.avatar_color || '#1E3A5F';
        avatar.style.background = color;
        avatar.textContent = nick.slice(0, 2);
        username.textContent = nick;
    } else {
        loginBtn.style.display = 'inline-flex';
        userInfo.style.display = 'none';
    }
}

function showAuthModal() {
    document.getElementById('authModalOverlay').classList.add('show');
    document.getElementById('loginError').textContent = '';
    document.getElementById('registerError').textContent = '';
    document.getElementById('loginUsername').value = '';
    document.getElementById('loginPassword').value = '';
    document.getElementById('regUsername').value = '';
    document.getElementById('regPassword').value = '';
    document.getElementById('regNickname').value = '';
}

function hideAuthModal() {
    document.getElementById('authModalOverlay').classList.remove('show');
}

function switchAuthTab(tab) {
    document.getElementById('tabLogin').classList.toggle('active', tab === 'login');
    document.getElementById('tabRegister').classList.toggle('active', tab === 'register');
    document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
    document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
    document.getElementById('loginError').textContent = '';
    document.getElementById('registerError').textContent = '';
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    const btn = document.getElementById('loginSubmitBtn');
    
    errorEl.textContent = '';
    btn.disabled = true;
    btn.textContent = 'กำลังเข้าสู่ระบบ...';
    
    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        
        if (data.success) {
            currentUser = data.user;
            updateNavAuth();
            hideAuthModal();
            showToast(`ยินดีต้อนรับ ${currentUser.nickname || currentUser.username}!`, 'success');
            if (currentPage === 'profile') renderProfile();
        } else {
            errorEl.textContent = data.error || 'เข้าสู่ระบบไม่สำเร็จ';
        }
    } catch(e) {
        errorEl.textContent = 'เกิดข้อผิดพลาด กรุณาลองใหม่';
    } finally {
        btn.disabled = false;
        btn.textContent = 'เข้าสู่ระบบ';
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value;
    const nickname = document.getElementById('regNickname').value.trim();
    const errorEl = document.getElementById('registerError');
    const btn = document.getElementById('registerSubmitBtn');
    
    errorEl.textContent = '';
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        errorEl.textContent = 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร และมีทั้งตัวอักษรกับตัวเลข';
        return;
    }
    btn.disabled = true;
    btn.textContent = 'กำลังสมัคร...';
    
    try {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, nickname: nickname || undefined })
        });
        const data = await res.json();
        
        if (data.success) {
            currentUser = data.user;
            updateNavAuth();
            hideAuthModal();
            showToast(`สมัครสำเร็จ! ยินดีต้อนรับ ${currentUser.nickname}!`, 'success');
            if (currentPage === 'profile') renderProfile();
        } else {
            errorEl.textContent = data.error || 'สมัครสมาชิกไม่สำเร็จ';
        }
    } catch(e) {
        errorEl.textContent = 'เกิดข้อผิดพลาด กรุณาลองใหม่';
    } finally {
        btn.disabled = false;
        btn.textContent = 'สมัครสมาชิก';
    }
}

async function logout() {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
    } catch(e) {}
    currentUser = null;
    updateNavAuth();
    showToast('ออกจากระบบแล้ว', 'success');
    if (currentPage === 'profile') renderProfile();
}

/* ==========================================================================
   THEME SETUP
   ========================================================================== */
const themeToggle = document.getElementById('themeToggle');
const setDarkMode = (isDark) => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    themeToggle.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
};

themeToggle.addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'dark';
    setDarkMode(isDark);
});

const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    setDarkMode(true);
}

// Start application
init();
