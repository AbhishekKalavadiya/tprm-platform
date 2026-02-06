// @ts-nocheck

// Mocking DOM dependency for jsPDF
// @ts-ignore
global.window = {
    document: {
        createElement: () => ({}) as any
    }
};
// @ts-ignore
global.navigator = {};

import { generateVendorReport, generateAssessmentReport, generatePortfolioReport } from './pdfGenerator';
import { Vendor, Assessment, Questionnaire } from '../types';
import jsPDF from 'jspdf';

// Mock jsPDF save to prevent error and confirm execution
// @ts-ignore
const originalSave = jsPDF.prototype.save;
// @ts-ignore
jsPDF.prototype.save = function (filename: string) {
    console.log(`[SUCCESS] PDF Generated: ${filename}`);
    return this;
};

// MOCK DATA
const mockVendor: Vendor = {
    _id: 'v1',
    name: 'Test Vendor Inc.',
    status: 'Active',
    riskTier: 'High',
    riskScore: 85,
    industry: 'Technology',
    primaryDomain: 'testvendor.com',
    contactName: 'Test Contact',
    contactEmail: 'test@example.com',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stats: { assetsDiscovered: 12 },
    statusHistory: [
        { status: 'Onboarding', changedAt: new Date().toISOString(), changedBy: 'u1' }
    ]
} as unknown as Vendor;

const mockQuestionnaire: Questionnaire = {
    _id: 'q1',
    title: 'Security Assessment',
    createdBy: 'user1',
    createdAt: new Date().toISOString(),
    questions: [
        { questionId: 'q1', text: 'Do you use 2FA?', type: 'Yes/No' },
        { questionId: 'q2', text: 'List admin users', type: 'Free Text' }
    ]
} as unknown as Questionnaire;

const mockAssessment: Assessment = {
    _id: 'a1',
    name: 'Annual Security Review',
    status: 'Completed',
    vendorId: mockVendor,
    questionnaireId: mockQuestionnaire,
    riskScore: 75,
    riskLevel: 'Medium',
    dueDate: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    initiatedBy: 'user1'
} as unknown as Assessment;

const mockAnswers = {
    'q1': 'Yes',
    'q2': 'Admin1, Admin2'
};

const runTests = () => {
    console.log('--- Starting PDF Generation Tests ---');

    try {
        console.log('Testing Vendor Report...');
        generateVendorReport(mockVendor, [], mockVendor.statusHistory);
    } catch (e) {
        console.error('FAILED Vendor Report:', e);
    }

    try {
        console.log('Testing Assessment Report...');
        generateAssessmentReport(mockAssessment, mockQuestionnaire, mockAnswers);
    } catch (e) {
        console.error('FAILED Assessment Report:', e);
    }

    try {
        console.log('Testing Portfolio Report...');
        generatePortfolioReport([mockVendor, { ...mockVendor, name: 'Vendor 2', riskTier: 'Low' }]);
    } catch (e) {
        console.error('FAILED Portfolio Report:', e);
    }

    console.log('--- Tests Completed ---');
};

runTests();
