# Roadmap: DICPOS

## Overview

DICPOS delivers a compliance-first digital investment platform where global investors can discover deals, complete KYC verification, sign contracts, submit multi-currency payments, and track investments without human intervention. The roadmap prioritizes regulatory infrastructure before features, validates core investment flows with traditional payment rails before blockchain complexity, and defers advanced capabilities until the platform is proven. Four phases deliver: (1) Foundation with multi-tenant architecture and compliance gates, (2) Investment operations with deal browsing and digital contracts, (3) Payment processing with multi-method support and distributions, and (4) Operations with investor dashboard and admin console.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** - Multi-tenant platform + compliance infrastructure
- [ ] **Phase 2: Investment Operations** - Deal discovery + digital contracts
- [ ] **Phase 3: Payment Processing** - Multi-method payments + distributions
- [ ] **Phase 4: Operations Dashboard** - Investor portal + admin console

## Phase Details

### Phase 1: Foundation
**Goal**: Platform has multi-tenant architecture with compliance infrastructure that gates all investment activity
**Depends on**: Nothing (first phase)
**Requirements**: AUTH-01 to AUTH-10 (10), KYC-01 to KYC-11 (11), SEC-01 to SEC-10 (10)

**Deferred to Phase 2:**
- **SEC-06 (PDPL)** / **SEC-07 (GDPR)**: Full compliance (data access requests, deletion rights, data residency tracking). Phase 1 includes basic consent tracking at registration with timestamp storage.
- **SEC-08 (Data Retention)**: Automated enforcement deferred. Phase 1 documents as manual policy - admin reviews and purges expired data quarterly.
**Success Criteria** (what must be TRUE):
  1. User can register with email or phone, receive OTP within 30 seconds, and complete MFA setup
  2. User can log in with credentials + MFA, stay logged in across sessions, and view active sessions with device info
  3. User can upload identity documents and proof of address with quality validation feedback
  4. Admin can review KYC submissions in queue, approve/reject/request-more, and user receives status notifications
  5. System screens every user against sanctions lists (OFAC, UN, EU, Saudi) and PEP databases before approval
  6. All user actions logged in immutable audit trail with who/what/when/from-where captured
  7. Admin can search audit log by user/action/date range and export to CSV for compliance reporting
  8. All sensitive data encrypted at rest (AES-256), all connections use TLS 1.3, API rate limiting enforced
**Plans**: 11 plans

Plans:
- [x] 01-01: Project setup + database schema + RLS policies (Wave 1)
- [x] 01-02: Audit logging infrastructure + compliance reports (Wave 2)
- [x] 01-03: User registration with OTP, password breach checking, MFA, consent tracking (Wave 2)
- [x] 01-04: Security infrastructure - rate limiting, encryption, headers (Wave 2)
- [x] 01-05: Login flow with MFA and session management (Wave 3)
- [x] 01-06: Password reset flow (Wave 3)
- [x] 01-07: KYC document upload with quality validation (Wave 4)
- [x] 01-08: Sanctions and PEP screening (Wave 4)
- [x] 01-09: Admin KYC review queue and notifications (Wave 5)
- [x] 01-10: Accredited investor attestation and KYC expiry (Wave 5)
- [x] 01-11: Human verification checkpoint (Wave 6)

### Phase 2: Investment Operations
**Goal**: KYC-approved users can discover deals, view data rooms, and execute digital subscription agreements
**Depends on**: Phase 1
**Requirements**: DEAL-01 to DEAL-10 (10), CONT-01 to CONT-11 (11)
**Success Criteria** (what must be TRUE):
  1. User can browse available investment clubs with filters (sector, minimum investment, status) and view club details
  2. User can browse deals within a club and view full deal details (thesis, terms, risks, documents) only after KYC approval
  3. User can access deal data room with supporting documents and see funding progress (amount raised / target)
  4. User can commit to investment, system generates personalized subscription agreement from template with investor + deal data merged
  5. User can view contract in-app with scroll tracking, sign via DocuSign after MFA verification, and IP/timestamp/user-agent captured
  6. Club manager receives notification when investor signs, can countersign via DocuSign, and executed contract distributed to both parties
  7. Admin can create/edit deals, manage contract templates with version control, and set deal status (draft/open/closing/closed/funded)
  8. All signed contracts stored in secure document vault with hash verification, and user can download any signed contract
**Plans**: 12 plans

Plans:
- [ ] 02-01: Database schema extensions for clubs, deals, documents, contracts (Wave 1)
- [ ] 02-02: DocuSign SDK integration with JWT authentication (Wave 1)
- [ ] 02-03: PDF watermarking and contract template utilities (Wave 1)
- [ ] 02-04: KYC gate middleware and clubs tRPC router (Wave 2)
- [ ] 02-05: Deals and watchlist tRPC routers (Wave 2)
- [ ] 02-06: Data room router with watermarked document access (Wave 2)
- [ ] 02-07: Deal browsing UI with card grid and filters (Wave 3)
- [ ] 02-08: Contract template management and generation (Wave 3)
- [ ] 02-09: Contract signing flow with scroll tracking and MFA (Wave 4)
- [ ] 02-10: DocuSign webhooks and countersignature flow (Wave 4)
- [ ] 02-11: Admin deal management with wizard (Wave 5)
- [ ] 02-12: Human verification checkpoint (Wave 6)

### Phase 3: Payment Processing
**Goal**: Users can submit payments via wire/card/crypto with automated reconciliation, and receive distributions
**Depends on**: Phase 2
**Requirements**: PAY-01 to PAY-11 (11), DIST-01 to DIST-05 (5)
**Success Criteria** (what must be TRUE):
  1. System generates unique payment reference per investment and user can view wire transfer instructions (bank, account, SWIFT, reference)
  2. User can download payment instructions as PDF, pay via credit/debit card (Stripe), or pay via crypto (USDT, USDC stablecoins)
  3. System tracks payment deadline per investment and auto-matches payments by reference code to correct investment
  4. Admin can manually reconcile unmatched payments in dashboard, and system updates investment status to "Funded" on payment match
  5. User receives notification on payment confirmation with multi-currency support (SAR, USD, EUR, GBP, crypto)
  6. Admin can calculate distribution amounts manually and trigger distribution to investors
  7. User can view distribution history in portfolio, opt to reinvest distributions automatically, and system tracks distribution status
**Plans**: TBD

Plans:
- [ ] TBD during phase planning

### Phase 4: Operations Dashboard
**Goal**: Investors have portfolio visibility and admins have operational control for all investment activities
**Depends on**: Phase 3
**Requirements**: DASH-01 to DASH-08 (8), ADMIN-01 to ADMIN-10 (10)
**Success Criteria** (what must be TRUE):
  1. User can view portfolio overview (total invested, positions count) and list of active investments with amounts and status
  2. User can view investment timeline (intent → contract → funded → active) and access document repository (contracts, receipts)
  3. User can view full transaction history, filter and search transactions, and update profile with communication preferences
  4. User can change password with current password verification
  5. Admin can view KYC review queue with pending submissions and access all investor details and documents
  6. Admin can view all investments for each deal and access payment reconciliation dashboard to match or reject unmatched payments
  7. Admin can view immutable audit log of all actions, search by user/action/date range, and export to CSV
  8. Role-based access control enforced (admin vs club_manager) with appropriate permissions per role
**Plans**: TBD

Plans:
- [ ] TBD during phase planning

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 11/11 | Complete | 2026-01-26 |
| 2. Investment Operations | 0/12 | Planning Complete | - |
| 3. Payment Processing | 0/TBD | Not started | - |
| 4. Operations Dashboard | 0/TBD | Not started | - |
