# TPRM Workflow Visualizations - Mermaid Diagrams

This document contains ready-to-render Mermaid diagram code for TPRM questionnaire workflows and data flows.

---

## Diagram 1: Complete Questionnaire Workflow Lifecycle

```mermaid
graph LR
    subgraph Stage1["Stage 1: Vendor Identification"]
        A[Business Need Identified]
        B[Vendor Request Submitted]
        C[Basic Info Collected]
    end
    
    subgraph Stage2["Stage 2: Inherent Risk Assessment"]
        D[Internal Questionnaire]
        E[Risk Scoring]
        F[Tier Assignment]
    end
    
    subgraph Stage3["Stage 3: Questionnaire Distribution"]
        G[Template Selection]
        H[Customization]
        I[Send to Vendor]
    end
    
    subgraph Stage4["Stage 4: Vendor Response"]
        J[Questionnaire Access]
        K[Response Completion]
        L[Evidence Upload]
    end
    
    subgraph Stage5["Stage 5: Review & Validation"]
        M[Response Review]
        N[External Validation]
        O[Gap Identification]
    end
    
    subgraph Stage6["Stage 6: Risk Scoring"]
        P[Calculate Score]
        Q[Risk Determination]
        R[Approval Decision]
    end
    
    subgraph Stage7["Stage 7: Remediation"]
        S[Create Tasks]
        T[Vendor Remediation]
        U[Evidence Collection]
    end
    
    subgraph Stage8["Stage 8: Ongoing Monitoring"]
        V[Continuous Monitoring]
        W[Periodic Reassessment]
        X[Performance Tracking]
    end
    
    A --> B --> C --> D
    D --> E --> F --> G
    G --> H --> I --> J
    J --> K --> L --> M
    M --> N --> O --> P
    P --> Q --> R
    R -->|Gaps Found| S
    R -->|Approved| V
    S --> T --> U --> M
    V --> W --> X --> G
    
    style Stage1 fill:#4472C4,stroke:#2E5C8A,color:#FFF
    style Stage2 fill:#4472C4,stroke:#2E5C8A,color:#FFF
    style Stage3 fill:#4472C4,stroke:#2E5C8A,color:#FFF
    style Stage4 fill:#ED7D31,stroke:#C65911,color:#FFF
    style Stage5 fill:#4472C4,stroke:#2E5C8A,color:#FFF
    style Stage6 fill:#4472C4,stroke:#2E5C8A,color:#FFF
    style Stage7 fill:#E74C3C,stroke:#C0392B,color:#FFF
    style Stage8 fill:#27AE60,stroke:#1E8449,color:#FFF
```

---

## Diagram 2: Simplified Linear Workflow

```mermaid
flowchart LR
    Start([Vendor Identified]) --> IRQ[Inherent Risk<br/>Questionnaire]
    IRQ --> Tier{Tier<br/>Assignment}
    Tier -->|High Risk| DetailedQ[Detailed Security<br/>Assessment]
    Tier -->|Medium Risk| StandardQ[Standard<br/>Questionnaire]
    Tier -->|Low Risk| BasicQ[Basic Due<br/>Diligence]
    
    DetailedQ --> VendorResp[Vendor<br/>Response]
    StandardQ --> VendorResp
    BasicQ --> VendorResp
    
    VendorResp --> Review[Review &<br/>Validation]
    Review --> Score[Risk<br/>Scoring]
    Score --> Decision{Approval<br/>Decision}
    
    Decision -->|Gaps| Remediate[Remediation<br/>Required]
    Decision -->|Accept| Monitor[Ongoing<br/>Monitoring]
    
    Remediate --> Review
    Monitor --> Reassess[Periodic<br/>Reassessment]
    Reassess --> DetailedQ
    
    style Start fill:#70AD47,stroke:#4E7A2F,color:#FFF
    style Tier fill:#F39C12,stroke:#D68910,color:#FFF
    style Decision fill:#F39C12,stroke:#D68910,color:#FFF
    style VendorResp fill:#ED7D31,stroke:#C65911,color:#FFF
    style Monitor fill:#27AE60,stroke:#1E8449,color:#FFF
    style Remediate fill:#E74C3C,stroke:#C0392B,color:#FFF
```

---

## Diagram 3: Data Flow Between User Roles (Swim Lane)

```mermaid
sequenceDiagram
    participant BO as Business Owner
    participant RM as Risk Manager
    participant TPRM as TPRM Platform
    participant RA as Risk Assessor
    participant VC as Vendor Contact
    participant ED as External Data

    BO->>TPRM: Submit Vendor Request
    TPRM->>BO: Send Internal Questionnaire
    BO->>TPRM: Complete Risk Assessment
    
    TPRM->>TPRM: Calculate Tier & Score
    TPRM->>RM: Route for Approval
    RM->>TPRM: Approve Assessment
    
    TPRM->>VC: Send Security Questionnaire
    VC->>TPRM: Submit Responses
    VC->>TPRM: Upload Certifications
    
    TPRM->>ED: Request Security Rating
    ED->>TPRM: Return Security Data
    
    TPRM->>RA: Assign Assessment Task
    RA->>TPRM: Access Vendor Documents
    RA->>TPRM: Validate Responses
    RA->>TPRM: Submit Findings
    
    TPRM->>TPRM: Calculate Final Score
    TPRM->>RM: Route for Decision
    
    alt Gaps Identified
        RM->>VC: Send Remediation Tasks
        VC->>TPRM: Update Progress
        VC->>TPRM: Submit Evidence
        TPRM->>RA: Reassess
    else Approved
        RM->>TPRM: Approve Vendor
        TPRM->>ED: Enable Continuous Monitoring
        ED->>TPRM: Ongoing Updates
    end
    
    TPRM->>BO: Send Risk Report
```

---

## Diagram 4: Detailed Data Flow Architecture

```mermaid
graph TB
    subgraph External["External Users"]
        BO[Business Owner]
        VC[Vendor Contact]
    end
    
    subgraph Internal["Internal Users"]
        RM[Risk Manager]
        RA[Risk Assessor]
        RO[Risk Owner]
        AP[Risk Approver]
    end
    
    subgraph Platform["TPRM Platform Core"]
        WF[Workflow Engine]
        RS[Risk Scoring Engine]
        NE[Notification Engine]
        RE[Reporting Engine]
    end
    
    subgraph Data["Data Layer"]
        VP[Vendor Profiles]
        QR[Questionnaire Responses]
        DR[Document Repository]
        AT[Assessment Tasks]
    end
    
    subgraph Integration["External Systems"]
        EXT[Security Rating APIs]
        CDB[Certification Databases]
        TI[Threat Intelligence]
        ERP[ERP/Procurement]
    end
    
    BO -->|Vendor Request| WF
    WF -->|Internal Questionnaire| BO
    BO -->|Risk Assessment| VP
    
    WF -->|Questionnaire| VC
    VC -->|Responses| QR
    VC -->|Documents| DR
    
    WF -->|Assessment Task| RA
    RA -->|Access| QR
    RA -->|Access| DR
    RA -->|Validation| RS
    
    RS -->|Request Data| EXT
    EXT -->|Security Ratings| RS
    RS -->|Verify| CDB
    CDB -->|Certification Status| RS
    
    RS -->|Risk Score| WF
    WF -->|Approval Request| RM
    RM -->|Decision| WF
    
    WF -->|Remediation| AT
    AT -->|Assigned to| RO
    RO -->|Updates| AT
    
    WF -->|Final Approval| AP
    AP -->|Accept/Reject| VP
    
    EXT -->|Continuous Feed| TI
    TI -->|Alerts| NE
    NE -->|Notify| RM
    
    VP --> RE
    QR --> RE
    AT --> RE
    RE -->|Reports| RM
    RE -->|Dashboards| BO
    
    ERP -->|Vendor Master Data| VP
    VP -->|Risk Status| ERP
    
    style External fill:#E8F4F8,stroke:#3498DB
    style Internal fill:#E8F8F0,stroke:#27AE60
    style Platform fill:#FEF5E7,stroke:#F39C12
    style Data fill:#F4ECF7,stroke:#8E44AD
    style Integration fill:#FADBD8,stroke:#E74C3C
```

---

## Diagram 5: User Role Access Matrix (Simplified)

```mermaid
graph TD
    subgraph Admin["Administrator"]
        A1[Full System Access]
        A2[User Management]
        A3[Configuration]
        A4[All Data Access]
    end
    
    subgraph RiskMgr["Risk Manager"]
        R1[Vendor Management]
        R2[Assessment Control]
        R3[Approval Authority]
        R4[Portfolio Access]
    end
    
    subgraph Assessor["Risk Assessor"]
        AS1[Review Responses]
        AS2[Validate Claims]
        AS3[Document Access]
        AS4[Risk Analysis]
    end
    
    subgraph BizOwn["Business Owner"]
        B1[Vendor Request]
        B2[Internal Questionnaire]
        B3[Risk Context]
        B4[Limited Visibility]
    end
    
    subgraph Vendor["Vendor Contact"]
        V1[Questionnaire Response]
        V2[Document Upload]
        V3[Task Updates]
        V4[Own Data Only]
    end
    
    subgraph ReadOnly["View Only"]
        RD1[Report Access]
        RD2[Dashboard View]
        RD3[No Modifications]
        RD4[Audit Trail]
    end
    
    A1 -.->|Manages| R1
    A1 -.->|Manages| AS1
    A1 -.->|Manages| B1
    A1 -.->|Manages| V1
    
    R1 -->|Assigns| AS1
    R3 -->|Reviews| AS4
    
    B2 -->|Feeds| R1
    V1 -->|Provides| AS1
    
    style Admin fill:#8B0000,color:#FFF
    style RiskMgr fill:#2E5C8A,color:#FFF
    style Assessor fill:#2D7F4F,color:#FFF
    style BizOwn fill:#7D4E8D,color:#FFF
    style Vendor fill:#C87137,color:#FFF
    style ReadOnly fill:#696969,color:#FFF
```

---

## Diagram 6: Remediation Workflow Detail

```mermaid
stateDiagram-v2
    [*] --> GapIdentified: Assessment Complete
    
    GapIdentified --> TaskCreated: Risk Manager Creates Tasks
    TaskCreated --> Assigned: Assign to Vendor/Internal Owner
    
    Assigned --> InProgress: Owner Accepts Task
    InProgress --> AwaitingEvidence: Control Implemented
    AwaitingEvidence --> UnderReview: Evidence Submitted
    
    UnderReview --> Approved: Assessor Validates
    UnderReview --> Rejected: Insufficient Evidence
    
    Rejected --> InProgress: Require More Work
    
    Approved --> Closed: Risk Mitigated
    Closed --> [*]
    
    InProgress --> Escalated: Deadline Exceeded
    Escalated --> InProgress: Resources Added
    Escalated --> RiskAccepted: Exception Granted
    RiskAccepted --> [*]
    
    note right of GapIdentified
        Triggered when assessment
        identifies control gaps
    end note
    
    note right of UnderReview
        Risk Assessor validates
        implementation and evidence
    end note
```

---

## Diagram 7: Questionnaire Response Flow with Automation

```mermaid
flowchart TD
    Start([Questionnaire Sent]) --> VendorAccess[Vendor Accesses Portal]
    
    VendorAccess --> AutoPop{Auto-population<br/>Available?}
    AutoPop -->|Yes| PreFill[Pre-fill from Previous<br/>Assessments & Docs]
    AutoPop -->|No| Manual[Manual Entry Required]
    
    PreFill --> VendorReview[Vendor Reviews<br/>Pre-filled Answers]
    Manual --> VendorInput[Vendor Completes<br/>Questions]
    
    VendorReview --> Modify{Needs<br/>Update?}
    Modify -->|Yes| VendorInput
    Modify -->|No| SaveProgress
    
    VendorInput --> SaveProgress[Auto-save Progress]
    SaveProgress --> AllComplete{All Questions<br/>Answered?}
    
    AllComplete -->|No| Continue[Continue Later]
    AllComplete -->|Yes| DocCheck{Documents<br/>Required?}
    
    DocCheck -->|Yes| UploadDocs[Upload Supporting<br/>Documents]
    DocCheck -->|No| AutoSubmit
    
    UploadDocs --> AutoSubmit[Auto-submit When<br/>Complete]
    
    AutoSubmit --> PlatformValidate[Platform Validates<br/>Completeness]
    
    PlatformValidate --> ExtValidate[Compare Against<br/>External Security Data]
    
    ExtValidate --> Discrepancy{Discrepancies<br/>Found?}
    Discrepancy -->|Yes| FlagReview[Flag for Detailed<br/>Review]
    Discrepancy -->|No| StandardReview[Route to Standard<br/>Review Queue]
    
    FlagReview --> AssessorReview[Risk Assessor<br/>Deep Dive]
    StandardReview --> AssessorReview
    
    AssessorReview --> Complete([Assessment Complete])
    
    Continue -.->|Reminder Sent| VendorAccess
    
    style Start fill:#70AD47,stroke:#4E7A2F,color:#FFF
    style AutoPop fill:#F39C12,stroke:#D68910,color:#FFF
    style Discrepancy fill:#F39C12,stroke:#D68910,color:#FFF
    style DocCheck fill:#F39C12,stroke:#D68910,color:#FFF
    style AllComplete fill:#F39C12,stroke:#D68910,color:#FFF
    style Modify fill:#F39C12,stroke:#D68910,color:#FFF
    style PreFill fill:#3498DB,stroke:#2980B9,color:#FFF
    style ExtValidate fill:#3498DB,stroke:#2980B9,color:#FFF
    style FlagReview fill:#E74C3C,stroke:#C0392B,color:#FFF
    style Complete fill:#27AE60,stroke:#1E8449,color:#FFF
```

---

## Diagram 8: Continuous Monitoring & Alert Flow

```mermaid
flowchart LR
    subgraph Sources["External Data Sources"]
        SR[Security Rating<br/>Services]
        TI[Threat Intelligence<br/>Feeds]
        BR[Breach<br/>Databases]
        CT[Certificate<br/>Authorities]
    end
    
    subgraph Platform["TPRM Platform"]
        CM[Continuous<br/>Monitoring Engine]
        RE[Rules Engine]
        AS[Alert System]
    end
    
    subgraph Actions["Response Actions"]
        NT[Notify Risk<br/>Manager]
        TR[Trigger<br/>Reassessment]
        UT[Update Risk<br/>Score]
        ES[Executive<br/>Summary]
    end
    
    subgraph Vendors["Vendor Portfolio"]
        V1[Critical Vendors]
        V2[High Risk Vendors]
        V3[Standard Vendors]
    end
    
    SR -->|Rating Changes| CM
    TI -->|New Threats| CM
    BR -->|Breach Reports| CM
    CT -->|Cert Expiration| CM
    
    V1 -.->|Monitored| CM
    V2 -.->|Monitored| CM
    V3 -.->|Monitored| CM
    
    CM -->|Process Data| RE
    
    RE -->|Critical Event| AS
    RE -->|Threshold Exceeded| AS
    RE -->|Scheduled Check| AS
    
    AS -->|Immediate| NT
    AS -->|Auto-trigger| TR
    AS -->|Recalculate| UT
    AS -->|Weekly Digest| ES
    
    NT -.->|Review| V1
    TR -.->|Initiate| V1
    UT -.->|Update| V2
    
    style Sources fill:#FADBD8,stroke:#E74C3C
    style Platform fill:#FEF5E7,stroke:#F39C12
    style Actions fill:#E8F8F0,stroke:#27AE60
    style Vendors fill:#E8F4F8,stroke:#3498DB
```

---

## How to Use These Diagrams

### Rendering Mermaid Diagrams

These diagrams can be rendered using:

1. **Mermaid Live Editor**: Copy and paste the code into https://mermaid.live/
2. **Markdown Viewers**: GitHub, GitLab, and most modern markdown viewers support Mermaid
3. **Documentation Tools**: Notion, Confluence, and similar platforms support Mermaid
4. **Code Editors**: VS Code with Mermaid extension
5. **React Applications**: Use `react-mermaid2` or `mermaid` npm package

### Customization

To customize these diagrams:

1. **Colors**: Modify the `style` declarations at the end of each diagram
2. **Layout**: Change `graph TD` to `graph LR` for left-to-right orientation
3. **Node Shapes**: 
   - `[]` for rectangles
   - `()` for rounded rectangles
   - `{}` for diamonds (decisions)
   - `[()]` for stadium shapes
   - `[[]]` for subroutines
4. **Arrow Types**:
   - `-->` solid arrow
   - `-.->` dotted arrow
   - `==>` thick arrow
   - `--text-->` arrow with label

### Embedding in Web Applications

```javascript
import mermaid from 'mermaid';

mermaid.initialize({ 
  startOnLoad: true,
  theme: 'default',
  flowchart: { 
    useMaxWidth: true 
  }
});

// In your component
<div className="mermaid">
  {mermaidDiagramCode}
</div>
```

### Exporting

Most Mermaid renderers support export to:
- SVG (vector graphics, best for printing)
- PNG (raster graphics, good for presentations)
- PDF (document embedding)

---

## Integration with Full Specifications

These Mermaid diagrams complement the detailed specifications in `tprm_visualization_specs.md`. Use:

- **Mermaid diagrams** for quick documentation, presentations, and lightweight implementations
- **Full specifications** for custom, interactive, production-grade visualizations with advanced features

Both approaches are valid depending on your use case and technical requirements.
