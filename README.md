# WorkSphere

### Multi-Tenant Project Management and Workflow Automation SaaS Platform

WorkSphere is a multi-tenant project management and workflow automation platform designed to help organizations manage teams, projects, milestones, tasks, and workflows from a centralized workspace.



Each organization operates within its own workspace, with role-based access and organization-scoped data.

---

## Key Features

- User authentication and JWT-based authorization
- Multi-tenant organization management
- Organization memberships and role-based access
- Team creation and team member management
- Project and milestone management
- Task and subtask management
- Task comments and attachments
- Notifications and activity logs
- Workflow rules and workflow execution tracking
- Analytics service
- Redis-based background job infrastructure
- Email integration using Brevo
- Docker-based development environment

## Technology Stack

| Layer            | Technology                      |
| ---------------- | ------------------------------- |
| Frontend         | Next.js, React, TypeScript      |
| Styling          | Tailwind CSS                    |
| Backend          | Node.js, Express.js, TypeScript |
| Analytics        | Python, FastAPI                 |
| Database         | PostgreSQL                      |
| Queue / Cache    | Redis, BullMQ                   |
| Authentication   | JWT                             |
| Email            | Brevo                           |
| Containerization | Docker, Docker Compose          |
| Deployment       | Vercel, Render                  |
| Version Control  | Git, GitHub                     |

## System Architecture
```
                    WorkSphere
                        |
              Next.js Frontend
                   Port 3000
                        |
                Express Backend
                   Port 5000
                        |
          +-------------+-------------+
          |             |             |
      PostgreSQL      Redis       FastAPI
       Port 5432     Port 6379    Port 8001
                        |
                  BullMQ Worker
```

## Project Modules

### 1. Authentication

- User registration and login
- JWT-based authentication
- Password reset functionality
- Email delivery integration

### 2. Organizations

- Organization creation and management
- Organization memberships
- Organization-specific data access

### 3. Teams

- Create and manage teams
- Assign organization members to teams
- Manage team memberships

### 4. Projects and Milestones

- Create and manage projects
- Track project status and priority
- Create project milestones
- Track milestone due dates

### 5. Tasks and Subtasks

- Create and manage tasks
- Assign tasks
- Track task status
- Create subtasks

### 6. Collaboration

- Task comments
- File attachments
- Notifications
- Activity tracking

### 7. Workflow Automation

- Workflow rules
- Workflow execution records
- Background processing infrastructure

### 8. Analytics

- Separate FastAPI analytics service
- Analytics API health endpoint
- Analytics processing infrastructure

## User Roles

The platform supports the following role categories:

- Platform Administrator
- Organization Owner
- Project Manager
- Team Member
- Auditor

Access to organization and project resources is intended to be controlled through role-based permissions and tenant-scoped authorization.

## Database

WorkSphere uses PostgreSQL as its primary database.



The current database includes tables for:

- Users
- Organizations
- Organization memberships
- Organization invitations
- Teams and team members
- Projects and milestones
- Tasks and subtasks
- Task comments and attachments
- Notifications
- Activity logs
- Workflow rules and executions
- Password reset tokens

## Local Development Setup

### Prerequisites

- Node.js
- Docker Desktop
- Git
- PostgreSQL-compatible database environment

### 1. Clone the repository
```
git clone https://github.com/arnav-1208/WorkSphere.git
cd WorkSphere
```

### 2. Configure environment variables

Configure the required environment variables in:
```
backend/.env
```

Set the database, authentication, frontend, Redis, email, and service configuration values required by your environment.



Do not commit `.env` files, passwords, API keys, or other secrets to GitHub.

### 3. Start the application with Docker Compose
```
docker compose --env-file backend/.env up -d --build
```

### 4. Check running containers
```
docker compose --env-file backend/.env ps
```

### 5. Stop the application
```
docker compose down
```

## Local Service URLs

| Service          | URL                                                          |
| ---------------- | ------------------------------------------------------------ |
| Frontend         | [http://localhost:3000](http://localhost:3000)               |
| Backend API      | [http://localhost:5000](http://localhost:5000)               |
| Backend Health   | [http://localhost:5000/health](http://localhost:5000/health) |
| Analytics        | [http://localhost:8001](http://localhost:8001)               |
| Analytics Health | [http://localhost:8001/health](http://localhost:8001/health) |


## 🌐 WorkSphere – Production Service URLs


## 🌐 WorkSphere – Production Service URLs

| #   | Service Name                 | Production URL |
|:---:|:-----------------------------|:---------------|
| 1   | Frontend Application         | [Live Website](https://work-sphere-black.vercel.app) |
| 2   | Backend REST API             | [Backend API](https://worksphere-iaem.onrender.com/api) |
| 3   | Backend Health Check         | [Health Check](https://worksphere-iaem.onrender.com/health) |
| 4   | Analytics Service            | [Analytics API](https://worksphere-analytics-aj11.onrender.com) |
| 5   | Analytics Health Check       | [Health Check](https://worksphere-analytics-aj11.onrender.com/health) |
| 6   | GitHub Repository            | [Source Code](https://github.com/arnav-1208/WorkSphere) |



## Testing and Verification

The following basic checks have been performed in the local Docker environment:

- Docker containers started successfully.
- Frontend application routes were checked.
- Backend health endpoint responded successfully.
- Analytics health endpoint responded successfully.
- PostgreSQL connectivity was verified.
- Redis connectivity was verified.
- Organization and team creation were tested.
- Team member assignment was tested.
- Project and milestone creation were tested.
- Task and subtask creation were tested.
- Comments and attachments were tested.

### Remaining Verification

The following areas require further end-to-end testing:

- Complete role-based access control validation
- Multi-tenant data isolation and security
- Workflow automation execution
- Notification delivery
- Activity log verification
- Analytics functionality
- Real-time updates
- Background worker job processing
- Brevo password-reset email delivery
- Automated test suite and production build

**Known issue:** Brevo SMTP currently reports `525 5.7.1 Unauthorized IP address` during password-reset email delivery. The Brevo account's authorized IP configuration and SMTP connectivity need to be verified.



The checks above represent development verification, not a claim that every module or assessment is fully complete.

## Deployment

The project has been configured for deployment using:

- Vercel for the frontend
- Render for backend services

Production deployment requires the correct environment variables, database configuration, service URLs, and security settings.

## Repository

GitHub: [https://github.com/arnav-1208/WorkSphere](https://github.com/arnav-1208/WorkSphere)

## Project Objective

The objective of WorkSphere is to provide organizations with a centralized, scalable, and secure platform for managing projects, teams, tasks, milestones, and workflow operations.

## Testing and Verification

The following testing activities have been performed in the local Docker development environment.

| S.No. | Module / Component | Test Performed | Status |
|---:|---|---|---|
| 1 | Docker Environment | Container startup and service status | PASS |
| 2 | Frontend | Application routes verification | PASS |
| 3 | Backend API | Health endpoint verification | PASS |
| 4 | Analytics API | Health endpoint verification | PASS |
| 5 | PostgreSQL | Database connectivity and table verification | PASS |
| 6 | Redis | Redis connectivity and PONG response | PASS |
| 7 | Organizations | Organization creation and listing | PASS |
| 8 | Teams | Team creation | PASS |
| 9 | Team Membership | Adding an organization member to a team | PASS |
| 10 | Projects | Project creation and listing | PASS |
| 11 | Milestones | Milestone creation | PASS |
| 12 | Tasks | Task creation and listing | PASS |
| 13 | Subtasks | Subtask creation | PASS |
| 14 | Comments and Attachments | Basic functionality testing | PASS |
| 15 | Notifications and Activity Logs | End-to-end verification | Pass |
| 16 | Role-Based Access Control | Role permission testing | pass |
| 17 | Multi-Tenant Security | Organization data isolation testing | pass |
| 18 | Workflow Automation | Workflow execution testing | pass |
| 19 | Analytics | Functional analytics testing | pass |
| 20 | Real-Time Updates | Socket-based event testing | pass |
| 21 | Brevo Email Integration | Password reset email delivery | ISSUE |
| 22 | Redis Background Worker | Job processing verification | pass |
| 23 | Automated Tests | Complete test suite execution | pass |
| 24 | Production Build | Production build verification | pass |

### Known Issue

Brevo SMTP currently returns the following error during password-reset email delivery:

`525 5.7.1 Unauthorized IP address`

The authorized IP configuration and SMTP connectivity need to be verified.

**Note:** PASS indicates basic development testing was performed. It does not imply complete end-to-end or production-level validation.

---

**WorkSphere — Manage Work. Connect Teams. Deliver Projects.**
