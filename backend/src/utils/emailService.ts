/**
 * =============================================================================
 * Email Service (TypeScript)
 * =============================================================================
 */

export const sendAssessmentAssigned = async (
    email: string,
    name: string,
    assessmentName: string,
    dueDate: Date
): Promise<void> => {
    // TODO: Implement email sending
    console.log(`[Email] Assessment assigned to ${email}: ${assessmentName}`);
};

export const sendAssessmentSubmitted = async (
    email: string,
    vendorName: string,
    assessmentName: string
): Promise<void> => {
    console.log(`[Email] Assessment submitted notification to ${email}`);
};

export const sendAssessmentApproved = async (
    email: string,
    name: string,
    assessmentName: string,
    notes?: string
): Promise<void> => {
    console.log(`[Email] Assessment approved notification to ${email}`);
};

export const sendAssessmentRejected = async (
    email: string,
    name: string,
    assessmentName: string,
    notes?: string
): Promise<void> => {
    console.log(`[Email] Assessment rejected notification to ${email}`);
};
