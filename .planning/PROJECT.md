# DICPOS - Digital Investment Club Platform Operating System

## What This Is

A fully digital, self-service platform enabling investment clubs to onboard global investors, execute digital contracts, process multi-currency payments (wire, card, crypto), issue tokenized securities, and facilitate secondary market trading—all with institutional-grade compliance under Saudi CMA, PDPL, GDPR, and AML/CFT frameworks. Built for Ali's investment consortium under the Saudi Ministry of Investment umbrella, architected for multi-tenant white-labeling from day one.

## Core Value

**Investors can go from discovery to funded position without ever talking to a human.** "You don't need to talk with anyone. You like it. Sign and deposit. Everything is there, can verify."

## Requirements

### Validated

(None yet — ship to validate)

### Active

#### Authentication & Security
- [ ] User registration with email/phone + OTP verification
- [ ] MFA setup (TOTP + SMS fallback) required for all users
- [ ] Password complexity with breach database check
- [ ] JWT access tokens (15-min expiry) + refresh token rotation
- [ ] Session management with device fingerprinting
- [ ] Rate-limited login attempts with account lockout

#### KYC/AML Compliance
- [ ] Document upload (passport, national ID, driver's license) with quality validation
- [ ] Liveness detection with face match (>95% confidence)
- [ ] Address verification (utility bill, bank statement)
- [ ] Sanctions screening (OFAC, UN, EU, Saudi lists)
- [ ] PEP screening with relationship mapping
- [ ] Adverse media screening via NLP
- [ ] Risk score calculation (Low/Medium/High)
- [ ] Manual review queue for admins (v1 - automated integration later)
- [ ] KYC expiry (12 months) with re-verification workflow

#### Investment Clubs & Deals
- [ ] Multi-tenant architecture (multiple investment clubs per platform)
- [ ] Club listing with filters (sector, minimum, geography, status)
- [ ] Deal-by-deal AND pooled fund models (hybrid)
- [ ] Deal data room with documents, terms, risk factors
- [ ] Funding progress tracking (amount raised / target)
- [ ] Variable minimums per deal

#### Digital Contracts
- [ ] Template management with version control
- [ ] Dynamic contract generation with investor + deal merge fields
- [ ] DocuSign integration for e-signature
- [ ] MFA step-up before signing
- [ ] Countersignature workflow for club managers
- [ ] Document hash (SHA-256) for integrity verification
- [ ] Executed contract distribution and vault storage

#### Payments (Multi-Method)
- [ ] Wire transfer instructions with unique reference codes
- [ ] Card payment processing (Stripe where available)
- [ ] Crypto payment acceptance (USDT, USDC, major stablecoins)
- [ ] Payment reconciliation (auto-match by reference)
- [ ] Multi-currency support (SAR, USD, EUR, GBP, crypto)
- [ ] Payment deadline tracking with reminders

#### Tokenization
- [ ] Security token issuance representing investment ownership
- [ ] Token minting on investment confirmation
- [ ] Token transfer restrictions (compliance-gated)
- [ ] Token balance display in portfolio
- [ ] Blockchain integration (EVM-compatible, likely Polygon or Ethereum L2)

#### Secondary Market
- [ ] Investor-to-investor transfer requests
- [ ] Compliance check on both parties before transfer
- [ ] Price negotiation or fixed pricing
- [ ] Transfer execution with contract novation
- [ ] Transaction history and audit trail

#### Distributions & Returns
- [ ] Distribution calculation engine
- [ ] Automated payout triggers
- [ ] Reinvestment option for investors
- [ ] Distribution history in portfolio
- [ ] Tax document generation (future)

#### Investor Dashboard
- [ ] Portfolio overview (total invested, active positions)
- [ ] Investment status timeline (intent → contract → funded → active → exited)
- [ ] Document repository (contracts, receipts, tax docs)
- [ ] Transaction history
- [ ] Communication center (announcements, updates)
- [ ] Profile and preference management

#### Admin Console
- [ ] KYC review queue with approve/reject/request-more workflow
- [ ] Club and deal management (CRUD)
- [ ] Investor CRM (list, search, filter, contact)
- [ ] Payment reconciliation dashboard
- [ ] Audit log viewer (immutable, searchable, exportable)
- [ ] Role-based access control (admin, club_manager, compliance_officer)

#### Compliance & Audit
- [ ] Immutable audit logs for all actions
- [ ] Full action trail (who, what, when, from where)
- [ ] Compliance reporting exports
- [ ] Data encryption at rest (AES-256-GCM)
- [ ] TLS 1.3 for all connections
- [ ] 10-year data retention policy

### Out of Scope

- **Mobile native apps (iOS/Android)** — Web-first, responsive design for mobile browsers. Native apps in v2+
- **Full Arabic RTL support** — English only for v1, Arabic in v2
- **AI deal recommendations** — Manual discovery for v1
- **Advanced analytics/BI dashboards** — Basic reporting only
- **White-label customization UI** — Multi-tenant backend ready, but customization via config not self-service UI
- **Entity/institutional KYC (Tier 2/3)** — Individual investor KYC only for v1

## Context

### Background
Ali operates investment clubs under the Saudi Ministry of Investment umbrella. Current operations are manual: physical meetings, paper documents, spreadsheet tracking. This creates friction, limits scalability, and increases compliance risk.

### Business Model
- Hybrid structure: Some pooled funds, some deal-by-deal opportunities
- Variable minimums ($10K - $250K+ depending on deal)
- Global investor base (Saudi, GCC, Europe, global)
- Fee structures: Management fees + carry (varies by deal)

### Regulatory Environment
- **Saudi CMA** — Capital Market Authority regulations for investment activities
- **Saudi PDPL** — Personal Data Protection Law for Saudi data subjects
- **GDPR** — EU data protection for European investors
- **AML/CFT** — Anti-money laundering, counter-terrorist financing (global)

### Partner Networks
- Howe Capital (existing relationship)
- Zurich investor network
- Potential white-label partners post-launch

### Prior Work
- Existing PRD document with detailed user stories, database schema, API specs
- Tech stack preference: Next.js 14+, TypeScript, Supabase (PostgreSQL + Auth + Storage)
- Deployment: Vercel (frontend), data residency TBD (researching Saudi/EU requirements)

## Constraints

- **Compliance**: Must pass Saudi CMA, PDPL, GDPR, and AML/CFT audits before launch
- **Security**: Fintech-grade security required (SOC 2 Type II readiness)
- **Multi-tenant**: Architecture must support multiple investment clubs from day one
- **Tokenization**: Must integrate with EVM-compatible blockchain for security tokens
- **E-Signature**: DocuSign integration (specified preference)
- **KYC**: Manual review for v1 (automated provider integration in subsequent phase)
- **Data Residency**: TBD — need to research Saudi/EU hosting requirements

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Multi-tenant from start | Future-proofs for partner networks | — Pending |
| Supabase over Firebase | Better PostgreSQL support, RLS, self-hosted option | — Pending |
| DocuSign for e-signature | Client preference, industry standard | — Pending |
| Manual KYC review for v1 | Faster to market, automate later | — Pending |
| Security tokens on L2 | Lower gas costs, faster transactions | — Pending |
| English-only v1 | Faster development, Arabic in v2 | — Pending |

---
*Last updated: 2025-01-25 after initialization*
