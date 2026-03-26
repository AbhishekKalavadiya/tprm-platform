const axios = require('axios');

async function testLogin() {
    try {
        console.log('Attempting login to http://localhost:5002/api/auth/login');
        const response = await axios.post('http://localhost:5002/api/auth/login', {
            email: 'admin@acme.com',
            password: 'password123'
        });

        console.log('Login successful!');
        console.log('User:', response.data.data.user.email);
        console.log('Role:', response.data.data.user.role);
        console.log('Token received:', !!response.data.data.token);
        process.exit(0);
    } catch (err) {
        if (err.response) {
            console.error('Login failed:', err.response.status, err.response.data.message);
        } else {
            console.error('Network error:', err.message);
        }
        process.exit(1);
    }
}

testLogin();
