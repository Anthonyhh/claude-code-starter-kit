# Phase 2: Investment Operations - Context

**Gathered:** 2026-01-26
**Status:** Ready for planning

<domain>
## Phase Boundary

KYC-approved users can discover deals, view data rooms, and execute digital subscription agreements. This phase delivers deal browsing, data room access, and contract signing. Payment processing is Phase 3.

</domain>

<decisions>
## Implementation Decisions

### Deal Browsing Experience

**Layout & Display:**
- Card grid layout for clubs and deals (not list view)
- Standard card content: deal name, club name, sector tag, brief description (2 lines), minimum investment, status badge, funding badge
- Colored status badges: Green=open, Yellow=closing soon, Gray=closed, Blue=funded
- Percentage badge for funding progress (e.g., "42% funded")
- Show investor count alongside funding ("12 investors")

**Filtering & Organization:**
- Basic filters: sector, minimum investment, status (open/closing/funded)
- Separate sections on browse page for Pooled Funds vs Direct Deals (hybrid model)
- Watchlist feature: heart/bookmark icon to save deals for later

**Club Information:**
- Show detailed track record: full list of past deals with outcomes and timelines

**KYC Gate:**
- Non-KYC users see blurred preview with "Complete KYC to view" overlay
- Basic card info visible, but detail page content blurred

**Funding Behavior:**
- Allow oversubscription: deals stay open past 100%, show "105% funded"
- Admin manually closes deals regardless of percentage

### Data Room Presentation

**Organization:**
- Flat list with tags (not folders): all documents in one list
- Filterable by document type tag (Legal, Financials, Due Diligence, Marketing)

**Viewing:**
- Preview first: in-browser PDF viewer opens by default
- Download button available as secondary action

**Tracking & Security:**
- Full access tracking: log who viewed/downloaded what document, when, from where
- Watermark with "CONFIDENTIAL - [Deal Name]" on viewed/downloaded documents

### Contract Signing Flow

**Contract Presentation:**
- HTML rendering (not PDF) for better mobile reading experience
- Contract converted to styled HTML for in-app viewing

**Scroll Tracking:**
- Required scroll: user must scroll to bottom before sign button enables
- Include timer to ensure minimum review time

**DocuSign Integration:**
- Embedded signing: DocuSign iframe in-app, user never leaves platform
- IP, timestamp, user-agent captured on signature

**MFA Before Signing:**
- TOTP or SMS: user choice between authenticator code or SMS verification

### Admin Deal Management

**Deal Creation:**
- Wizard flow: Basic Info → Terms → Documents → Review → Publish
- Step-by-step guided process

**Template Versioning:**
- Manual versions: admin explicitly creates "New Version" when ready
- Full version history maintained

**Status Workflow (6 states):**
- Draft → Review → Open → Closing Soon → Closed → Funded
- Admin controls transitions between states

**Permissions:**
- Club managers have full deal control for their clubs
- Can edit deals, upload documents, countersign contracts
- Cannot approve KYC or access other clubs' data

### Claude's Discretion

- Deal details page structure (tabs vs single scroll)
- Exact loading skeleton designs
- Error state handling
- Specific UI spacing and typography
- PDF watermark positioning and opacity

</decisions>

<specifics>
## Specific Ideas

- Deals should feel scannable like modern fintech apps (clean cards, clear hierarchy)
- Track record display important for trust building
- Embedded DocuSign keeps professional experience vs email redirect
- HTML contract rendering specifically for mobile-first experience

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-investment-operations*
*Context gathered: 2026-01-26*
