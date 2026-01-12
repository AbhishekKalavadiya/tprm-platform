# TPRM Platform - Third-Party Vendor Risk Management

A full-stack web application for managing vendor security assessments. Built with React, Node.js, Express, and MongoDB.

## 🚀 Features

- **Multi-tenant Architecture**: Each company has isolated data
- **Role-Based Access Control**: 6 user roles with specific permissions
- **Vendor Management**: Add, edit, track vendors with risk tiers
- **Questionnaire Builder**: Create custom security questionnaires
- **Assessment Workflow**: Full lifecycle from creation to approval
- **Audit Logging**: Complete trail of all system actions
- **Role-Based Dashboard**: Different views for Admin, Risk Manager, Vendor, etc.

## 👥 User Roles

| Role | Access |
|------|--------|
| **Administrator** | Full system access, user management |
| **Risk Manager** | Manage vendors, assessments, questionnaires |
| **Approver** | Review and approve/reject assessments |
| **Collaborator** | View and comment on assigned assessments |
| **Vendor** | Complete assigned questionnaires |
| **Auditor** | Read-only access to logs and reports |

## 🛠️ Tech Stack

- **Frontend**: React 18, React Router, Bootstrap 5, Axios
- **Backend**: Node.js, Express.js, JWT Authentication
- **Database**: MongoDB with Mongoose ODM

## 📋 Prerequisites

- Node.js (v16 or higher)
- MongoDB (running locally on port 27017)
- npm or yarn

## ⚡ Quick Start

### 1. Install MongoDB

Make sure MongoDB is installed and running locally:
```bash
# Windows: MongoDB should be running as a service
# Or start manually: mongod
```

### 2. Setup Backend

```bash
# Navigate to backend folder
cd backend

# Install dependencies
npm install

# Start the server (development mode with TypeScript)
npm run dev:ts
```

The backend will run on `http://localhost:5000`

### 3. Seed Demo Data

```bash
# While in backend folder
npm run seed
```

This creates demo users, vendors, questionnaires, and assessments.

### 4. Setup Frontend

```bash
# Open new terminal, navigate to frontend folder
cd frontend

# Install dependencies
npm install

# Start React development server
npm start
```

The frontend will run on `http://localhost:3000`

## 🔐 Demo Credentials

After running the seed script, use these credentials:

| Role | Email | Password |
|------|-------|----------|
| Administrator | admin@acme.com | password123 |
| Risk Manager | risk@acme.com | password123 |
| Approver | approver@acme.com | password123 |
| Auditor | auditor@acme.com | password123 |
| Vendor | vendor@supplier.com | password123 |

## 📁 Project Structure

```
TPRM TOOL/
├── backend/
│   ├── models/          # MongoDB schemas
│   ├── routes/          # API endpoints
│   ├── middleware/      # Auth, audit logging
│   ├── seed/            # Demo data script
│   ├── server.js        # Express server
│   └── .env             # Environment config
│
├── frontend/
│   ├── public/          # Static files
│   └── src/
│       ├── components/  # Reusable UI components
│       ├── context/     # React context (Auth)
│       ├── pages/       # Page components
│       ├── services/    # API service
│       └── App.js       # Main app with routes
│
└── README.md
```

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Users (Admin only)
- `GET /api/users` - List all users
- `POST /api/users` - Create user
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Deactivate user

### Vendors
- `GET /api/vendors` - List vendors
- `POST /api/vendors` - Create vendor
- `PUT /api/vendors/:id` - Update vendor
- `DELETE /api/vendors/:id` - Delete vendor

### Questionnaires
- `GET /api/questionnaires` - List templates
- `POST /api/questionnaires` - Create template
- `PUT /api/questionnaires/:id` - Update template

### Assessments
- `GET /api/assessments` - List assessments
- `POST /api/assessments` - Create assessment
- `PUT /api/assessments/:id/send` - Send to vendor
- `PUT /api/assessments/:id/submit` - Vendor submits
- `PUT /api/assessments/:id/approve` - Approve
- `PUT /api/assessments/:id/reject` - Reject

### Dashboard & Audit
- `GET /api/dashboard` - Role-based stats
- `GET /api/audit-logs` - Audit trail

## 📝 Assessment Workflow

1. **Draft** → Admin/Risk Manager creates assessment
2. **Sent** → Assessment sent to vendor
3. **In Progress** → Vendor starts responding
4. **Submitted** → Vendor completes questionnaire
5. **Under Review** → Internal team reviews
6. **Approved/Rejected** → Final decision made

## 🎨 UI Features

- Modern, responsive design with Bootstrap 5
- Role-based navigation sidebar
- Dashboard with statistics and charts
- Search and filter capabilities
- Modal forms for CRUD operations
- Status badges with color coding
- Loading spinners and error handling

## 🔒 Security Features

- JWT token authentication
- Password hashing with bcrypt
- Role-based access control
- API request validation
- Audit logging of all actions
- CORS configuration

## 📄 License

This project is for educational/demonstration purposes.

---

**Built with ❤️ for Third-Party Risk Management**
