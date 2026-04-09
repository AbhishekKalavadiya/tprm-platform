import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import SlaCountdown from './SlaCountdown';
import EvidenceGallery from './EvidenceGallery';
import RemediationPlanModal from './RemediationPlanModal';
import ApprovalModals from './ApprovalModals';
import { useAuth } from '../context/AuthContext';
import { remediationApi } from '../services/remediationApi';

interface RiskLite {
    _id: string;
    currentStatus: string;
    riskLevel?: string;
    riskTypeId?: any;
    riskCategoryId?: any;
    remediationDeadline?: string;
    remediationPlanSteps?: Array<{ stepNumber: number; title: string; description: string }>;
    approvalStages?: any;
    escalationHistory?: any[];
}

interface Props { risk: RiskLite; onRefresh: () => void; }

export default function RiskRemediationTab({ risk, onRefresh }: Props) {
    const { user, hasPermission } = useAuth();
    const [planModal, setPlanModal] = useState(false);
    const [approvalStage, setApprovalStage] = useState<'plan' | 'final' | null>(null);

    const isVendor = user?.role === 'Vendor';
    const canManage = !!hasPermission('risks_manage');
    const canApprove = !!hasPermission('risks_approve');
    const canEscalateManage = !!hasPermission('risks_escalate_manage');

    const status = risk.currentStatus;

    const markReady = async () => {
        await remediationApi.readyForValidation(risk._id);
        onRefresh();
    };
    const validate = async () => {
        const notes = prompt('Validation notes:') || '';
        await remediationApi.validate(risk._id, notes);
        onRefresh();
    };
    const escalationApprove = async () => {
        const extend = parseInt(prompt('Extend deadline by (days), 0 for none:') || '0', 10);
        await remediationApi.escalationApprove(risk._id, extend);
        onRefresh();
    };

    return (
        <div className="space-y-4">
            <Card>
                <CardHeader><CardTitle>Remediation Status: {status}</CardTitle></CardHeader>
                <CardContent>
                    <SlaCountdown deadline={risk.remediationDeadline} />
                </CardContent>
            </Card>

            {status === 'Escalated' && (
                <Card className="border-red-500">
                    <CardHeader><CardTitle className="text-red-600">Escalated — Business Manager intervention required</CardTitle></CardHeader>
                    <CardContent>
                        {canEscalateManage && (
                            <div className="flex gap-2">
                                <Button onClick={escalationApprove}>Approve continuation</Button>
                                <Button variant="destructive" onClick={async () => {
                                    const r = prompt('Rejection reason:');
                                    if (r) { await remediationApi.escalationReject(risk._id, r); onRefresh(); }
                                }}>Reject and reset plan</Button>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader><CardTitle>Remediation Plan</CardTitle></CardHeader>
                <CardContent>
                    {risk.remediationPlanSteps && risk.remediationPlanSteps.length > 0 ? (
                        <ol className="space-y-2">
                            {risk.remediationPlanSteps.map(s => (
                                <li key={s.stepNumber} className="border-l-2 border-primary pl-3">
                                    <p className="font-medium">{s.stepNumber}. {s.title}</p>
                                    <p className="text-sm text-muted-foreground">{s.description}</p>
                                </li>
                            ))}
                        </ol>
                    ) : <p className="text-sm text-muted-foreground">No plan yet.</p>}

                    <div className="flex gap-2 mt-4">
                        {canManage && ['Awaiting Remediation Plan', 'Identified', 'Awaiting Vendor Response'].includes(status) && (
                            <Button onClick={() => setPlanModal(true)}>Create/Submit Plan</Button>
                        )}
                        {canApprove && status === 'Remediation Plan Review' && (
                            <Button onClick={() => setApprovalStage('plan')}>Review Plan</Button>
                        )}
                    </div>
                </CardContent>
            </Card>

            {risk.approvalStages?.remediationPlan && (
                <Card>
                    <CardHeader><CardTitle>Plan Approval</CardTitle></CardHeader>
                    <CardContent>
                        <p>Business Owner: {risk.approvalStages.remediationPlan.businessOwner?.approved ? '✓ Approved' : '⏳ Pending'}</p>
                        <p>Risk Manager: {risk.approvalStages.remediationPlan.riskManager?.approved ? '✓ Approved' : '⏳ Pending'}</p>
                        {risk.approvalStages.remediationPlan.overridden?.reason && (
                            <p className="text-sm text-orange-600">Overridden: {risk.approvalStages.remediationPlan.overridden.reason}</p>
                        )}
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader><CardTitle>Evidence</CardTitle></CardHeader>
                <CardContent>
                    <EvidenceGallery
                        riskId={risk._id}
                        canUpload={isVendor && ['Remediation In Progress', 'Escalated'].includes(status)}
                        canValidate={canManage && ['Awaiting Validation'].includes(status)}
                    />
                    {isVendor && status === 'Remediation In Progress' && (
                        <Button className="mt-3" onClick={markReady}>Mark ready for validation</Button>
                    )}
                    {canManage && status === 'Awaiting Validation' && (
                        <div className="flex gap-2 mt-3">
                            <Button onClick={validate}>Validate evidence</Button>
                            <Button variant="destructive" onClick={async () => {
                                const r = prompt('Reason:'); if (r) { await remediationApi.rejectValidation(risk._id, r); onRefresh(); }
                            }}>Reject evidence</Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            {status === 'Pending Validation' && canApprove && (
                <Card>
                    <CardHeader><CardTitle>Final Approval Required</CardTitle></CardHeader>
                    <CardContent>
                        <Button onClick={() => setApprovalStage('final')}>Review and approve closure</Button>
                    </CardContent>
                </Card>
            )}

            <RemediationPlanModal
                open={planModal}
                onClose={() => setPlanModal(false)}
                riskId={risk._id}
                riskTypeId={risk.riskTypeId?._id || risk.riskTypeId}
                riskCategoryId={risk.riskCategoryId?._id || risk.riskCategoryId}
                riskLevel={risk.riskLevel}
                onSubmitted={onRefresh}
            />
            {approvalStage && (
                <ApprovalModals
                    open={!!approvalStage}
                    onClose={() => setApprovalStage(null)}
                    riskId={risk._id}
                    stage={approvalStage}
                    onDone={onRefresh}
                />
            )}
        </div>
    );
}
