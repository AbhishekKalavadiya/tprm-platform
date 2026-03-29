const axios = require('axios');

const API_URL = 'http://localhost:5002/api';

async function runTest() {
    let token;
    let tenantId;

    try {
        console.log('0. Checking Server Health...');
        try {
            const health = await axios.get(`${API_URL}/health`);
            console.log('Server is UP:', health.data);
        } catch (e) {
            console.error('Server is DOWN or Unreachable:', e.message);
            return;
        }

        console.log('\n1. Auth Flow...');
        const email = `debug_admin_${Date.now()}@test.com`;
        const password = 'password123';

        // Try default admin first
        try {
            console.log('Attempting login as admin@example.com...');
            const loginRes = await axios.post(`${API_URL}/auth/login`, {
                email: 'admin@example.com',
                password: 'password123'
            });
            token = loginRes.data.data.token;
            tenantId = loginRes.data.data.user.tenantId;
            console.log('Login successful (Default Admin).');
        } catch (e) {
            console.log('Default login failed:', e.response?.data?.message || e.message);
            console.log(`Registering new admin: ${email}...`);
            try {
                const regRes = await axios.post(`${API_URL}/auth/register`, {
                    name: 'Debug Admin',
                    email: email,
                    password: password,
                    companyName: 'Debug Tenant 1774799487118',
                    role: 'Administrator'
                });
                console.log('Registration successful:', regRes.data);

                console.log('Logging in with new admin...');
                const loginRes = await axios.post(`${API_URL}/auth/login`, {
                    email: email,
                    password: password
                });
                token = loginRes.data.data.token;
                tenantId = loginRes.data.data.user.tenantId;
                console.log('Login successful (New Debug Admin).');
            } catch (regError) {
                console.error('Registration/Login Failed Full Error:', regError);
                if (regError.response) {
                    console.error('Response Data:', JSON.stringify(regError.response.data, null, 2));
                    console.error('Response Status:', regError.response.status);
                }
                return;
            }
        }

        const headers = { Authorization: `Bearer ${token}` };
        if (tenantId) headers['x-tenant-id'] = tenantId; // Just in case, though token has it

        console.log('\n2. Testing Attributes Tab (GET /custom-attributes)...');
        try {
            const attrRes = await axios.get(`${API_URL}/custom-attributes`, { headers });
            console.log(`Status: ${attrRes.status}`);
            console.log(`Count: ${attrRes.data.count}`);
            console.log('Data:', JSON.stringify(attrRes.data.data, null, 2).substring(0, 200) + '...');
        } catch (e) {
            console.error('Attributes Error:', JSON.stringify(e.response?.data || e.message, null, 2));
        }

        console.log('\n3. Testing Groups Tab (GET /custom-attributes/groups/list)...');
        try {
            const groupRes = await axios.get(`${API_URL}/custom-attributes/groups/list`, { headers });
            console.log(`Status: ${groupRes.status}`);
            console.log(`Count: ${groupRes.data.count}`);
            console.log('Data:', JSON.stringify(groupRes.data.data, null, 2).substring(0, 200) + '...');
        } catch (e) {
            console.error('Groups Error:', JSON.stringify(e.response?.data || e.message, null, 2));
        }

        console.log('\n4. Testing Data Elements Tab (GET /tenants/settings)...');
        try {
            const settingRes = await axios.get(`${API_URL}/tenants/settings`, { headers });
            console.log(`Status: ${settingRes.status}`);
            console.log('Data:', JSON.stringify(settingRes.data.data, null, 2));
        } catch (e) {
            console.error('Settings Error:', JSON.stringify(e.response?.data || e.message, null, 2));
        }

        console.log('\n5. Testing Risk Formulas Tab (GET /tenant-config)...');
        try {
            const configRes = await axios.get(`${API_URL}/tenant-config`, { headers });
            console.log(`Status: ${configRes.status}`);
            console.log('Data:', JSON.stringify(configRes.data.data, null, 2).substring(0, 200) + '...');
        } catch (e) {
            console.error('Config Error:', JSON.stringify(e.response?.data || e.message, null, 2));
        }

    } catch (error) {
        console.error('Test Script Error:', error.response?.data || error.message);
    }
}

runTest();
