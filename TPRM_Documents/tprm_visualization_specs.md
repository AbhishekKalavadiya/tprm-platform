# TPRM Platform Visualization Specifications
## Technical Implementation Guide for AI Code Generators

This document provides detailed specifications for creating visualizations of TPRM platform questionnaire workflows and data flows. All specifications are designed to be implemented programmatically using modern web technologies.

---

## Visualization 1: Questionnaire Workflow - Complete Lifecycle

### Overview
This visualization depicts the complete questionnaire lifecycle across 8 stages, showing the flow from vendor identification through ongoing monitoring. The diagram should be implemented as a horizontal timeline/process flow with clear stage transitions.

### Technical Specifications

#### Layout Structure
- **Type**: Horizontal process flow diagram
- **Dimensions**: 1400px width × 800px height (responsive/scalable)
- **Orientation**: Left-to-right flow
- **Stages**: 8 sequential stages connected by arrows

#### Visual Design Requirements

**Color Palette**:
- Stage containers: `#4472C4` (primary blue)
- Active/current stage highlight: `#ED7D31` (orange)
- Connection arrows: `#70AD47` (green)
- Background: `#F8F9FA` (light gray)
- Text: `#1F1F1F` (dark gray)
- Actor badges: `#5B9BD5` (light blue)

**Typography**:
- What we have current in this project 

#### Stage Data Structure

Each stage should be represented as an object with the following properties:

#### Stage 1: Vendor Identification and Onboarding
```javascript
{
  id: 1,
  title: "Vendor Identification & Onboarding",
  description: "Business teams identify need for third-party services and initiate vendor onboarding request",
  actors: ["Business Owner", "Admin", "Risk Manager"],
  outputs: ["Vendor Profile Created", "Initial Data Collected"],
  automationLevel: "Medium",
  keyActions: [
    "Business owner submits vendor request",
    "Basic vendor information collected",
    "Service description documented",
    "Data sharing scope identified"
  ]
}
```

#### Stage 2: Inherent Risk Assessment
```javascript
{
  id: 2,
  title: "Inherent Risk Assessment & Tiering",
  description: "Internal assessment to determine vendor criticality and required assessment depth",
  actors: ["Business Owner", "Risk Manager"],
  outputs: ["Risk Tier Assigned", "Assessment Scope Defined"],
  automationLevel: "High",
  keyActions: [
    "Actors who create have the option to select the number of days to complete the Inherent assessment Questionnaire in the questionnaire tab",
    "Business owner completes internal questionnaire",
    "Data sensitivity evaluated",
    "Business criticality assessed",
    "System access requirements reviewed",
    "Automated tier assignment based on scoring"
  ]
}
```

#### Stage 3: Questionnaire Distribution
```javascript
{
  id: 3,
  title: "Questionnaire Distribution",
  description: "Automatically appropriate questionnaire packages selected and sent to vendor contacts",
  outputs: ["Questionnaire Sent", "Documentation Requested"],
  automationLevel: "High",
  keyActions: [
    "Template selection based on the answers provided to the Inherent Questionnaire, which is define in Inherent Questionniare trigger field",
    "Questionnaire customization if needed, which should be already done when created the questionnaire in Questionnaire feature",
    "Email invitation sent to vendor contact",
    "Vendor portal access provisioned",
    "Actors who create have the option to select the number of days to complete the Vendor assessment Questionnaire in the questionnaire tab",
    "Automated reminders configured, based on the Numbers of days selected in questionnaire feature. automated reminders should also be selected"
  ]
}
```

#### Stage 4: Vendor Response & Evidence Collection
```javascript
{
  id: 4,
  title: "Vendor Response & Evidence Collection",
  description: "Vendor completes questionnaire and uploads supporting documentation",
  actors: ["Vendor Contact"],
  outputs: ["Completed Questionnaire", "Supporting Documentation"],
  automationLevel: "Medium",
  keyActions: [
    "Vendor accesses secure portal",
    "Questionnaire responses provided",
    "Auto-population from previous assessments",
    "Certifications and reports uploaded, if asked in questions",
    "Progress auto-saved continuously"
  ]
}
```

#### Stage 5: Response Review & Validation
```javascript
{
  id: 5,
  title: "Response Review & Validation",
  description: "Internal team reviews responses and validates against external data sources",
  actors: ["Risk Assessor", "Risk Manager"],
  outputs: ["Validation Report", "Gap Analysis"],
  automationLevel: "Medium",
  keyActions: [
    "Assessor reviews questionnaire responses",
    "Automated validation against security ratings",
    "Documentation verification",
    "Discrepancy identification",
    "Clarification requests sent if needed using inbuild message system, and vendor will get a email notification"
  ]
}
```

#### Stage 6: Risk Scoring & Determination
```javascript
{
  id: 6,
  title: "Risk Scoring & Determination",
  description: "Calculate risk scores and make approval/rejection decisions",
  outputs: ["Risk Score", "Approval Decision"],
  automationLevel: "High",
  keyActions: [
    "Automated risk score calculation",
    "Multi-factor scoring (questionnaire + external data)",
    "Risk manager reviews calculated scores",
    "Approval decision made",
    "Conditional approvals documented"
  ]
}
```

#### Stage 7: Remediation & Treatment
```javascript
{
  id: 7,
  title: "Remediation & Treatment",
  description: "Address identified gaps through vendor remediation or risk acceptance",
  actors: ["Admin", "Risk Assessor", "Risk Owner", "Vendor Contact", "Risk Manager"],
  outputs: ["Remediation Plan", "Control Implementation Evidence"],
  automationLevel: "Low",
  keyActions: [
    "New Risk Register page, should have all the risk details which are identified during the Accessor Review",
    "Remediation tasks created and assigned",
    "Vendor implements required controls",
    "Evidence of remediation collected",
    "Progress tracking and status updates",
    "Reassessment upon completion"
  ]
}
```

#### Stage 8: Ongoing Monitoring & Reassessment
```javascript
{
  id: 8,
  title: "Ongoing Monitoring & Reassessment",
  description: "Continuous monitoring with periodic reassessments based on schedule and triggers",
  outputs: ["Monitoring Alerts", "Periodic Reassessments"],
  automationLevel: "High",
  keyActions: [
    "Continuous security rating monitoring",
    "Automated alerts for rating changes",
    "Scheduled reassessment triggers",
    "Contract renewal assessments",
    "Vendor performance tracking"
  ]
}
```

#### Connection/Arrow Specifications

Each stage should be connected with directional arrows showing the flow:

```javascript
{
  from: stageId,
  to: stageId,
  type: "sequential" | "conditional" | "loop",
  label: string, // Optional label for the transition
  condition: string // Optional condition text
}
```

**Standard Connections**:
- Stage 1 → Stage 2 (sequential, "Submit Request")
- Stage 2 → Stage 3 (sequential, "Tier Assigned")
- Stage 3 → Stage 4 (sequential, "Questionnaire Sent")
- Stage 4 → Stage 5 (sequential, "Submission Complete")
- Stage 5 → Stage 6 (sequential, "Validation Complete")
- Stage 6 → Stage 7 (conditional, "If Gaps Identified")
- Stage 6 → Stage 8 (conditional, "If Approved")
- Stage 7 → Stage 5 (loop, "Reassess After Remediation")
- Stage 8 → Stage 3 (loop, "Periodic Reassessment")

#### Interactive Elements (Optional but Recommended)

1. **Stage Hover**: Display detailed information popup showing all keyActions
2. **Actor Highlighting**: Click on actor to highlight all stages where they participate
3. **Timeline Scrubbing**: Show typical duration for each stage
4. **Automation Indicators**: Visual badges showing automation level
5. **Export**: Ability to export as SVG/PNG


## Visualization 2: Data Flow Architecture

### Overview
This visualization shows how data flows between different user roles and system components throughout the questionnaire lifecycle. The diagram should be implemented as a swim-lane diagram or data flow diagram with clear data movement indicators.

### Technical Specifications

#### Layout Structure
- **Type**: Swim-lane data flow diagram
- **Dimensions**: 1200px width × 1000px height (responsive/scalable)
- **Orientation**: Vertical swim-lanes with horizontal data flow
- **Lanes**: 7 swim-lanes (one per user role + system components)

#### Swim-Lane Structure

Each swim-lane represents a user role or system component:

```javascript
{
  id: string,
  name: string,
  type: "user" | "system",
  color: string,
  icon: string, // Icon identifier or emoji
  description: string
}
```

**Lane Definitions**:

1. **Business Owner Lane**
```javascript
{
  id: "business-owner",
  name: "Business Owner",
  type: "user",
  color: "#8E44AD",
  icon: "👤",
  description: "Internal stakeholder who owns vendor relationship"
}
```

2. **Risk Manager Lane**
```javascript
{
  id: "risk-manager",
  name: "Risk Manager",
  type: "user",
  color: "#2980B9",
  icon: "🎯",
  description: "Manages vendor risk assessment program"
}
```

3. **Risk Assessor Lane**
```javascript
{
  id: "risk-assessor",
  name: "Risk Assessor",
  type: "user",
  color: "#27AE60",
  icon: "🔍",
  description: "Evaluates vendor security posture"
}
```

4. **TPRM Platform Lane**
```javascript
{
  id: "tprm-platform",
  name: "TPRM Platform",
  type: "system",
  color: "#34495E",
  icon: "⚙️",
  description: "Core platform processing and automation"
}
```

5. **Vendor Contact Lane**
```javascript
{
  id: "vendor-contact",
  name: "Vendor Contact",
  type: "user",
  color: "#E67E22",
  icon: "🏢",
  description: "External vendor representative"
}
```

6. **External Data Sources Lane**
```javascript
{
  id: "external-data",
  name: "External Data Sources",
  type: "system",
  color: "#95A5A6",
  icon: "🌐",
  description: "Security ratings, threat intel, certifications"
}
```

7. **Document Repository Lane**
```javascript
{
  id: "document-repo",
  name: "Document Repository",
  type: "system",
  color: "#16A085",
  icon: "📁",
  description: "Centralized evidence and documentation storage"
}
```

#### Data Flow Objects

Each data flow should be represented as an object:

```javascript
{
  id: string,
  fromLane: string,
  toLane: string,
  dataType: string,
  description: string,
  trigger: string,
  frequency: "one-time" | "periodic" | "continuous" | "event-driven",
  volume: "low" | "medium" | "high",
  arrowStyle: "solid" | "dashed" | "dotted"
}
```

#### Key Data Flows to Visualize

**Flow 1: Vendor Intake Request**
```javascript
{
  id: "flow-1",
  fromLane: "business-owner",
  toLane: "tprm-platform",
  dataType: "Vendor Intake Request",
  description: "Business owner submits new vendor request with basic information",
  trigger: "Business need identified",
  frequency: "event-driven",
  volume: "low",
  arrowStyle: "solid",
  dataFields: [
    "Vendor Name",
    "Service Description",
    "Data Access Requirements",
    "Business Criticality",
    "Expected Contract Value"
  ]
}
```

**Flow 2: Inherent Risk Questionnaire**
```javascript
{
  id: "flow-2",
  fromLane: "tprm-platform",
  toLane: "business-owner",
  dataType: "Inherent Risk Questionnaire",
  description: "Platform sends internal questionnaire to business owner",
  trigger: "Vendor intake approved",
  frequency: "one-time",
  volume: "low",
  arrowStyle: "solid",
  dataFields: [
    "Data Sensitivity Questions",
    "System Access Questions",
    "Business Impact Questions",
    "Regulatory Requirements"
  ]
}
```

**Flow 3: Risk Assessment Responses**
```javascript
{
  id: "flow-3",
  fromLane: "business-owner",
  toLane: "tprm-platform",
  dataType: "Risk Assessment Responses",
  description: "Completed inherent risk questionnaire",
  trigger: "Business owner completes questionnaire",
  frequency: "one-time",
  volume: "low",
  arrowStyle: "solid",
  dataFields: [
    "Risk Scores",
    "Data Classification",
    "Criticality Rating",
    "Compliance Requirements"
  ]
}
```

**Flow 4: Automated Tier Assignment**
```javascript
{
  id: "flow-4",
  fromLane: "tprm-platform",
  toLane: "tprm-platform",
  dataType: "Tier Calculation",
  description: "Platform calculates vendor tier based on risk scoring",
  trigger: "Risk assessment completion",
  frequency: "one-time",
  volume: "low",
  arrowStyle: "dashed",
  dataFields: [
    "Calculated Risk Score",
    "Tier Assignment (High/Medium/Low)",
    "Assessment Package Selection"
  ]
}
```

**Flow 5: Questionnaire Distribution**
```javascript
{
  id: "flow-5",
  fromLane: "tprm-platform",
  toLane: "vendor-contact",
  dataType: "Security Questionnaire",
  description: "Platform sends questionnaire package to vendor",
  trigger: "Risk manager approves distribution",
  frequency: "periodic",
  volume: "medium",
  arrowStyle: "solid",
  dataFields: [
    "Questionnaire Template",
    "Document Request List",
    "Portal Access Credentials",
    "Submission Deadline"
  ]
}
```

**Flow 6: Vendor Response Submission**
```javascript
{
  id: "flow-6",
  fromLane: "vendor-contact",
  toLane: "tprm-platform",
  dataType: "Questionnaire Responses",
  description: "Vendor submits completed questionnaire",
  trigger: "Vendor completes assessment",
  frequency: "one-time",
  volume: "medium",
  arrowStyle: "solid",
  dataFields: [
    "Question Responses",
    "Control Implementation Details",
    "Policy Acknowledgements",
    "Attestations"
  ]
}
```

**Flow 7: Evidence Upload**
```javascript
{
  id: "flow-7",
  fromLane: "vendor-contact",
  toLane: "document-repo",
  dataType: "Supporting Documentation",
  description: "Vendor uploads certifications and evidence",
  trigger: "Document request received",
  frequency: "periodic",
  volume: "high",
  arrowStyle: "solid",
  dataFields: [
    "SOC 2 Reports",
    "ISO Certifications",
    "Penetration Test Results",
    "Insurance Certificates",
    "BCPs and DRPs"
  ]
}
```

**Flow 8: External Security Data Retrieval**
```javascript
{
  id: "flow-8",
  fromLane: "external-data",
  toLane: "tprm-platform",
  dataType: "Security Ratings & Intelligence",
  description: "Platform retrieves external security data for validation",
  trigger: "Questionnaire received",
  frequency: "continuous",
  volume: "high",
  arrowStyle: "dashed",
  dataFields: [
    "Security Ratings",
    "Breach History",
    "Vulnerability Data",
    "Certificate Verification",
    "Domain Risk Scores"
  ]
}
```

**Flow 9: Assessment Assignment**
```javascript
{
  id: "flow-9",
  fromLane: "risk-manager",
  toLane: "risk-assessor",
  dataType: "Assessment Task",
  description: "Risk manager assigns vendor assessment to assessor",
  trigger: "Vendor response received",
  frequency: "event-driven",
  volume: "medium",
  arrowStyle: "solid",
  dataFields: [
    "Vendor Profile",
    "Questionnaire Responses",
    "Review Deadline",
    "Priority Level"
  ]
}
```

**Flow 10: Document Access**
```javascript
{
  id: "flow-10",
  fromLane: "document-repo",
  toLane: "risk-assessor",
  dataType: "Supporting Evidence",
  description: "Assessor accesses vendor documentation for review",
  trigger: "Assessment initiated",
  frequency: "event-driven",
  volume: "high",
  arrowStyle: "dotted",
  dataFields: [
    "Certificates",
    "Audit Reports",
    "Test Results",
    "Policies and Procedures"
  ]
}
```

**Flow 11: Validation Report**
```javascript
{
  id: "flow-11",
  fromLane: "risk-assessor",
  toLane: "tprm-platform",
  dataType: "Validation Findings",
  description: "Assessor documents findings and recommendations",
  trigger: "Assessment completion",
  frequency: "one-time",
  volume: "medium",
  arrowStyle: "solid",
  dataFields: [
    "Validation Results",
    "Gap Analysis",
    "Risk Flags",
    "Recommendations",
    "Proposed Risk Rating"
  ]
}
```

**Flow 12: Automated Risk Scoring**
```javascript
{
  id: "flow-12",
  fromLane: "tprm-platform",
  toLane: "tprm-platform",
  dataType: "Risk Score Calculation",
  description: "Platform calculates final risk score",
  trigger: "Validation complete",
  frequency: "one-time",
  volume: "low",
  arrowStyle: "dashed",
  dataFields: [
    "Questionnaire Score",
    "External Rating Weight",
    "Assessor Input",
    "Inherent Risk Factor",
    "Final Risk Score"
  ]
}
```

**Flow 13: Approval Request**
```javascript
{
  id: "flow-13",
  fromLane: "tprm-platform",
  toLane: "risk-manager, Admin",
  dataType: "Approval Request",
  description: "Platform routes assessment for approval decision",
  trigger: "Risk scoring complete",
  frequency: "event-driven",
  volume: "medium",
  arrowStyle: "solid",
  dataFields: [
    "Complete Assessment Package",
    "Risk Score",
    "Assessor Recommendations",
    "Automated Flags",
    "Vendor History"
  ]
}
```

**Flow 14: Remediation Tasks**
```javascript
{
  id: "flow-14",
  fromLane: "risk-manager",
  toLane: "vendor-contact",
  dataType: "Remediation Requirements",
  description: "Risk manager sends remediation tasks to vendor",
  trigger: "Gaps identified",
  frequency: "event-driven",
  volume: "medium",
  arrowStyle: "solid",
  dataFields: [
    "Gap Descriptions",
    "Required Controls",
    "Remediation Deadlines",
    "Evidence Requirements",
    "Priority Levels"
  ]
}
```

**Flow 15: Remediation Updates**
```javascript
{
  id: "flow-15",
  fromLane: "vendor-contact",
  toLane: "tprm-platform",
  dataType: "Remediation Progress",
  description: "Vendor provides updates on remediation activities",
  trigger: "Progress made",
  frequency: "periodic",
  volume: "medium",
  arrowStyle: "solid",
  dataFields: [
    "Status Updates",
    "Completed Actions",
    "New Evidence",
    "Revised Timelines",
    "Blocker Notifications"
  ]
}
```

**Flow 16: Continuous Monitoring Data**
```javascript
{
  id: "flow-16",
  fromLane: "external-data",
  toLane: "tprm-platform",
  dataType: "Ongoing Security Monitoring",
  description: "Continuous feed of vendor security data",
  trigger: "Vendor approved",
  frequency: "continuous",
  volume: "high",
  arrowStyle: "dashed",
  dataFields: [
    "Real-time Rating Updates",
    "Breach Notifications",
    "Certificate Expiration Alerts",
    "Vulnerability Discoveries",
    "Industry Threat Intelligence"
  ]
}
```

**Flow 17: Risk Alerts**
```javascript
{
  id: "flow-17",
  fromLane: "tprm-platform",
  toLane: "risk-manager",
  dataType: "Risk Alerts",
  description: "Automated notifications of significant risk changes",
  trigger: "Risk threshold exceeded",
  frequency: "event-driven",
  volume: "low",
  arrowStyle: "solid",
  dataFields: [
    "Alert Type",
    "Risk Change Description",
    "Current vs Previous Rating",
    "Recommended Actions",
    "Affected Vendors"
  ]
}
```

**Flow 18: Reporting Data**
```javascript
{
  id: "flow-18",
  fromLane: "tprm-platform",
  toLane: "business-owner",
  dataType: "Vendor Risk Reports",
  description: "Periodic reports on vendor portfolio risk",
  trigger: "Scheduled reporting",
  frequency: "periodic",
  volume: "medium",
  arrowStyle: "dotted",
  dataFields: [
    "Vendor Status Summary",
    "Risk Scores",
    "Compliance Status",
    "Assessment Progress",
    "Action Items"
  ]
}
```

#### Visual Styling for Data Flows

**Arrow Styles by Data Type**:
- Solid arrows: Direct user-initiated data transfer
- Dashed arrows: System-automated processes
- Dotted arrows: Read-access or reference data

**Color Coding by Data Sensitivity**:
- Red (#E74C3C): High-sensitivity data flows
- Yellow (#F39C12): Medium-sensitivity data flows
- Green (#27AE60): Low-sensitivity data flows
- Gray (#95A5A6): System/metadata flows

**Arrow Thickness by Volume**:
- Thin (1px): Low volume
- Medium (2px): Medium volume
- Thick (3px): High volume

#### Data Flow Grouping

Group related flows into logical clusters:

1. **Vendor Onboarding Cluster** (Flows 1-4)
2. **Questionnaire Distribution Cluster** (Flows 5-6)
3. **Evidence Collection Cluster** (Flows 7-8)
4. **Assessment & Validation Cluster** (Flows 9-12)
5. **Decision & Remediation Cluster** (Flows 13-15)
6. **Ongoing Monitoring Cluster** (Flows 16-18)

#### Interactive Elements

1. **Flow Highlighting**: Click on a data flow to see detailed data fields
2. **Lane Filtering**: Click on a lane to highlight only flows involving that actor
3. **Cluster Toggle**: Show/hide specific workflow clusters
4. **Data Volume Animation**: Animate arrow thickness based on volume
5. **Timing Indicators**: Show typical duration for each data flow

---

## Visualization 3: User Role Access Matrix (Interactive Heatmap)

### Overview
An interactive heatmap showing which user roles can access specific platform features and data types. This provides a clear visual representation of access controls.

### Technical Specifications

#### Layout Structure
- **Type**: Interactive heatmap matrix
- **Dimensions**: 1000px width × 700px height (responsive/scalable)
- **Orientation**: Rows = Features/Functions, Columns = User Roles

#### Matrix Data Structure

```javascript
{
  roles: [
    { id: "admin", name: "Administrator", color: "#8B0000" },
    { id: "risk-mgr", name: "Risk Manager", color: "#2E5C8A" },
    { id: "assessor", name: "Risk Assessor", color: "#2D7F4F" },
    { id: "biz-owner", name: "Business Owner", color: "#7D4E8D" },
    { id: "vendor", name: "Vendor Contact", color: "#C87137" },
    { id: "read-only", name: "View Only", color: "#696969" }
  ],
  features: [
    { 
      category: "Configuration",
      items: [
        "Create Questionnaire Templates",
        "Configure Risk Scoring",
        "Manage User Accounts",
        "Set Up Workflows",
        "Configure Integrations"
      ]
    },
    {
      category: "Vendor Management",
      items: [
        "Create Vendor Profiles",
        "Edit Vendor Information",
        "Delete Vendors",
        "Assign Vendor Tiers",
        "Manage Vendor Contacts"
      ]
    },
    {
      category: "Assessments",
      items: [
        "Send Questionnaires",
        "Complete Questionnaires (External)",
        "Complete Internal Questionnaires",
        "Review Responses",
        "Validate Vendor Claims",
        "Calculate Risk Scores"
      ]
    },
    {
      category: "Documentation",
      items: [
        "Upload Documents",
        "Access Vendor Documents",
        "Download Evidence",
        "Manage Document Expiration",
        "Verify Certifications"
      ]
    },
    {
      category: "Risk Management",
      items: [
        "Create Remediation Tasks",
        "Assign Risk Owners",
        "Update Task Status",
        "Approve/Reject Vendors",
        "Request Risk Exceptions",
        "Accept Residual Risk"
      ]
    },
    {
      category: "Monitoring & Reporting",
      items: [
        "View Security Ratings",
        "Access Monitoring Alerts",
        "Generate Reports",
        "Export Data",
        "Configure Dashboards",
        "Schedule Reports"
      ]
    }
  ],
  accessLevels: {
    "full": { label: "Full Access", color: "#27AE60", value: 3 },
    "limited": { label: "Limited Access", color: "#F39C12", value: 2 },
    "view": { label: "View Only", color: "#3498DB", value: 1 },
    "no": { label: "No Access", color: "#E8E8E8", value: 0 }
  }
}
```

#### Access Matrix Data

Each cell in the matrix should contain access level:

```javascript
// Example access map for "Create Questionnaire Templates"
{
  feature: "Create Questionnaire Templates",
  access: {
    "admin": "full",
    "risk-mgr": "full",
    "assessor": "no",
    "biz-owner": "no",
    "vendor": "no",
    "read-only": "view"
  },
  tooltip: {
    "admin": "Can create, edit, and delete all templates",
    "risk-mgr": "Can create, edit, and delete all templates",
    "read-only": "Can view template library"
  }
}
```

**Complete Access Matrix** (implement this data structure):

```javascript
const accessMatrix = {
  "Create Questionnaire Templates": {
    admin: "full", riskMgr: "full", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "view"
  },
  "Configure Risk Scoring": {
    admin: "full", riskMgr: "full", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "view"
  },
  "Manage User Accounts": {
    admin: "full", riskMgr: "no", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Set Up Workflows": {
    admin: "full", riskMgr: "Full", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Configure Integrations": {
    admin: "full", riskMgr: "Full", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Create Vendor Profiles": {
    admin: "full", riskMgr: "full", assessor: "limited", bizOwner: "limited", vendor: "no", readOnly: "no"
  },
  "Edit Vendor Information": {
    admin: "full", riskMgr: "full", assessor: "limited", bizOwner: "limited", vendor: "limited", readOnly: "no"
  },
  "Delete Vendors": {
    admin: "full", riskMgr: "limited", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Assign Vendor Tiers": {
    admin: "full", riskMgr: "full", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Manage Vendor Contacts": {
    admin: "full", riskMgr: "full", assessor: "limited", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Send Questionnaires": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Complete Questionnaires (External)": {
    admin: "no", riskMgr: "no", assessor: "no", bizOwner: "no", vendor: "full", readOnly: "no"
  },
  "Complete Internal Questionnaires": {
    admin: "full", riskMgr: "full", assessor: "no", bizOwner: "full", vendor: "no", readOnly: "no"
  },
  "Review Responses": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Validate Vendor Claims": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Calculate Risk Scores": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "no", vendor: "no", readOnly: "view"
  },
  "Upload Documents": {
    admin: "full", riskMgr: "full", assessor: "limited", bizOwner: "limited", vendor: "full", readOnly: "no"
  },
  "Access Vendor Documents": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "limited", vendor: "limited", readOnly: "view"
  },
  "Download Evidence": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "limited", vendor: "no", readOnly: "no"
  },
  "Manage Document Expiration": {
    admin: "full", riskMgr: "full", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Verify Certifications": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Create Remediation Tasks": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Assign Risk Owners": {
    admin: "full", riskMgr: "full", assessor: "limited", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Update Task Status": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "limited", vendor: "limited", readOnly: "no"
  },
  "Approve/Reject Vendors": {
    admin: "full", riskMgr: "full", assessor: "limited", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Request Risk Exceptions": {
    admin: "full", riskMgr: "full", assessor: "limited", bizOwner: "limited", vendor: "no", readOnly: "no"
  },
  "Accept Residual Risk": {
    admin: "full", riskMgr: "full", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "View Security Ratings": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "limited", vendor: "limited", readOnly: "view"
  },
  "Access Monitoring Alerts": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "no", vendor: "no", readOnly: "view"
  },
  "Generate Reports": {
    admin: "full", riskMgr: "full", assessor: "limited", bizOwner: "no", vendor: "no", readOnly: "view"
  },
  "Export Data": {
    admin: "full", riskMgr: "full", assessor: "full", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Configure Dashboards": {
    admin: "full", riskMgr: "full", assessor: "limited", bizOwner: "no", vendor: "no", readOnly: "no"
  },
  "Schedule Reports": {
    admin: "full", riskMgr: "full", assessor: "no", bizOwner: "no", vendor: "no", readOnly: "no"
  }
};
```

#### Interactive Features

1. **Cell Hover**: Display detailed tooltip explaining the access level
2. **Row Highlighting**: Hover over feature to highlight that row
3. **Column Highlighting**: Hover over role to highlight that column
4. **Filtering**: Filter by category or access level
5. **Legend**: Color-coded legend for access levels
6. **Export**: Export as CSV or image

---

## Conclusion

These specifications provide complete technical details for implementing professional TPRM workflow and data flow visualizations. Any AI code generator should be able to implement these diagrams using the provided data structures, styling guidelines, and code examples.

Key points for implementation:
1. Follow the exact data structures provided
2. Use the specified color palettes for consistency
3. Implement all interactive features for better user experience
4. Ensure responsive design for different screen sizes
5. Add accessibility features (ARIA labels, keyboard navigation)
6. Provide export functionality for sharing visualizations

The visualizations should help stakeholders understand complex TPRM workflows at a glance while providing detailed information on demand through interactive elements.
