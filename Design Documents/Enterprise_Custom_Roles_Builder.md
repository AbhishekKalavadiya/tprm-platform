# Enterprise Custom Roles Builder - Implementation Plan

## Overview
Implement an Enterprise-grade Custom Roles Builder for the TPRM platform. This feature will allow tenant administrators to create dynamic roles with highly granular, feature-level access control. The primary objective is to build this in a 100% backward-compatible way, ensuring existing users and hardcoded native roles (e.g., Administrator, Risk Manager) continue to function exactly as they do today without any disruption.

## Proposed Architecture Changes

### Phase 1: Database & Backend Foundation

#### 1. `backend/src/modules/access_control/models/CustomRole.js`
- Create a new Mongoose Schema for Custom Roles.
- **Fields:** `tenantId` (ObjectId), `name` (String, unique per tenant), `description` (String), `permissions` (Array of Strings mapping to `AVAILABLE_FEATURES`), `isActive` (Boolean).

#### 2. `backend/src/modules/access_control/models/User.js`
- Update the User schema to support Custom Roles.
- Add `customRoleId` (ObjectId, ref: 'CustomRole', default: null).
- **Backward/Forward Compatibility:** Retain the existing `role` string field. If `customRoleId` is null, the system will fall back to using the native `role` field.

#### 3. `backend/src/modules/access_control/routes/role.routes.js`
- Create a new CRUD router for managing custom roles.
- **Endpoints:**
  - `GET /api/roles`: List all custom roles for the tenant.
  - `POST /api/roles`: Create a new custom role.
  - `PUT /api/roles/:id`: Update an existing custom role's permissions.
  - `DELETE /api/roles/:id`: Delete a role (enforcement: only delete if no users are currently assigned to it).

---

### Phase 2: Security & Migration Updates

#### 1. `backend/src/security/middleware/AuthGuard.js`
- Refactor the `RequirePermission` middleware to support dynamic roles.
- **Logic Sequence:**
  1. Check if the user has `Administrator` bypass.
  2. If the user has a `customRoleId`, look up the role in the database (or a cached map attached to the JWT payload) and verify if `requiredPermission` is in the role's `permissions` array.
  3. If they lack a `customRoleId` (all existing users), default exactly to the current hardcoded native role permissions configuration.

---

### Phase 3: Frontend Roles Management UI

#### 1. `frontend/src/pages/RoleManagement.tsx`
- Create a new dedicated Settings page for managing custom roles.
- **UI Components:**
  - Data table displaying custom roles and the number of users assigned to each.
  - A comprehensive "Role Builder" modal heavily utilizing the existing `AVAILABLE_FEATURES` checkboxes to grant granular permissions.

#### 2. `frontend/src/App.tsx` & Layout
- Register the new `/settings/roles` route and add it to the sidebar navigation under the "Settings" or "User Management" group (visible to Administrators/Risk Managers only).

---

### Phase 4: Frontend User Management Updates

#### 1. `frontend/src/pages/Users.tsx`
- Refactor the "Add/Edit User" modal.
- **Dropdown Update:** Modify the "Role" selection dropdown. It will now fetch and display a combined list of Native Roles AND the tenant's Custom Roles.
- **UI Cleanup/Deprecation:** Cleanly remove the "Custom Permissions (Modular)" checkbox section from the individual User modal, deprecating single-user overrides in favor of the new scalable Role Builder.

---

## Verification Strategy

1. **API Independence:** Ensure all new role endpoints correctly isolate data by `tenantId`.
2. **Deletion Safety:** Ensure the backend rejects `DELETE /api/roles/:id` requests if `User.countDocuments({ customRoleId: id }) > 0`.
3. **Legacy Assurance:** Test that a user created prior to this update maintains identical UI flow and API access capabilities.
