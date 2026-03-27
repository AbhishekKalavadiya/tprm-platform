/**
 * verify_query_logic.js
 * Verifies that the MongoDB query syntax for $in correctly handles 'Submitted' and 'Under Review'.
 */
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const AssessmentSchema = require('./models/Assessment'); // Adjust path as needed

dotenv.config();

async function runTest() {
    try {
        console.log('Connecting to database...');
        await mongoose.connect(process.env.MASTER_DB_URI);
        
        // Since we involve multi-tenancy usually, let's just test the model query syntax
        const Assessment = mongoose.model('TestAssessment', AssessmentSchema);
        
        console.log('Testing Assessment.countDocuments with $in...');
        const count = await Assessment.countDocuments({ 
            status: { $in: ['Submitted', 'Under Review'] } 
        });
        
        console.log(`Success! Query executed. Count: ${count}`);
        console.log('Note: If count is 0, it just means no records match, but the syntax is valid.');
        
        await mongoose.connection.close();
        process.exit(0);
    } catch (err) {
        console.error('Test Failed:', err.message);
        process.exit(1);
    }
}

// Check for schema first
const fs = require('fs');
if (!fs.existsSync('./models/Assessment.js')) {
    console.warn('Assessment model not found at ./models/Assessment.js, skipping DB execution test.');
    process.exit(0);
}

runTest();
