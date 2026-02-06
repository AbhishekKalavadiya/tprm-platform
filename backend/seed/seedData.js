/**
 * =============================================================================
 * Seed Data Script - Populate database with dummy data for testing
 * =============================================================================
 * 
 * Run with: npm run seed
 * This creates sample tenants, users, vendors, questionnaires, and assessments
 * =============================================================================
 */

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { Tenant, User, Vendor, Questionnaire, Assessment } = require('../models');

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/tprm_platform';

// Sample data
const seedData = async () => {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB');

        // Clear existing data
        await Promise.all([
            Tenant.deleteMany({}),
            User.deleteMany({}),
            Vendor.deleteMany({}),
            Questionnaire.deleteMany({}),
            Assessment.deleteMany({})
        ]);
        console.log('Cleared existing data');

        // Create Tenant
        const tenant = await Tenant.create({
            name: 'Acme Corporation',
            slug: 'acme-corp',
            industry: 'Technology',
            contactEmail: 'admin@acme.com',
            modules: {
                tprmEnabled: true,
                cmEnabled: true,  // Enable CM for testing
                cmTier: 'growth',
                cmStartDate: new Date()
            }
        });
        console.log('Created tenant:', tenant.name);

        // Create Users (password: password123)
        // Note: We pass plain text password because the User model pre-save hook handles hashing
        // Roles: Administrator, Assessor, Reviewer, Collaborator, Business Owner
        const users = await User.create([
            { tenantId: tenant._id, name: 'Admin User', email: 'admin@acme.com', password: 'password123', role: 'Administrator' },
            { tenantId: tenant._id, name: 'Assessor User', email: 'assessor@acme.com', password: 'password123', role: 'Assessor' },
            { tenantId: tenant._id, name: 'Reviewer User', email: 'reviewer@acme.com', password: 'password123', role: 'Reviewer' },
            { tenantId: tenant._id, name: 'Collaborator User', email: 'collab@acme.com', password: 'password123', role: 'Collaborator' },
            { tenantId: tenant._id, name: 'Business Owner 1', email: 'bizowner@acme.com', password: 'password123', role: 'Business Owner' }
        ]);
        console.log('Created', users.length, 'users');

        // Create Vendors
        const vendors = await Vendor.create([
            {
                tenantId: tenant._id, name: 'CloudTech Solutions', description: 'Cloud infrastructure provider',
                contactName: 'John Cloud', contactEmail: 'john@cloudtech.com', industry: 'Cloud Provider',
                riskTier: 'High', status: 'Active', internalOwner: users[4]._id,
                servicesProvided: ['Cloud Hosting', 'Data Storage', 'CDN']
            },
            {
                tenantId: tenant._id, name: 'SecureData Inc', description: 'Security software vendor',
                contactName: 'Sarah Secure', contactEmail: 'sarah@securedata.com', industry: 'IT Services',
                riskTier: 'Critical', status: 'Under Review', internalOwner: users[4]._id,
                servicesProvided: ['Endpoint Protection', 'SIEM', 'Vulnerability Scanning']
            },
            {
                tenantId: tenant._id, name: 'PayFlow Systems', description: 'Payment processing',
                contactName: 'Mike Pay', contactEmail: 'mike@payflow.com', industry: 'Financial Services',
                riskTier: 'Critical', status: 'Pending Onboarding', internalOwner: users[4]._id
            },
            {
                tenantId: tenant._id, name: 'HR Connect', description: 'HR management platform',
                contactName: 'Lisa HR', contactEmail: 'lisa@hrconnect.com', industry: 'HR Services',
                riskTier: 'Medium', status: 'Active', internalOwner: users[4]._id
            },
            {
                tenantId: tenant._id, name: 'Marketing Pro', description: 'Digital marketing agency',
                contactName: 'Tom Marketing', contactEmail: 'tom@marketingpro.com', industry: 'Marketing',
                riskTier: 'Low', status: 'Active', internalOwner: users[4]._id
            }
        ]);
        console.log('Created', vendors.length, 'vendors');

        // Create Questionnaire
        const questionnaire = await Questionnaire.create({
            tenantId: tenant._id,
            title: 'Security Assessment Questionnaire',
            description: 'Standard security assessment for all vendors',
            type: 'Security Assessment',
            createdBy: users[0]._id,
            categories: [
                { name: 'General', order: 1 },
                { name: 'Data Security', order: 2 },
                { name: 'Access Control', order: 3 }
            ],
            questions: [
                { questionId: 'Q1', text: 'Does your organization have a formal information security policy?', type: 'Yes/No', isRequired: true, category: 'General', weight: 3 },
                { questionId: 'Q2', text: 'Is your security policy reviewed and updated at least annually?', type: 'Yes/No', isRequired: true, category: 'General', weight: 2 },
                {
                    questionId: 'Q3', text: 'What security certifications does your organization hold?', type: 'Multiple-Select', isRequired: true, category: 'General', weight: 3,
                    options: [{ value: 'soc2', label: 'SOC 2' }, { value: 'iso27001', label: 'ISO 27001' }, { value: 'hipaa', label: 'HIPAA' }, { value: 'pci', label: 'PCI DSS' }, { value: 'none', label: 'None' }]
                },
                {
                    questionId: 'Q4', text: 'How is sensitive data encrypted at rest?', type: 'Single-Select', isRequired: true, category: 'Data Security', weight: 4,
                    options: [{ value: 'aes256', label: 'AES-256' }, { value: 'aes128', label: 'AES-128' }, { value: 'other', label: 'Other' }, { value: 'none', label: 'Not encrypted' }]
                },
                {
                    questionId: 'Q5', text: 'How is data encrypted in transit?', type: 'Single-Select', isRequired: true, category: 'Data Security', weight: 4,
                    options: [{ value: 'tls13', label: 'TLS 1.3' }, { value: 'tls12', label: 'TLS 1.2' }, { value: 'other', label: 'Other' }, { value: 'none', label: 'Not encrypted' }]
                },
                { questionId: 'Q6', text: 'Describe your data backup and recovery procedures.', type: 'Free Text', isRequired: true, category: 'Data Security', weight: 3 },
                { questionId: 'Q7', text: 'Is multi-factor authentication (MFA) enabled for all user accounts?', type: 'Yes/No', isRequired: true, category: 'Access Control', weight: 4 },
                {
                    questionId: 'Q8', text: 'How often are access reviews conducted?', type: 'Single-Select', isRequired: true, category: 'Access Control', weight: 2,
                    options: [{ value: 'monthly', label: 'Monthly' }, { value: 'quarterly', label: 'Quarterly' }, { value: 'annually', label: 'Annually' }, { value: 'never', label: 'Never' }]
                },
                { questionId: 'Q9', text: 'Upload your security policy document', type: 'File Upload', isRequired: false, category: 'General', weight: 1 },
                { questionId: 'Q10', text: 'Number of security incidents in the past 12 months', type: 'Numeric', isRequired: true, category: 'General', weight: 3 }
            ],
            estimatedTime: 45
        });
        console.log('Created questionnaire:', questionnaire.title);

        // Create Assessments
        const assessments = await Assessment.create([
            {
                tenantId: tenant._id, vendorId: vendors[0]._id, questionnaireId: questionnaire._id,
                name: 'CloudTech Annual Review 2024', status: 'Approved', dueDate: new Date('2024-06-01'),
                initiatedBy: users[1]._id, assignedTo: users[2]._id, approvedBy: users[2]._id,
                completedDate: new Date('2024-05-15'), decision: 'Approve',
                responses: questionnaire.questions.map(q => ({ questionId: q.questionId, answer: 'Yes', status: 'Accepted' })),
                riskScore: 85, riskLevel: 'Low'
            },
            {
                tenantId: tenant._id, vendorId: vendors[1]._id, questionnaireId: questionnaire._id,
                name: 'SecureData Security Assessment', status: 'Submitted', dueDate: new Date('2024-12-31'),
                initiatedBy: users[1]._id, assignedTo: users[2]._id, submittedDate: new Date(),
                responses: questionnaire.questions.map(q => ({ questionId: q.questionId, answer: 'Pending review', status: 'Answered' })),
                inherentRisk: { tier: 'Critical', justification: 'Handles sensitive security data' }
            },
            {
                tenantId: tenant._id, vendorId: vendors[2]._id, questionnaireId: questionnaire._id,
                name: 'PayFlow Initial Assessment', status: 'Sent', dueDate: new Date('2025-01-31'),
                initiatedBy: users[1]._id, sentDate: new Date(),
                responses: questionnaire.questions.map(q => {
                    if (q.type === 'Yes/No') return { questionId: q.questionId, answer: 'No', status: 'Pending' };
                    if (q.type === 'Multiple-Select') return { questionId: q.questionId, answer: ['none'], status: 'Pending' };
                    if (q.type === 'Single-Select') return { questionId: q.questionId, answer: 'none', status: 'Pending' };
                    if (q.type === 'Numeric') return { questionId: q.questionId, answer: '0', status: 'Pending' };
                    return { questionId: q.questionId, answer: 'N/A', status: 'Pending' };
                }),
                inherentRisk: { tier: 'Critical', justification: 'Payment processing - PCI compliance required' }
            },
            {
                tenantId: tenant._id, vendorId: vendors[3]._id, questionnaireId: questionnaire._id,
                name: 'HR Connect Review', status: 'In Progress', dueDate: new Date('2025-02-15'),
                initiatedBy: users[1]._id, startedDate: new Date(),
                responses: questionnaire.questions.map(q => {
                    // Answer first 5, leave rest blank (but must provide answer field if validation is strict, though schema says required: false for answer usually, let's check validation error)
                    // The error said `answer` is required.
                    return { questionId: q.questionId, answer: 'Pending Answer', status: 'Pending' };
                })
            }
        ]);
        console.log('Created', assessments.length, 'assessments');

        // Link vendor user to vendor
        users[5].vendorId = vendors[0]._id;
        await users[5].save();

        console.log('\n✅ Seed data created successfully!');
        console.log('\n📝 Login credentials:');
        console.log('   Admin: admin@acme.com / password123');
        console.log('   Assessor: assessor@acme.com / password123');
        console.log('   Reviewer: reviewer@acme.com / password123');
        console.log('   Collaborator: collab@acme.com / password123');
        console.log('   Business Owner: bizowner@acme.com / password123');

        process.exit(0);
    } catch (error) {
        console.error('Seed error:', error);
        process.exit(1);
    }
};

seedData();
