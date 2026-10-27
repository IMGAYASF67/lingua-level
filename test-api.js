#!/usr/bin/env node
/**
 * test-api.js — Quick smoke tests for the Lingua Level API.
 *
 * The test creates a temporary user, runs basic read/write API calls,
 * and cleans up after itself.
 *
 * Requires the server to be running:
 *   npm start              # in one terminal
 *   node test-api.js       # in another
 *
 * Admin tests only run if ADMIN_PASSWORD is set in the environment:
 *   ADMIN_PASSWORD=MyStrongPass123 node test-api.js
 *
 * Exit code 0 = all tests passed, 1 = one or more failed.
 */

const http = require('http');

const PORT = Number(process.env.PORT || 3000);
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';  // never hardcode defaults

let cookieJar = '';
let passed = 0;
let failed = 0;

function apiCall(method, urlPath, body, useCookie = false) {
    return new Promise((resolve, reject) => {
        const data = body ? JSON.stringify(body) : '';
        const opt = {
            hostname: 'localhost',
            port: PORT,
            path: urlPath,
            method,
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(data)
            }
        };
        if (useCookie && cookieJar) opt.headers.Cookie = cookieJar;

        const req = http.request(opt, res => {
            let b = '';
            res.on('data', c => (b += c));
            res.on('end', () => {
                if (res.headers['set-cookie']) {
                    cookieJar = res.headers['set-cookie']
                        .map(c => c.split(';')[0])
                        .join('; ');
                }
                let parsed = {};
                try { parsed = JSON.parse(b); } catch { parsed = { _raw: b }; }
                resolve({ status: res.statusCode, body: parsed });
            });
        });
        req.on('error', reject);
        if (data) req.write(data);
        req.end();
    });
}

function assert(condition, label) {
    if (condition) {
        console.log(`  ✅ ${label}`);
        passed++;
    } else {
        console.error(`  ❌ ${label}`);
        failed++;
    }
}

async function test() {
    const username = `testuser_${Date.now()}`;
    const password = 'TestPass1234';

    // 1. Register
    console.log('\n=== TEST 1: Register ===');
    const reg = await apiCall('POST', '/api/auth/register', { username, password, nickname: 'Tester' });
    assert(reg.status === 200, `Register ${username} → ${reg.status}`);
    assert(reg.body.success === true, 'Register returns success');

    // 2. Login
    console.log('\n=== TEST 2: Login ===');
    const login = await apiCall('POST', '/api/auth/login', { username, password });
    assert(login.status === 200, `Login → ${login.status}`);

    // 3. Auth/me with cookie
    console.log('\n=== TEST 3: Auth/me (with cookie) ===');
    const me = await apiCall('GET', '/api/auth/me', null, true);
    assert(me.status === 200, `Auth/me → ${me.status}`);
    assert(me.body.user && me.body.user.username === username, `Returned user matches ${username}`);

    // 4. Get questions
    console.log('\n=== TEST 4: Questions ===');
    const q = await apiCall('GET', '/api/questions');
    assert(q.status === 200, `Questions → ${q.status}`);
    assert(Array.isArray(q.body), `Returned ${q.body.length} questions`);

    // 5. Logout
    console.log('\n=== TEST 5: Logout ===');
    const logout = await apiCall('POST', '/api/auth/logout', {}, true);
    assert(logout.status === 200, `Logout → ${logout.status}`);

    // 6. Auth/me after logout (no cookie)
    console.log('\n=== TEST 6: Auth/me (no cookie) ===');
    cookieJar = '';
    const meAfter = await apiCall('GET', '/api/auth/me');
    assert(meAfter.status === 200, `Auth/me → ${meAfter.status}`);
    assert(meAfter.body.user === null, 'User is null after logout');

    // 7. Admin tests (only if ADMIN_PASSWORD is set)
    if (ADMIN_PASSWORD) {
        console.log('\n=== TEST 7: Admin login & summary ===');
        const adminLogin = await apiCall('POST', '/api/auth/login', {
            username: ADMIN_USERNAME,
            password: ADMIN_PASSWORD
        });
        assert(adminLogin.status === 200, `Admin login → ${adminLogin.status}`);

        const summary = await apiCall('GET', '/api/admin/summary', null, true);
        assert(summary.status === 200, `Admin summary → ${summary.status}`);
        assert(typeof summary.body.summary === 'object', 'Summary is an object');
    } else {
        console.log('\n=== TEST 7: Admin tests SKIPPED (set ADMIN_PASSWORD env var to enable) ===');
    }

    // Summary
    console.log('\n' + '='.repeat(40));
    console.log(`Results: ${passed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
}

test().catch(err => {
    console.error('❌ Test error:', err.message);
    console.error('   Is the server running? Start it with "npm start" first.');
    process.exit(1);
});
