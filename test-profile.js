const http = require('http');

async function testProfile() {
  // First login to get token
  const loginData = JSON.stringify({ phone: '902374422', pass: 'password123' });
  const loginOptions = {
    hostname: 'localhost', port: 3001, path: '/api/v1/auth/login', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': loginData.length }
  };

  const token = await new Promise((resolve) => {
    const req = http.request(loginOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => { resolve(JSON.parse(data).access_token); });
    });
    req.write(loginData);
    req.end();
  });

  console.log('Token received');

  // Now get profile
  const profileOptions = {
    hostname: 'localhost', port: 3001, path: '/api/v1/auth/profile', method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` }
  };

  const req = http.request(profileOptions, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      console.log(`Status: ${res.statusCode}`);
      console.log(`Body: ${data}`);
    });
  });
  req.end();
}

testProfile();
