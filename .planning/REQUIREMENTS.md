# Requirements: DICPOS

**Defined:** 2025-01-25
**Core Value:** Investors can go from discovery to funded position without ever talking to a human.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Authentication

- [x] **AUTH-01**: User can register with email or phone number
- [x] **AUTH-02**: User receives OTP verification within 30 seconds
- [x] **AUTH-03**: User password checked against breach database (HaveIBeenPwned)
- [x] **AUTH-04**: User must set up MFA (TOTP or SMS fallback) after registration
- [x] **AUTH-05**: User can log in with email/phone + password + MFA
- [x] **AUTH-06**: User session persists with 15-min access token + 7-day refresh token
- [x] **AUTH-07**: User can view active sessions with device/location info
- [x] **AUTH-08**: User can revoke any active session
- [x] **AUTH-09**: Failed login attempts rate-limited (5 per 15 min, then lockout)
- [x] **AUTH-10**: User can reset password via email link

### KYC/AML Compliance

- [x] **KYC-01**: User can upload identity document (passport, national ID, driver's license)
- [x] **KYC-02**: System validates document quality (blur, lighting, crop)
- [x] **KYC-03**: User can upload proof of address (utility bill, bank statement)
- [x] **KYC-04**: Admin can review KYC submissions in queue
- [x] **KYC-05**: Admin can approve, reject, or request additional documents
- [x] **KYC-06**: User receives notification on KYC status change
- [x] **KYC-07**: System screens user against sanctions lists (OFAC, UN, EU, Saudi)
- [x] **KYC-08**: System screens user against PEP database
- [x] **KYC-09**: User can attest accredited investor status (income/net worth)
- [x] **KYC-10**: KYC approval expires after 12 months, requires re-verification
- [x] **KYC-11**: Rejected users can resubmit with corrected documents

### Investment Clubs & Deals

- [ ] **DEAL-01**: User can browse available investment clubs with filters (sector, minimum, status)
- [ ] **DEAL-02**: User can view club details (description, fee structure, track record)
- [ ] **DEAL-03**: User can browse deals within a club
- [ ] **DEAL-04**: User can view deal details (thesis, terms, risks, documents)
- [ ] **DEAL-05**: User can access deal data room with supporting documents
- [ ] **DEAL-06**: User can see deal funding progress (amount raised / target)
- [ ] **DEAL-07**: Only KYC-approved users can view full deal details
- [ ] **DEAL-08**: Admin can create, edit, and close deals
- [ ] **DEAL-09**: Admin can set deal status (draft, open, closing, closed, funded)
- [ ] **DEAL-10**: Platform supports hybrid model (pooled funds + deal-by-deal)

### Digital Contracts

- [ ] **CONT-01**: System generates personalized subscription agreement from template
- [ ] **CONT-02**: Admin can manage contract templates with version control
- [ ] **CONT-03**: User can view contract in-app with scroll tracking
- [ ] **CONT-04**: User can sign contract via DocuSign (draw or type signature)
- [ ] **CONT-05**: System requires MFA verification before signature
- [ ] **CONT-06**: System captures IP, timestamp, user agent on signature
- [ ] **CONT-07**: Club manager receives notification when investor signs
- [ ] **CONT-08**: Club manager can countersign via DocuSign
- [ ] **CONT-09**: Executed contract distributed to both parties
- [ ] **CONT-10**: All signed contracts stored in secure document vault
- [ ] **CONT-11**: User can download any signed contract from vault

### Payments

- [ ] **PAY-01**: System generates unique payment reference per investment
- [ ] **PAY-02**: User can view wire transfer instructions (bank, account, SWIFT, reference)
- [ ] **PAY-03**: User can download payment instructions as PDF
- [ ] **PAY-04**: User can pay via credit/debit card (Stripe)
- [ ] **PAY-05**: User can pay via crypto (USDT, USDC stablecoins)
- [ ] **PAY-06**: System tracks payment deadline per investment
- [ ] **PAY-07**: System auto-matches payments by reference code
- [ ] **PAY-08**: Admin can manually reconcile unmatched payments
- [ ] **PAY-09**: System updates investment status to "Funded" on payment match
- [ ] **PAY-10**: User receives notification on payment confirmation
- [ ] **PAY-11**: Multi-currency support (SAR, USD, EUR, GBP, crypto)

### Distributions

- [ ] **DIST-01**: Admin can calculate distribution amounts manually
- [ ] **DIST-02**: Admin can trigger distribution to investors
- [ ] **DIST-03**: User can view distribution history in portfolio
- [ ] **DIST-04**: User can opt to reinvest distributions automatically
- [ ] **DIST-05**: System tracks distribution status (pending, processing, complete)

### Investor Dashboard

- [ ] **DASH-01**: User can view portfolio overview (total invested, positions count)
- [ ] **DASH-02**: User can see list of active investments with amounts and status
- [ ] **DASH-03**: User can view investment timeline (intent → contract → funded → active)
- [ ] **DASH-04**: User can access document repository (contracts, receipts)
- [ ] **DASH-05**: User can view full transaction history
- [ ] **DASH-06**: User can filter and search transactions
- [ ] **DASH-07**: User can update profile and communication preferences
- [ ] **DASH-08**: User can change password with current password verification

### Admin Console

- [ ] **ADMIN-01**: Admin can view KYC review queue with pending submissions
- [ ] **ADMIN-02**: Admin can view all investor details and documents
- [ ] **ADMIN-03**: Admin can create, edit, and manage deals
- [ ] **ADMIN-04**: Admin can view all investments for each deal
- [ ] **ADMIN-05**: Admin can access payment reconciliation dashboard
- [ ] **ADMIN-06**: Admin can match or reject unmatched payments
- [ ] **ADMIN-07**: Admin can view immutable audit log of all actions
- [ ] **ADMIN-08**: Admin can search audit log by user, action, date range
- [ ] **ADMIN-09**: Admin can export audit log to CSV
- [ ] **ADMIN-10**: Role-based access control (admin vs club_manager)

### Compliance & Security

- [x] **SEC-01**: All user actions logged in immutable audit trail
- [x] **SEC-02**: Audit log captures who, what, when, from where
- [x] **SEC-03**: Admin can generate compliance reports (CSV/PDF)
- [x] **SEC-04**: All sensitive data encrypted at rest (AES-256)
- [x] **SEC-05**: All connections use TLS 1.3
- [x] **SEC-06**: PDPL compliance for Saudi investor data (residency)
- [x] **SEC-07**: GDPR compliance for EU investor data (consent, access rights)
- [x] **SEC-08**: Data retention policy enforced (10 years for financial records)
- [x] **SEC-09**: API rate limiting on all endpoints
- [x] **SEC-10**: Input validation on all user inputs (Zod schemas)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Tokenization

- **TOKEN-01**: Security token issuance via ERC-1400 smart contracts
- **TOKEN-02**: Wallet whitelisting for KYC'd investor addresses
- **TOKEN-03**: Token minting on investment confirmation
- **TOKEN-04**: Token balance display in portfolio
- **TOKEN-05**: Transfer restrictions enforced on-chain

### Secondary Market

- **TRADE-01**: Investor-to-investor transfer requests
- **TRADE-02**: Order book with buy/sell orders
- **TRADE-03**: FIFO order matching engine
- **TRADE-04**: Trade settlement with compliance checks
- **TRADE-05**: Market data (prices, volume, history)

### Advanced Features

- **ADV-01**: Automated KYC via provider API (Sumsub/Persona)
- **ADV-02**: Liveness detection + biometric face match
- **ADV-03**: Automated distribution calculations
- **ADV-04**: Arabic language support (RTL UI)
- **ADV-05**: Multi-tenant architecture (multiple clubs)
- **ADV-06**: White-label customization per club
- **ADV-07**: AI-powered contract review
- **ADV-08**: Perpetual KYC (event-triggered updates)

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Mobile native apps (iOS/Android) | Web-first, responsive design for mobile browsers. Native apps in v2+ |
| Real-time chat / messaging | Not core to investment flow, adds complexity |
| Investment advice / recommendations | Regulatory complexity, liability concerns |
| Custody of investor funds | Third-party custody or self-custody only |
| Building own KYC verification engine | Use established vendors (Sumsub/Persona) for reliability |
| Fractional ownership | Adds complexity, not needed for club model |
| 24/7 trading | Complex infrastructure, limited demand |
| Tax form generation (K-1, 1099) | Manual for v1, automated in v2+ |
| Video/live verification calls | Manual KYC review sufficient for v1 |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTH-01 | Phase 1: Foundation | Complete |
| AUTH-02 | Phase 1: Foundation | Complete |
| AUTH-03 | Phase 1: Foundation | Complete |
| AUTH-04 | Phase 1: Foundation | Complete |
| AUTH-05 | Phase 1: Foundation | Complete |
| AUTH-06 | Phase 1: Foundation | Complete |
| AUTH-07 | Phase 1: Foundation | Complete |
| AUTH-08 | Phase 1: Foundation | Complete |
| AUTH-09 | Phase 1: Foundation | Complete |
| AUTH-10 | Phase 1: Foundation | Complete |
| KYC-01 | Phase 1: Foundation | Complete |
| KYC-02 | Phase 1: Foundation | Complete |
| KYC-03 | Phase 1: Foundation | Complete |
| KYC-04 | Phase 1: Foundation | Complete |
| KYC-05 | Phase 1: Foundation | Complete |
| KYC-06 | Phase 1: Foundation | Complete |
| KYC-07 | Phase 1: Foundation | Complete |
| KYC-08 | Phase 1: Foundation | Complete |
| KYC-09 | Phase 1: Foundation | Complete |
| KYC-10 | Phase 1: Foundation | Complete |
| KYC-11 | Phase 1: Foundation | Complete |
| SEC-01 | Phase 1: Foundation | Complete |
| SEC-02 | Phase 1: Foundation | Complete |
| SEC-03 | Phase 1: Foundation | Complete |
| SEC-04 | Phase 1: Foundation | Complete |
| SEC-05 | Phase 1: Foundation | Complete |
| SEC-06 | Phase 1: Foundation | Complete |
| SEC-07 | Phase 1: Foundation | Complete |
| SEC-08 | Phase 1: Foundation | Complete |
| SEC-09 | Phase 1: Foundation | Complete |
| SEC-10 | Phase 1: Foundation | Complete |
| DEAL-01 | Phase 2: Investment Operations | Pending |
| DEAL-02 | Phase 2: Investment Operations | Pending |
| DEAL-03 | Phase 2: Investment Operations | Pending |
| DEAL-04 | Phase 2: Investment Operations | Pending |
| DEAL-05 | Phase 2: Investment Operations | Pending |
| DEAL-06 | Phase 2: Investment Operations | Pending |
| DEAL-07 | Phase 2: Investment Operations | Pending |
| DEAL-08 | Phase 2: Investment Operations | Pending |
| DEAL-09 | Phase 2: Investment Operations | Pending |
| DEAL-10 | Phase 2: Investment Operations | Pending |
| CONT-01 | Phase 2: Investment Operations | Pending |
| CONT-02 | Phase 2: Investment Operations | Pending |
| CONT-03 | Phase 2: Investment Operations | Pending |
| CONT-04 | Phase 2: Investment Operations | Pending |
| CONT-05 | Phase 2: Investment Operations | Pending |
| CONT-06 | Phase 2: Investment Operations | Pending |
| CONT-07 | Phase 2: Investment Operations | Pending |
| CONT-08 | Phase 2: Investment Operations | Pending |
| CONT-09 | Phase 2: Investment Operations | Pending |
| CONT-10 | Phase 2: Investment Operations | Pending |
| CONT-11 | Phase 2: Investment Operations | Pending |
| PAY-01 | Phase 3: Payment Processing | Pending |
| PAY-02 | Phase 3: Payment Processing | Pending |
| PAY-03 | Phase 3: Payment Processing | Pending |
| PAY-04 | Phase 3: Payment Processing | Pending |
| PAY-05 | Phase 3: Payment Processing | Pending |
| PAY-06 | Phase 3: Payment Processing | Pending |
| PAY-07 | Phase 3: Payment Processing | Pending |
| PAY-08 | Phase 3: Payment Processing | Pending |
| PAY-09 | Phase 3: Payment Processing | Pending |
| PAY-10 | Phase 3: Payment Processing | Pending |
| PAY-11 | Phase 3: Payment Processing | Pending |
| DIST-01 | Phase 3: Payment Processing | Pending |
| DIST-02 | Phase 3: Payment Processing | Pending |
| DIST-03 | Phase 3: Payment Processing | Pending |
| DIST-04 | Phase 3: Payment Processing | Pending |
| DIST-05 | Phase 3: Payment Processing | Pending |
| DASH-01 | Phase 4: Operations Dashboard | Pending |
| DASH-02 | Phase 4: Operations Dashboard | Pending |
| DASH-03 | Phase 4: Operations Dashboard | Pending |
| DASH-04 | Phase 4: Operations Dashboard | Pending |
| DASH-05 | Phase 4: Operations Dashboard | Pending |
| DASH-06 | Phase 4: Operations Dashboard | Pending |
| DASH-07 | Phase 4: Operations Dashboard | Pending |
| DASH-08 | Phase 4: Operations Dashboard | Pending |
| ADMIN-01 | Phase 4: Operations Dashboard | Pending |
| ADMIN-02 | Phase 4: Operations Dashboard | Pending |
| ADMIN-03 | Phase 4: Operations Dashboard | Pending |
| ADMIN-04 | Phase 4: Operations Dashboard | Pending |
| ADMIN-05 | Phase 4: Operations Dashboard | Pending |
| ADMIN-06 | Phase 4: Operations Dashboard | Pending |
| ADMIN-07 | Phase 4: Operations Dashboard | Pending |
| ADMIN-08 | Phase 4: Operations Dashboard | Pending |
| ADMIN-09 | Phase 4: Operations Dashboard | Pending |
| ADMIN-10 | Phase 4: Operations Dashboard | Pending |

**Coverage:**
- v1 requirements: 77 total
- Mapped to phases: 77
- Unmapped: 0 ✓

---
*Requirements defined: 2025-01-25*
*Last updated: 2026-01-26 after Phase 1 completion*
