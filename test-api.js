// Quick API test script
const http = require('http');

let cookieJar = '';

function apiCall(method, path, body, useCookie = false) {
    return new Promise((resolve, reject) => {
        const data = body ? JSON.stringify(body) : '';
        const opt = {
            hostname: 'localhost', port: Number(process.env.PORT || 3000), path, method,
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
        };
        if (useCookie && cookieJar) opt.headers.Cookie = cookieJar;
        const req = http.request(opt, res => {
            let b = '';
            res.on('data', c => b += c);
            res.on('end', () => {
                console.log(`${method} ${path} => ${res.statusCode}`);
                console.log(b);
                console.log('---');
                if (res.headers['set-cookie']) {
                    cookieJar = res.headers['set-cookie'].map(c => c.split(';')[0]).join('; ');
                }
                resolve({ status: res.statusCode, body: JSON.parse(b), headers: res.headers });
            });
        });
        req.on('error', reject);
        if (data) req.write(data);
        req.end();
    });
}

async function test() {
    const username = `testuser_${Date.now()}`;

    // 1. Register
    console.log('=== TEST 1: Register ===');
    await apiCall('POST', '/api/auth/register', { username, password: 'Test1234', nickname: 'Tester' });

    // 2. Login
    console.log('=== TEST 2: Login ===');
    await apiCall('POST', '/api/auth/login', { username, password: 'Test1234' });

    // 3. Get questions
    console.log('=== TEST 3: Questions count ===');
    const qRes = await apiCall('GET', '/api/questions');
    console.log('Total questions:', qRes.body.length);

    // 4. Check auth/me (no cookie so should be null)
    console.log('=== TEST 4: Auth/me (no cookie) ===');
    await apiCall('GET', '/api/auth/me');

    console.log('=== TEST 5: Admin login and summary ===');
    await apiCall('POST', '/api/auth/login', { username: 'admin', password: 'Admin1234' });
    await apiCall('GET', '/api/admin/summary', null, true);

    console.log('\n✅ All API tests completed!');
}

test().catch(err => console.error('Test error:', err));
