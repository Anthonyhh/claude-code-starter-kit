# Technology Stack

**Project:** DICPOS (Digital Investment Club Platform Operating System)
**Researched:** 2026-01-25
**Overall Confidence:** HIGH

## Recommended Stack

### Core Framework

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Next.js | 16.x | Full-stack React framework | Latest stable (Oct 2025), includes Turbopack (stable), React 19.2, Cache Components with "use cache" directive, async request APIs. Preferred for investment platforms requiring SSR, API routes, and optimal performance. |
| React | 19.2 | UI library | Ships with Next.js 16, includes React Compiler for automatic memoization, View Transitions, improved server components. |
| TypeScript | 5.7+ | Type safety | Required by Next.js 16 (minimum 5.1). Strict mode essential for financial applications. |
| Node.js | 20.9+ | Runtime | Minimum required by Next.js 16. LTS support through 2026. |

**Confidence:** HIGH - Verified via official Next.js 16 release notes

### Database & Backend

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Supabase | Latest | Managed PostgreSQL + Auth + Storage + Realtime | PostgreSQL 15+ with Row Level Security (RLS) for multi-tenant data isolation. Built-in auth with JWT integration. Supavisor connection pooler handles multi-tenant workloads efficiently. Matches project preference. |
| PostgreSQL | 15+ | Relational database | Industry standard for financial data. ACID compliance, advanced indexing, support for JSON (for flexible metadata), full-text search. Managed by Supabase. |
| Prisma | 6.x | TypeScript ORM | Type-safe database queries, automatic migrations, excellent TypeScript integration. Use alongside Supabase client for complex business logic while leveraging Supabase's managed PostgreSQL. |

**Rationale:** Use Supabase client for real-time features and RLS-enforced queries. Use Prisma for complex transactions, migrations, and type-safe business logic. This dual approach is supported and common in production.

**Confidence:** HIGH - Verified via Supabase architecture docs and Prisma-Supabase integration docs

### Authentication & Authorization

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Supabase Auth | Latest | Primary authentication | Native integration with Supabase PostgreSQL RLS. Built-in OAuth providers, magic links, JWT sessions. SSR support via @supabase/ssr. Eliminates separate auth infrastructure. |
| @supabase/ssr | Latest | Server-side auth for Next.js | Official package for Next.js App Router auth. Handles cookie-based sessions with automatic refresh. |
| Row Level Security (RLS) | PostgreSQL native | Data-level authorization | Database-enforced multi-tenancy. Every query automatically filtered by tenant_id and user permissions. Critical for compliance and security in investment platforms. |

**Alternative Considered:** Auth.js (NextAuth) - Rejected because Supabase Auth provides tighter integration with database layer, RLS policies, and managed infrastructure. Auth.js adds operational burden for session management and token rotation.

**Confidence:** HIGH - Verified via Supabase docs and production case studies

### API Layer

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| tRPC | 11.x | Type-safe API layer | End-to-end type safety from client to server. No code generation or schema files. Native integration with Next.js App Router and React Server Components. TypeScript 5.7+ inference catches API contract violations at compile time. |
| Zod | 3.x | Runtime validation | TypeScript-first schema validation. Used by tRPC for input validation. Essential for validating user input, API payloads, and external data (KYC, payment webhooks). |
| Next.js App Router | Native | API routes | Built into Next.js 16. Use for non-tRPC endpoints (webhooks, OAuth callbacks). Server Actions for mutations. |

**Rationale:** tRPC eliminates REST/GraphQL boilerplate while ensuring type safety across frontend-backend boundary. Critical for investment platform where API contract changes could break compliance flows.

**Confidence:** HIGH - Verified via tRPC v11 documentation

### KYC/AML Compliance

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Persona | Latest | KYC/AML automation (future) | No-code platform for automated identity verification, AML screening, KYB checks. Recommended for v2+ automation. |
| Onfido | Latest | Identity verification (alternative) | AI-powered IDV with fraud detection. Strong international document support. |
| ComplyCube | Latest | Global compliance (alternative) | SaaS/API for IDV, AML, KYC across multiple sectors including fintech. Good for multi-jurisdiction compliance. |

**v1 Implementation:** Manual KYC review with structured data storage in PostgreSQL. Store verification documents in Supabase Storage. Implement approval workflow using Supabase RLS + tRPC procedures.

**v2+ Migration Path:** Integrate Persona or ComplyCube API for automated screening while maintaining manual review override capability for edge cases.

**Confidence:** MEDIUM - Based on 2026 KYC platform comparisons. Specific platform choice should be validated during KYC phase implementation based on Saudi CMA requirements and pricing.

### E-Signature

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| DocuSign eSignature API | Latest (REST API) | Digital contract execution | Industry standard with legal validity across 180+ countries. REST API with official SDKs (Node.js). OAuth 2.0 / JWT authentication. Envelope API for multi-signer workflows. Status webhooks for integration. |
| DocuSign Node.js SDK | Latest | Server integration | Official SDK wrapping REST API with TypeScript support. Simplifies envelope creation, template management, webhook handling. |

**Implementation Pattern:**
- Store contract templates in Supabase Storage
- Generate envelopes via DocuSign API with investor data
- Track signing status via webhooks to tRPC endpoint
- Store completed documents in Supabase Storage with RLS policies
- Link document references in PostgreSQL with audit trail

**Confidence:** HIGH - Verified via DocuSign Developer Center

### Payment Processing

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Stripe Connect | Latest | Multi-tenant payment orchestration | Designed for platforms: separate connected accounts per investment club. Handles wire transfers (ACH, SEPA, local methods), card payments, compliance (KYC for sellers), automated splits, tax reporting. Processes $1T+ annually (2023). |
| Stripe Crypto | Latest (2026) | Stablecoin/crypto acceptance | Native stablecoin support announced 2026. Partners with Crypto.com for digital currency merchant payments. Enables USDC/USDT for low-fee international transfers. |
| Stripe Identity | Latest | Payment-level KYC | Additional identity verification at payment onboarding. Complements primary KYC provider. |

**Payment Flow Architecture:**
1. Investment clubs = Stripe Connected Accounts
2. Platform = Stripe Platform Account
3. Investors pay via Stripe Checkout (card) or Payment Links (wire/crypto)
4. Automatic split: Platform fee → Platform Account, Investment → Club Account
5. Webhook events → tRPC endpoints → Update PostgreSQL + trigger email notifications

**Wire Transfer Support:** Stripe supports ACH (US), SEPA (EU), BACS (UK), and local methods for 40+ countries. For Saudi wire transfers (SADAD, local bank transfers), integrate Stripe with local payment gateway or use Stripe's global wire transfer rails.

**Confidence:** HIGH - Verified via Stripe Connect documentation and 2026 crypto integration announcements

### Blockchain & Security Tokens

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| ERC-3643 | v4.1.3 | Security token standard | Official standard for regulated security tokens. Includes ONCHAINID for identity, Trusted Issuers Registry, Identity Registry, Compliance Smart Contract. Professionally audited by Hacken. First exchange-traded ERC-3643 token launched Jan 2026. |
| Polygon PoS | Latest | EVM-compatible L1 blockchain | EVM-compatible with low gas fees ($0.01-0.10 per transaction). 2-second block time. Focus shifted to RWA/security tokens in 2026. Franklin Templeton uses Polygon for tokenized funds ($1.14B RWA market cap). Better for security tokens than zkEVM (which is being phased out). |
| Hardhat | Latest | Smart contract development | TypeScript-based Solidity development environment. Extensive plugin ecosystem. Integration with Foundry possible via @nomicfoundation/hardhat-foundry. Standard for production deployments. |
| Viem | 2.x | Web3 TypeScript library | Modern, typed alternative to ethers.js. 35kB bundle (vs 130kB for ethers). Function-driven API with excellent TypeScript inference. 2-5x faster than ethers.js. Recommended for 2026 projects. |
| Wagmi | Latest | React hooks for Web3 | Built on Viem. Type-safe React hooks for wallet connection, contract interaction, transaction handling. De facto standard for Next.js + Web3 integration. |

**Architecture:**
```
Frontend (Next.js + Wagmi)
  ↓ (user signs transaction)
Wallet (MetaMask, WalletConnect)
  ↓ (broadcasts transaction)
Polygon PoS Network
  ↓ (executes ERC-3643 contract)
Smart Contracts (T-REX protocol)
  ↓ (emits events)
Event Indexer (webhook or subgraph)
  ↓ (updates database)
PostgreSQL (token ownership records)
```

**Token Issuance Flow:**
1. Deploy ERC-3643 token contract per security offering
2. Configure compliance rules (transfer restrictions, investor limits, lock-up periods)
3. Register investor identities via ONCHAINID
4. Mint tokens to investor wallets post-KYC approval
5. Index blockchain events to maintain PostgreSQL mirror for performance
6. Display token holdings in platform dashboard

**Alternative Considered:** Polygon zkEVM - Rejected because Polygon announced zkEVM phase-out by 2026, shifting focus to PoS for RWA/stablecoins. zkEVM also has security model concerns per L2BEAT analysis.

**Confidence:** HIGH - Verified via ERC-3643 GitHub (v4.1.3 released June 2025), Polygon RWA announcements, and zkEVM deprecation news

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| TanStack Query | 5.x | Server state management | Cache tRPC queries, background refetching, optimistic updates. Essential for reactive investment dashboard (real-time portfolio values, pending transactions). |
| Zustand | 4.x | Client state management | Lightweight (1.3kB) alternative to Redux. Use for UI state (modal visibility, form drafts, multi-step workflows). Avoid overuse - keep state in server when possible. |
| date-fns | 3.x | Date manipulation | Financial calculations (accrued interest, maturity dates, reporting periods). Immutable, tree-shakeable, i18n support. Preferred over Moment.js (deprecated). |
| Decimal.js | 10.x | Precision arithmetic | Critical for financial calculations. Avoids floating-point errors in currency, percentage, and share calculations. |
| React Hook Form | 7.x | Form state management | Minimal re-renders, Zod integration, excellent DevX. Use for investor onboarding, contract forms, settings. |
| Recharts | 2.x | Data visualization | Investment performance charts, portfolio allocation, transaction history. Built for React, supports responsive design. |
| Radix UI | Latest | Headless UI components | Accessible primitives (modals, dropdowns, tooltips). Unstyled - apply Tailwind for brand consistency. Preferred over Headless UI for better TypeScript support. |
| Tailwind CSS | 3.x | Utility-first CSS | Rapid UI development, responsive design, design system consistency. Use with class-variance-authority (CVA) for component variants. |
| Resend | Latest | Transactional email | Modern email API for investor notifications (account created, KYC approved, investment confirmed, contract signed). Better DevX than SendGrid/Mailgun. |
| Sentry | Latest | Error monitoring | Essential for financial platform. Track errors, performance, user sessions. Integrates with Next.js, Supabase, and tRPC. |

**Confidence:** HIGH - Industry standard libraries with active maintenance

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Frontend Framework | Next.js 16 | Remix, Astro | Next.js has better ecosystem for full-stack apps, official Vercel support, and superior TypeScript integration. Remix lacks mature plugin ecosystem. Astro is content-focused, not suited for complex SPAs. |
| Database | Supabase + Prisma | Firebase, PlanetScale, Neon | Firebase lacks relational capabilities and true SQL. PlanetScale removed free tier and has costly scaling. Neon lacks built-in auth/storage. Supabase provides complete backend stack. |
| Auth | Supabase Auth | Auth.js, Clerk | Auth.js adds operational burden (session management, token rotation). Clerk is better but adds cost ($25+/mo) and vendor lock-in. Supabase Auth is free tier-friendly and tightly integrated with database RLS. |
| API Layer | tRPC | REST, GraphQL | REST lacks type safety, requires OpenAPI codegen. GraphQL adds complexity (schema, resolvers, caching) unnecessary for this use case. tRPC provides type safety with minimal overhead. |
| Blockchain | Polygon PoS | Ethereum, Polygon zkEVM, Avalanche | Ethereum L1 has prohibitive gas fees ($5-50/tx). Polygon zkEVM being deprecated in 2026. Avalanche has smaller ecosystem for security tokens. Polygon PoS has proven RWA track record. |
| Web3 Library | Viem | ethers.js, web3.js | ethers.js is 4x larger bundle size, slower performance, weaker TypeScript support. web3.js is even larger and has legacy API design. Viem is modern standard for 2026. |
| Smart Contract Development | Hardhat | Foundry, Truffle | Foundry is faster (Rust-based) but Hardhat has superior plugin ecosystem, better debugging, and wider adoption for production. Can use both via hardhat-foundry plugin. Truffle is deprecated. |
| Payment Processing | Stripe Connect | PayPal Commerce, Adyen, Square | PayPal has weaker developer experience and limited crypto support. Adyen requires enterprise sales (no self-serve). Square lacks multi-tenant architecture. Stripe has best DevX and compliance tooling. |
| KYC/AML | Persona / ComplyCube | Sumsub, Onfido, Jumio | All are viable. Persona has best no-code workflow builder. ComplyCube has strong multi-jurisdiction support. Onfido has best fraud detection. Choice depends on Saudi CMA requirements (validate in KYC phase). |
| Email | Resend | SendGrid, Mailgun, AWS SES | SendGrid/Mailgun have dated APIs and UX. AWS SES requires significant setup. Resend has React Email template support and excellent DevX. |

## Technology Ecosystem Map

```
┌─────────────────────────────────────────────────────────────┐
│                     FRONTEND LAYER                          │
│  Next.js 16 + React 19 + TypeScript + Tailwind CSS         │
│  Wagmi + Viem (Web3) + TanStack Query + React Hook Form    │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                      API LAYER                              │
│  tRPC v11 (type-safe procedures) + Zod (validation)        │
│  Next.js App Router (webhooks, OAuth) + Server Actions     │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                   DATABASE LAYER                            │
│  Supabase (managed PostgreSQL 15+)                         │
│  Prisma ORM (migrations, complex queries)                  │
│  Supabase Client (real-time, RLS queries)                  │
│  Row Level Security (multi-tenant isolation)               │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                EXTERNAL INTEGRATIONS                        │
│  ┌─────────────┬──────────────┬──────────────┬────────────┐│
│  │  DocuSign   │  Stripe      │  Persona/    │  Polygon   ││
│  │  (E-sign)   │  (Payments)  │  ComplyCube  │  (Tokens)  ││
│  │             │              │  (KYC/AML)   │            ││
│  └─────────────┴──────────────┴──────────────┴────────────┘│
└─────────────────────────────────────────────────────────────┘
```

## Multi-Tenant Architecture Pattern

**Critical:** This platform MUST be multi-tenant from day one.

```typescript
// PostgreSQL Schema Pattern (enforced via RLS)
CREATE TABLE investment_clubs (
  id UUID PRIMARY KEY,
  name TEXT,
  created_at TIMESTAMP
);

CREATE TABLE investors (
  id UUID PRIMARY KEY,
  club_id UUID REFERENCES investment_clubs(id),
  email TEXT,
  kyc_status TEXT,
  created_at TIMESTAMP
);

-- RLS Policy Example
CREATE POLICY "Users see only their club data"
  ON investors
  FOR SELECT
  USING (
    club_id IN (
      SELECT id FROM investment_clubs
      WHERE id = current_setting('app.current_club_id')::uuid
    )
  );

// Application Layer (tRPC Context)
export const createTRPCContext = async (opts: { headers: Headers }) => {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Get user's club_id from profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('club_id')
    .eq('user_id', user.id)
    .single();

  // Set PostgreSQL session variable for RLS
  await supabase.rpc('set_club_context', {
    club_id: profile.club_id
  });

  return {
    user,
    clubId: profile.club_id,
    supabase
  };
};
```

**Every query must be filtered by tenant (club_id).** This is enforced at:
1. Database level via RLS policies
2. Application level via tRPC context
3. Type level via TypeScript branded types

**Anti-Pattern:** Do NOT use a single shared database without RLS. Do NOT rely solely on application-layer filtering (bypassable via SQL injection or developer error).

## Security Best Practices Built-In

| Layer | Security Measure | Implementation |
|-------|------------------|----------------|
| Database | Row Level Security | PostgreSQL RLS policies on all tables. Enforced by Supabase Auth JWT. |
| API | Input Validation | Zod schemas on all tRPC procedures. Reject malformed/malicious input at runtime. |
| Auth | JWT + Refresh Tokens | Supabase Auth manages token lifecycle. HTTP-only cookies via @supabase/ssr. |
| Secrets | Environment Variables | Never commit .env files. Use Vercel/Supabase secret management. |
| Payments | PCI Compliance | Stripe handles card data. Never store CVV, full card numbers, or bank credentials. |
| Blockchain | Private Key Management | Users control their own wallets. Platform NEVER stores private keys. Use WalletConnect/MetaMask for signing. |
| File Storage | Access Control | Supabase Storage with RLS policies. Signed URLs with expiration for document downloads. |
| Audit Trail | Immutable Logs | Log all financial transactions (investments, distributions) with timestamps, user_id, and action type. Use PostgreSQL triggers for automatic audit table population. |
| Compliance | Data Retention | Implement soft deletes (deleted_at column). Never hard delete financial records (regulatory requirement). |
| GDPR/PDPL | Data Export | Provide user data export via tRPC procedure. Anonymize data on request (retain financial records per regulation). |

## Installation

```bash
# Create Next.js 16 project
npx create-next-app@latest dicpos --typescript --tailwind --app --turbopack

cd dicpos

# Core dependencies
npm install @supabase/supabase-js @supabase/ssr
npm install @trpc/server @trpc/client @trpc/react-query @trpc/next
npm install @tanstack/react-query
npm install zod
npm install prisma @prisma/client
npm install decimal.js date-fns

# Web3 dependencies
npm install viem wagmi @rainbow-me/rainbowkit

# UI dependencies
npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-select
npm install react-hook-form @hookform/resolvers
npm install recharts
npm install class-variance-authority clsx tailwind-merge

# Utility dependencies
npm install resend
npm install docusign-esign

# State management
npm install zustand

# Dev dependencies
npm install -D @types/node
npm install -D prisma
npm install -D hardhat @nomicfoundation/hardhat-toolbox

# Monitoring
npm install @sentry/nextjs
```

```bash
# Initialize Prisma
npx prisma init

# Configure Prisma to use Supabase PostgreSQL
# Update DATABASE_URL in .env with Supabase connection string

# Create initial migration
npx prisma migrate dev --name init

# Generate Prisma Client
npx prisma generate
```

```bash
# Initialize Hardhat (for smart contract development)
npx hardhat init
```

## Environment Variables

```bash
# .env.local (NEVER commit this file)

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx...
SUPABASE_SERVICE_ROLE_KEY=eyJxxx...
DATABASE_URL=postgresql://postgres:[password]@db.xxx.supabase.co:5432/postgres

# Stripe
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxx
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
STRIPE_CONNECT_WEBHOOK_SECRET=whsec_xxx

# DocuSign
DOCUSIGN_INTEGRATION_KEY=xxx
DOCUSIGN_USER_ID=xxx
DOCUSIGN_ACCOUNT_ID=xxx
DOCUSIGN_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"

# KYC Provider (example: Persona)
PERSONA_API_KEY=xxx
PERSONA_ENVIRONMENT=sandbox # or production

# Blockchain
NEXT_PUBLIC_ALCHEMY_API_KEY=xxx # or Infura
NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=xxx
POLYGON_RPC_URL=https://polygon-rpc.com
POLYGON_PRIVATE_KEY=xxx # for contract deployment only, NEVER expose to client

# Email
RESEND_API_KEY=re_xxx

# Monitoring
NEXT_PUBLIC_SENTRY_DSN=https://xxx@xxx.ingest.sentry.io/xxx
SENTRY_AUTH_TOKEN=xxx

# App Config
NEXT_PUBLIC_APP_URL=http://localhost:3000 # or production URL
```

## Development Workflow

```bash
# Start Supabase local development
npx supabase start

# Start Next.js dev server (with Turbopack)
npm run dev

# Run Prisma Studio (database GUI)
npx prisma studio

# Run type checking
npm run type-check

# Run linting
npm run lint

# Build for production
npm run build

# Deploy to Vercel
vercel deploy --prod
```

## Version Pinning Strategy

**Major versions:** Pin major versions to prevent breaking changes (e.g., Next.js 16.x, React 19.x).

**Minor/Patch versions:** Allow automatic updates within major versions (e.g., ^16.0.0 allows 16.x.x but not 17.x.x).

**Lock file:** Always commit package-lock.json to ensure deterministic builds across environments.

**Security updates:** Use `npm audit fix` monthly to patch vulnerabilities.

**LTS Support:**
- Node.js 20 LTS until April 2026
- Next.js 16 receives updates for 12 months (until Oct 2026)
- React 19 is current stable with ongoing support

## Confidence Assessment

| Category | Confidence | Evidence |
|----------|-----------|----------|
| Core Framework (Next.js 16) | HIGH | Official release notes from nextjs.org (Oct 2025) |
| Database (Supabase + Prisma) | HIGH | Official Supabase architecture docs, Prisma-Supabase integration guide |
| Auth (Supabase Auth) | HIGH | Official @supabase/ssr documentation, production case studies |
| API Layer (tRPC v11) | HIGH | Official tRPC documentation for Next.js App Router |
| Blockchain (Polygon PoS + ERC-3643) | HIGH | ERC-3643 v4.1.3 GitHub release, Polygon RWA announcements, Franklin Templeton case study |
| Web3 (Viem + Wagmi) | HIGH | Official Viem documentation, performance benchmarks vs ethers.js |
| Payments (Stripe Connect) | HIGH | Stripe Connect documentation, 2026 crypto integration announcements |
| KYC/AML Providers | MEDIUM | 2026 KYC platform comparisons from multiple sources. Specific provider should be validated against Saudi CMA requirements during implementation. |
| E-Signature (DocuSign) | HIGH | DocuSign Developer Center documentation, REST API reference |

**Overall Stack Confidence:** HIGH

All core technology choices are verified against official documentation (Context7 equivalent) or authoritative sources (official blogs, GitHub releases, established documentation sites).

The only MEDIUM confidence area is KYC/AML provider selection, which is appropriate given the need to validate specific regulatory requirements during the dedicated KYC implementation phase.

## Sources

**Next.js:**
- [Next.js 16 Release Notes](https://nextjs.org/blog/next-16)
- [Upgrading: Version 16 | Next.js](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [Next.js by Vercel - The React Framework](https://nextjs.org/blog)
- [Releases · vercel/next.js](https://github.com/vercel/next.js/releases)

**Supabase:**
- [Architecture | Supabase Docs](https://supabase.com/docs/guides/getting-started/architecture)
- [Multi-Tenant Applications with RLS on Supabase](https://www.antstack.com/blog/multi-tenant-applications-with-rls-on-supabase-postgress/)
- [GitHub - supabase/supavisor: Multi-tenant Postgres connection pooler](https://github.com/supabase/supavisor)
- [Enforcing Row Level Security in Supabase: Multi-Tenant Architecture](https://dev.to/blackie360/-enforcing-row-level-security-in-supabase-a-deep-dive-into-lockins-multi-tenant-architecture-4hd2)

**Prisma:**
- [Supabase | Prisma Documentation](https://www.prisma.io/docs/orm/overview/databases/supabase)
- [Prisma | Works With Supabase](https://supabase.com/partners/integrations/prisma)
- [Supabase vs Prisma: Feature Comparison & Use Cases](https://www.leanware.co/insights/supabase-vs-prisma)

**Authentication:**
- [Use Supabase Auth with Next.js | Supabase Docs](https://supabase.com/docs/guides/auth/quickstarts/nextjs)
- [Clerk vs Supabase Auth vs NextAuth.js: Production Reality](https://medium.com/better-dev-nextjs-react/clerk-vs-supabase-auth-vs-nextauth-js-the-production-reality-nobody-tells-you-a4b8f0993e1b)
- [Top 5 authentication solutions for secure Next.js apps in 2026](https://workos.com/blog/top-authentication-solutions-nextjs-2026)

**tRPC:**
- [tRPC - Move Fast and Break Nothing](https://trpc.io/)
- [Mastering tRPC with React Server Components: The Definitive 2026 Guide](https://dev.to/christadrian/mastering-trpc-with-react-server-components-the-definitive-2026-guide-1i2e)
- [Full-Stack Type Safety in Next.js with tRPC](https://medium.com/@abdiev003/full-stack-type-safety-in-next-js-with-trpc-without-writing-a-single-rest-endpoint-5388efaaed17)

**Blockchain & Security Tokens:**
- [ERC3643 - The Token Standard for RWA Tokenization](https://www.erc3643.org/)
- [GitHub - ERC-3643/ERC-3643](https://github.com/ERC-3643/ERC-3643)
- [What is ERC-3643? | Quicknode Guides](https://www.quicknode.com/guides/real-world-assets/erc-3643)
- [UK Financial makes history as MayaCat becomes world's first exchange-traded ERC-3643 token](https://invezz.com/news/2026/01/15/uk-financial-makes-history-as-mayacat-smcat-becomes-the-worlds-first-exchange-traded-erc-3643-security-token/)
- [Hedera integrates ERC-3643 into Asset Tokenization Studio](https://hedera.com/blog/hedera-integrates-erc-3643-token-standard-into-asset-tokenization-studio/)

**Polygon:**
- [Polygon (POL): A Usage-Driven Bull Case for 2026](https://www.ainvest.com/news/polygon-pol-usage-driven-bull-case-2026-2601/)
- [Polygon zkEVM | Scaling for the Ethereum Virtual Machine](https://polygon.technology/polygon-zkevm)
- [Polygon is moving away from zkEVM scaling solution](https://cryptorank.io/news/feed/c2e0b-polygon-to-sunset-zkevm-bets-future-on-cross-chain-settlement-and-stablecoin-payments)

**Web3 Libraries:**
- [Viem vs. Ethers.js: A Comparison for Web3 Developers](https://metamask.io/news/viem-vs-ethers-js-a-detailed-comparison-for-web3-developers)
- [Why Viem](https://viem.sh/docs/introduction)
- [Ethers vs VIEM | Which Web3 Frontend Library?](https://jamesbachini.com/ethers-vs-viem/)

**Smart Contract Development:**
- [Hardhat vs Foundry](https://metamask.io/news/hardhat-vs-foundry-choosing-the-right-ethereum-development-tool)
- [Smart contract Frameworks - Foundry vs Hardhat](https://chainstack.com/foundry-hardhat-differences-performance/)
- [Integrating with Foundry | Hardhat](https://v2.hardhat.org/hardhat-runner/docs/advanced/hardhat-and-foundry)

**Payments:**
- [Stripe Connect - Multi-Tenant Payments](https://docs.stripe.com/billing/multi-entity-business)
- [The Top Payments Predictions That Will Reshape 2026 | Visa](https://corporate.visa.com/en/sites/visa-perspectives/trends-insights/2026-predictions.html)
- [Stripe to enable crypto payments | Payments Dive](https://www.paymentsdive.com/news/stripe-to-enable-crypto-payments/809214/)
- [What is Stripe Connect 2026 Guide to Marketplace Payments](https://jeecart.com/what-is-stripe-connect/)

**KYC/AML:**
- [Best KYC Software Providers 2026](https://www.idenfy.com/blog/best-kyc-providers/)
- [Top 5 AML Software 2026: Compliancely Comparison Guide](https://compliancely.com/blog/best-aml-software-comparison-guide/)
- [Best AML monitoring solutions leading compliance in 2026](https://fintech.global/2025/12/08/best-aml-monitoring-solutions-leading-compliance-in-2026/)

**DocuSign:**
- [Docusign Developer Center](https://developers.docusign.com/)
- [Request Signatures & Automate Forms | REST API](https://developers.docusign.com/docs/esign-rest-api/)
- [SDKs for eSignature REST API](https://developers.docusign.com/docs/esign-rest-api/sdks/)

**Validation:**
- [Zod | TypeScript-first schema validation](https://zod.dev/)
- [GitHub - colinhacks/zod](https://github.com/colinhacks/zod)
- [Schema validation in TypeScript with Zod](https://blog.logrocket.com/schema-validation-typescript-zod/)
