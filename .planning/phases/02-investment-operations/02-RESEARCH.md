# Phase 2: Investment Operations - Research

**Researched:** 2026-01-26
**Domain:** Investment deal management, data rooms, digital contract signing
**Confidence:** MEDIUM-HIGH

## Summary

This phase implements deal browsing for investment clubs, secure data room access with document tracking, and digital contract signing via DocuSign embedded signing. The research covers four main technical domains: (1) deal/club data modeling with Prisma and multi-tenant RLS, (2) document storage and access tracking with Supabase, (3) PDF watermarking with pdf-lib, and (4) DocuSign embedded signing integration with JWT authentication.

The existing Phase 1 infrastructure (Supabase auth, tRPC, Prisma, MFA, Resend notifications) provides a solid foundation. The primary new integrations are DocuSign for contract signing and pdf-lib for PDF watermarking. The frontend will use the existing Tanstack React Query patterns with tRPC, adding card grid layouts and scroll tracking for contract viewing.

**Primary recommendation:** Use DocuSign Node.js SDK with JWT Grant authentication for server-side embedded signing, pdf-lib for PDF watermarking, Handlebars for contract template variable replacement, and Supabase storage with custom access logging for data rooms.

## Standard Stack

The established libraries/tools for this domain:

### Core (New for Phase 2)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| docusign-esign | ^7.0.0 | DocuSign eSignature API SDK | Official SDK, JWT auth support, embedded signing |
| pdf-lib | ^1.17.1 | PDF manipulation/watermarking | Pure JS, no native deps, works in Node.js and browser |
| handlebars | ^4.7.8 | Contract template rendering | Industry standard templating, simple variable replacement |
| @react-pdf-viewer/core | ^3.12.0 | PDF viewer in React | Feature-rich, supports zoom/rotate, Next.js compatible |
| react-scroll-percentage | ^4.3.2 | Scroll tracking | IntersectionObserver-based, lightweight |

### Supporting (Existing from Phase 1)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @tanstack/react-query | ^5.90.20 | Data fetching/caching | All API calls, infinite scroll |
| @trpc/react-query | ^11.8.1 | Type-safe API client | All tRPC procedure calls |
| resend | ^4.8.0 | Email notifications | Manager countersign alerts, contract delivery |
| date-fns | ^4.1.0 | Date formatting | Deal timelines, document timestamps |
| zod | ^4.3.6 | Schema validation | All input validation |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| DocuSign | HelloSign/Dropbox Sign | DocuSign has better enterprise features, more common in finance |
| pdf-lib | pdfkit | pdfkit better for generation, pdf-lib better for modification |
| Handlebars | EJS/Mustache | Handlebars has better helpers, cleaner syntax for legal docs |
| @react-pdf-viewer | react-pdf | react-pdf-viewer has built-in toolbar, better UX out of box |

**Installation:**
```bash
pnpm add docusign-esign pdf-lib handlebars @react-pdf-viewer/core @react-pdf-viewer/default-layout react-scroll-percentage
pnpm add -D @types/handlebars
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── lib/
│   ├── docusign/
│   │   ├── client.ts          # DocuSign API client setup with JWT
│   │   ├── envelope.ts        # Envelope creation utilities
│   │   ├── embedded.ts        # Embedded signing URL generation
│   │   ├── webhook.ts         # Connect webhook handler
│   │   └── types.ts           # DocuSign type definitions
│   ├── documents/
│   │   ├── watermark.ts       # PDF watermarking with pdf-lib
│   │   ├── templates.ts       # Handlebars contract templates
│   │   ├── access-log.ts      # Document access tracking
│   │   └── types.ts           # Document type definitions
│   └── deals/
│       ├── types.ts           # Deal/Club type definitions
│       └── filters.ts         # Deal filtering utilities
├── server/trpc/routers/
│   ├── deals.ts               # Deal browsing procedures
│   ├── clubs.ts               # Club management procedures
│   ├── dataroom.ts            # Data room access procedures
│   └── contracts.ts           # Contract signing procedures
├── app/
│   ├── (dashboard)/
│   │   ├── deals/
│   │   │   ├── page.tsx       # Deal browsing grid
│   │   │   └── [id]/
│   │   │       ├── page.tsx   # Deal details
│   │   │       ├── documents/ # Data room
│   │   │       └── invest/    # Contract signing flow
│   │   └── watchlist/         # Saved deals
│   └── (admin)/
│       └── deals/
│           ├── page.tsx       # Deal management list
│           ├── new/           # Deal creation wizard
│           └── [id]/edit/     # Deal editing
└── components/
    ├── deals/
    │   ├── DealCard.tsx       # Deal card component
    │   ├── DealGrid.tsx       # Grid with filters
    │   ├── DealFilters.tsx    # Filter controls
    │   └── FundingProgress.tsx # Funding badge/bar
    ├── documents/
    │   ├── DocumentList.tsx   # Data room document list
    │   ├── PDFViewer.tsx      # PDF preview component
    │   └── WatermarkBadge.tsx # Visual watermark indicator
    └── contracts/
        ├── ContractViewer.tsx  # HTML contract with scroll tracking
        ├── SigningModal.tsx    # DocuSign iframe modal
        └── MFAVerification.tsx # Pre-sign MFA step
```

### Pattern 1: Deal Filtering with tRPC Infinite Query
**What:** Cursor-based pagination with client-side filtering
**When to use:** Deal browsing page with filters and infinite scroll
**Example:**
```typescript
// Source: tRPC docs + React Query infinite queries
// Router: src/server/trpc/routers/deals.ts
export const dealsRouter = router({
  list: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(50).default(12),
      cursor: z.string().uuid().optional(),
      filters: z.object({
        sector: z.string().optional(),
        minInvestment: z.number().optional(),
        status: z.enum(['open', 'closing_soon', 'closed', 'funded']).optional(),
        dealType: z.enum(['pooled', 'direct']).optional(),
      }).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const { limit, cursor, filters } = input;

      const deals = await ctx.prisma.deal.findMany({
        where: {
          tenantId: ctx.user.tenantId,
          deletedAt: null,
          ...(filters?.sector && { sector: filters.sector }),
          ...(filters?.minInvestment && { minimumInvestment: { lte: filters.minInvestment } }),
          ...(filters?.status && { status: filters.status }),
          ...(filters?.dealType && { dealType: filters.dealType }),
        },
        take: limit + 1,
        cursor: cursor ? { id: cursor } : undefined,
        orderBy: { createdAt: 'desc' },
        include: {
          club: { select: { name: true, slug: true } },
          _count: { select: { investments: true } },
        },
      });

      let nextCursor: string | undefined = undefined;
      if (deals.length > limit) {
        const nextItem = deals.pop();
        nextCursor = nextItem!.id;
      }

      return { deals, nextCursor };
    }),
});

// Client: src/app/(dashboard)/deals/page.tsx
const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
  trpc.deals.list.useInfiniteQuery(
    { limit: 12, filters },
    { getNextPageParam: (lastPage) => lastPage.nextCursor }
  );
```

### Pattern 2: DocuSign Embedded Signing Flow
**What:** Server-side envelope creation with client-side embedded signing
**When to use:** Contract signing within the app
**Example:**
```typescript
// Source: DocuSign Node.js SDK + official examples
// src/lib/docusign/embedded.ts
import docusign from 'docusign-esign';

export async function createEmbeddedSigningUrl(params: {
  envelopeId: string;
  signerEmail: string;
  signerName: string;
  clientUserId: string;
  returnUrl: string;
}): Promise<string> {
  const apiClient = await getDocuSignClient(); // JWT authenticated
  const envelopesApi = new docusign.EnvelopesApi(apiClient);

  const viewRequest = new docusign.RecipientViewRequest();
  viewRequest.returnUrl = params.returnUrl;
  viewRequest.authenticationMethod = 'none'; // We do MFA before this
  viewRequest.email = params.signerEmail;
  viewRequest.userName = params.signerName;
  viewRequest.clientUserId = params.clientUserId;
  viewRequest.recipientId = '1';

  // For iframe embedding (focused view)
  viewRequest.frameAncestors = [
    process.env.NEXT_PUBLIC_APP_URL!,
    'https://apps.docusign.com',
  ];
  viewRequest.messageOrigins = [
    process.env.NEXT_PUBLIC_APP_URL!,
  ];

  const result = await envelopesApi.createRecipientView(
    process.env.DOCUSIGN_ACCOUNT_ID!,
    params.envelopeId,
    { recipientViewRequest: viewRequest }
  );

  return result.url!;
}
```

### Pattern 3: Document Access Tracking
**What:** Log all document views/downloads with metadata
**When to use:** Data room access for compliance
**Example:**
```typescript
// Source: Supabase storage + custom logging
// src/lib/documents/access-log.ts
export async function logDocumentAccess(params: {
  documentId: string;
  dealId: string;
  userId: string;
  tenantId: string;
  action: 'view' | 'download';
  ipAddress: string;
  userAgent: string;
}): Promise<void> {
  await prisma.documentAccessLog.create({
    data: {
      documentId: params.documentId,
      dealId: params.dealId,
      userId: params.userId,
      tenantId: params.tenantId,
      action: params.action,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      accessedAt: new Date(),
    },
  });
}

// src/server/trpc/routers/dataroom.ts
export const dataroomRouter = router({
  getSignedUrl: protectedProcedure
    .input(z.object({ documentId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      // Verify KYC status
      const kycApproved = await verifyKYCStatus(ctx.user.id);
      if (!kycApproved) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'KYC required' });
      }

      // Log access
      await logDocumentAccess({
        documentId: input.documentId,
        dealId: document.dealId,
        userId: ctx.user.id,
        tenantId: ctx.user.tenantId,
        action: 'view',
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      // Generate signed URL with watermark
      const watermarkedUrl = await getWatermarkedDocumentUrl(
        input.documentId,
        ctx.user.id,
        document.deal.name
      );

      return { url: watermarkedUrl, expiresIn: 3600 };
    }),
});
```

### Pattern 4: PDF Watermarking
**What:** Add confidential watermark to PDFs on-demand
**When to use:** Data room document viewing/downloading
**Example:**
```typescript
// Source: pdf-lib documentation
// src/lib/documents/watermark.ts
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';

export async function addWatermark(
  pdfBytes: Uint8Array,
  watermarkText: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();

  for (const page of pages) {
    const { width, height } = page.getSize();
    const fontSize = 48;
    const textWidth = font.widthOfTextAtSize(watermarkText, fontSize);

    // Diagonal watermark across center
    page.drawText(watermarkText, {
      x: (width - textWidth) / 2,
      y: height / 2,
      size: fontSize,
      font,
      color: rgb(0.75, 0.75, 0.75), // Light gray
      opacity: 0.3,
      rotate: degrees(-45),
    });

    // Footer watermark
    page.drawText(watermarkText, {
      x: 20,
      y: 20,
      size: 10,
      font,
      color: rgb(0.5, 0.5, 0.5),
      opacity: 0.5,
    });
  }

  return pdfDoc.save();
}
```

### Pattern 5: Contract Template Rendering
**What:** Generate personalized HTML contracts from Handlebars templates
**When to use:** Subscription agreement generation
**Example:**
```typescript
// Source: Handlebars documentation
// src/lib/documents/templates.ts
import Handlebars from 'handlebars';

const subscriptionTemplate = Handlebars.compile(`
<div class="contract">
  <h1>Subscription Agreement</h1>
  <p>This Subscription Agreement ("Agreement") is entered into as of {{formatDate signatureDate}}...</p>

  <h2>1. PARTIES</h2>
  <p><strong>Investor:</strong> {{investor.fullName}}, {{investor.address}}</p>
  <p><strong>Investment Club:</strong> {{club.name}}</p>

  <h2>2. INVESTMENT DETAILS</h2>
  <p><strong>Deal:</strong> {{deal.name}}</p>
  <p><strong>Investment Amount:</strong> {{formatCurrency amount}}</p>
  <p><strong>Unit Price:</strong> {{formatCurrency deal.unitPrice}}</p>
  <p><strong>Units Subscribed:</strong> {{units}}</p>

  <!-- ... more sections ... -->

  <div class="signature-block">
    <p>By signing below, the Investor acknowledges and agrees to the terms above.</p>
    <p><strong>Investor Signature:</strong> ________________________</p>
    <p><strong>Date:</strong> {{formatDate signatureDate}}</p>
  </div>
</div>
`);

// Register helpers
Handlebars.registerHelper('formatDate', (date: Date) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'long' }).format(date)
);
Handlebars.registerHelper('formatCurrency', (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
);

export function generateSubscriptionAgreement(data: SubscriptionData): string {
  return subscriptionTemplate(data);
}
```

### Anti-Patterns to Avoid
- **Storing DocuSign credentials client-side:** All DocuSign API calls must be server-side via tRPC
- **Skipping access logging:** Every document view/download MUST be logged for compliance
- **Client-side PDF watermarking:** Watermarks can be bypassed; do it server-side before serving
- **Hardcoded contract text:** Use versioned templates stored in database, not code
- **Polling for DocuSign status:** Use webhooks (DocuSign Connect) for envelope status updates

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| E-signature capture | Canvas drawing + timestamp | DocuSign embedded signing | Legal compliance, audit trail, court-admissible |
| PDF watermarking | ImageMagick/Canvas overlay | pdf-lib | Native PDF modification, preserves text selection |
| Contract templates | String concatenation | Handlebars | Proper escaping, conditionals, loops, maintainability |
| Scroll tracking | Manual scroll listeners | react-scroll-percentage | Handles edge cases, IntersectionObserver performance |
| Infinite scroll | Manual pagination state | useInfiniteQuery | Handles caching, refetching, deduplication |
| Document access logs | Console logs | Database audit table | Compliance requires queryable, immutable records |

**Key insight:** Investment platforms have regulatory requirements (FCA, SEC). Using established solutions (DocuSign, proper audit logging) provides legal defensibility that custom solutions cannot match.

## Common Pitfalls

### Pitfall 1: DocuSign Envelope Creation Without clientUserId
**What goes wrong:** Signer receives email instead of embedded signing
**Why it happens:** clientUserId is required to enable embedded signing
**How to avoid:** Always set clientUserId when creating embedded recipients
**Warning signs:** DocuSign sends unexpected emails to signers

### Pitfall 2: Missing frameAncestors in Recipient View
**What goes wrong:** iframe refuses to load DocuSign signing ceremony
**Why it happens:** Browser blocks iframe without proper CSP headers
**How to avoid:** Include your domain AND DocuSign domain in frameAncestors
**Warning signs:** Console errors about X-Frame-Options or CSP

### Pitfall 3: KYC Gate Bypass via Direct URL
**What goes wrong:** Non-KYC users access deal details by guessing URLs
**Why it happens:** Only UI blur applied, no server-side check
**How to avoid:** tRPC middleware checks KYC status before returning sensitive data
**Warning signs:** Deal details accessible without KYC in network tab

### Pitfall 4: PDF Watermark on Download Only
**What goes wrong:** Users screenshot un-watermarked preview
**Why it happens:** Watermark only applied to download, not preview
**How to avoid:** Watermark ALL PDFs before serving, including preview URLs
**Warning signs:** Clean PDFs visible in browser dev tools network tab

### Pitfall 5: Scroll Tracking Without Minimum Time
**What goes wrong:** Users scroll to bottom instantly without reading
**Why it happens:** Only tracking scroll position, not time spent
**How to avoid:** Combine scroll completion with minimum time threshold (e.g., 60 seconds)
**Warning signs:** Contracts "read" in under 10 seconds

### Pitfall 6: DocuSign Webhook Without Idempotency
**What goes wrong:** Duplicate contract records when DocuSign retries webhook
**Why it happens:** Webhook handler processes same event multiple times
**How to avoid:** Store envelope ID + event type, check before processing
**Warning signs:** Multiple "contract signed" emails, duplicate database rows

### Pitfall 7: Multi-Tenant Deal Leakage
**What goes wrong:** Users see deals from other investment clubs
**Why it happens:** Missing tenantId filter in queries
**How to avoid:** All Prisma queries MUST include tenantId from user context
**Warning signs:** Deal counts don't match admin dashboard

## Code Examples

Verified patterns from official sources:

### Prisma Schema for Deals and Documents
```prisma
// Source: Prisma docs + multi-tenant best practices
enum DealStatus {
  draft
  review
  open
  closing_soon
  closed
  funded
}

enum DealType {
  pooled
  direct
}

model InvestmentClub {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid
  name        String
  slug        String   @unique
  description String?
  feeStructure Json?   @map("fee_structure")
  trackRecord  Json?   @map("track_record")
  managerId   String   @map("manager_id") @db.Uuid
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")
  deletedAt   DateTime? @map("deleted_at")

  deals       Deal[]
  manager     User     @relation(fields: [managerId], references: [id])
  tenant      Tenant   @relation(fields: [tenantId], references: [id])

  @@index([tenantId, slug])
  @@map("investment_clubs")
}

model Deal {
  id                String     @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String     @map("tenant_id") @db.Uuid
  clubId            String     @map("club_id") @db.Uuid
  name              String
  description       String?
  thesis            String?
  sector            String
  status            DealStatus @default(draft)
  dealType          DealType   @map("deal_type")
  minimumInvestment Decimal    @map("minimum_investment") @db.Decimal(15, 2)
  targetAmount      Decimal    @map("target_amount") @db.Decimal(15, 2)
  raisedAmount      Decimal    @default(0) @map("raised_amount") @db.Decimal(15, 2)
  unitPrice         Decimal    @map("unit_price") @db.Decimal(15, 2)
  terms             Json?
  risks             String[]
  closingDate       DateTime?  @map("closing_date")
  createdAt         DateTime   @default(now()) @map("created_at")
  updatedAt         DateTime   @updatedAt @map("updated_at")
  deletedAt         DateTime?  @map("deleted_at")

  club              InvestmentClub @relation(fields: [clubId], references: [id])
  tenant            Tenant         @relation(fields: [tenantId], references: [id])
  documents         DealDocument[]
  investments       Investment[]
  contracts         Contract[]
  watchlist         Watchlist[]

  @@index([tenantId, status])
  @@index([clubId])
  @@index([sector])
  @@map("deals")
}

model DealDocument {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  dealId       String   @map("deal_id") @db.Uuid
  tenantId     String   @map("tenant_id") @db.Uuid
  name         String
  fileName     String   @map("file_name")
  fileSize     Int      @map("file_size")
  mimeType     String   @map("mime_type")
  storagePath  String   @map("storage_path")
  documentTag  String   @map("document_tag") // Legal, Financials, Due Diligence, Marketing
  uploadedBy   String   @map("uploaded_by") @db.Uuid
  createdAt    DateTime @default(now()) @map("created_at")

  deal         Deal     @relation(fields: [dealId], references: [id])
  tenant       Tenant   @relation(fields: [tenantId], references: [id])
  accessLogs   DocumentAccessLog[]

  @@index([dealId, documentTag])
  @@map("deal_documents")
}

model DocumentAccessLog {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  documentId  String   @map("document_id") @db.Uuid
  userId      String   @map("user_id") @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid
  action      String   // view, download
  ipAddress   String?  @map("ip_address")
  userAgent   String?  @map("user_agent")
  accessedAt  DateTime @default(now()) @map("accessed_at")

  document    DealDocument @relation(fields: [documentId], references: [id])
  user        User         @relation(fields: [userId], references: [id])
  tenant      Tenant       @relation(fields: [tenantId], references: [id])

  @@index([documentId, accessedAt])
  @@index([userId])
  @@map("document_access_logs")
}

model Contract {
  id               String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  dealId           String   @map("deal_id") @db.Uuid
  investorId       String   @map("investor_id") @db.Uuid
  tenantId         String   @map("tenant_id") @db.Uuid
  templateId       String   @map("template_id") @db.Uuid
  templateVersion  Int      @map("template_version")
  amount           Decimal  @db.Decimal(15, 2)
  units            Int

  // DocuSign tracking
  docusignEnvelopeId String?  @map("docusign_envelope_id")

  // Signature capture
  investorSignedAt   DateTime? @map("investor_signed_at")
  investorIp         String?   @map("investor_ip")
  investorUserAgent  String?   @map("investor_user_agent")
  managerSignedAt    DateTime? @map("manager_signed_at")
  managerIp          String?   @map("manager_ip")
  managerUserAgent   String?   @map("manager_user_agent")

  // Document storage
  signedDocumentPath String?  @map("signed_document_path")

  status           String    @default("draft") // draft, pending_investor, pending_manager, completed
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  deal             Deal      @relation(fields: [dealId], references: [id])
  investor         User      @relation(fields: [investorId], references: [id])
  template         ContractTemplate @relation(fields: [templateId], references: [id])
  tenant           Tenant    @relation(fields: [tenantId], references: [id])

  @@index([dealId, investorId])
  @@index([docusignEnvelopeId])
  @@map("contracts")
}

model ContractTemplate {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid
  name        String
  version     Int      @default(1)
  content     String   // Handlebars template HTML
  isActive    Boolean  @default(true) @map("is_active")
  createdBy   String   @map("created_by") @db.Uuid
  createdAt   DateTime @default(now()) @map("created_at")

  contracts   Contract[]
  tenant      Tenant   @relation(fields: [tenantId], references: [id])

  @@unique([tenantId, name, version])
  @@map("contract_templates")
}

model Watchlist {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId    String   @map("user_id") @db.Uuid
  dealId    String   @map("deal_id") @db.Uuid
  tenantId  String   @map("tenant_id") @db.Uuid
  createdAt DateTime @default(now()) @map("created_at")

  user      User     @relation(fields: [userId], references: [id])
  deal      Deal     @relation(fields: [dealId], references: [id])
  tenant    Tenant   @relation(fields: [tenantId], references: [id])

  @@unique([userId, dealId])
  @@map("watchlist")
}
```

### DocuSign JWT Authentication Setup
```typescript
// Source: DocuSign Node.js SDK auth documentation
// src/lib/docusign/client.ts
import docusign from 'docusign-esign';

let cachedToken: { token: string; expiresAt: Date } | null = null;

export async function getDocuSignClient(): Promise<docusign.ApiClient> {
  const apiClient = new docusign.ApiClient();
  apiClient.setBasePath(process.env.DOCUSIGN_BASE_PATH!);

  // Check if we have a valid cached token
  if (cachedToken && cachedToken.expiresAt > new Date()) {
    apiClient.addDefaultHeader('Authorization', `Bearer ${cachedToken.token}`);
    return apiClient;
  }

  // Request new JWT token
  const privateKey = Buffer.from(process.env.DOCUSIGN_PRIVATE_KEY!, 'base64');

  const results = await apiClient.requestJWTUserToken(
    process.env.DOCUSIGN_INTEGRATION_KEY!,
    process.env.DOCUSIGN_USER_ID!,
    ['signature'],
    privateKey,
    3600 // 1 hour expiry
  );

  const token = results.body.access_token;
  const expiresIn = results.body.expires_in;

  // Cache token (with 10 min buffer)
  cachedToken = {
    token,
    expiresAt: new Date(Date.now() + (expiresIn - 600) * 1000),
  };

  apiClient.addDefaultHeader('Authorization', `Bearer ${token}`);
  return apiClient;
}
```

### Scroll Tracking with Minimum Time
```typescript
// Source: react-scroll-percentage + custom timer logic
// src/components/contracts/ContractViewer.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { useScrollPercentage } from 'react-scroll-percentage';

interface ContractViewerProps {
  htmlContent: string;
  minimumReadTimeSeconds: number;
  onReadComplete: () => void;
}

export function ContractViewer({
  htmlContent,
  minimumReadTimeSeconds,
  onReadComplete,
}: ContractViewerProps) {
  const [ref, percentage] = useScrollPercentage();
  const [timeSpent, setTimeSpent] = useState(0);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [canSign, setCanSign] = useState(false);

  // Track time spent
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeSpent((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Track scroll completion (95% threshold for bottom)
  useEffect(() => {
    if (percentage >= 0.95 && !hasScrolledToBottom) {
      setHasScrolledToBottom(true);
    }
  }, [percentage, hasScrolledToBottom]);

  // Enable signing when both conditions met
  useEffect(() => {
    if (hasScrolledToBottom && timeSpent >= minimumReadTimeSeconds) {
      setCanSign(true);
      onReadComplete();
    }
  }, [hasScrolledToBottom, timeSpent, minimumReadTimeSeconds, onReadComplete]);

  return (
    <div className="relative">
      <div
        ref={ref as React.RefObject<HTMLDivElement>}
        className="h-[600px] overflow-y-auto border rounded-lg p-6 bg-white"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />

      <div className="sticky bottom-0 bg-slate-100 p-4 border-t">
        <div className="flex items-center justify-between">
          <div className="text-sm text-slate-600">
            {!hasScrolledToBottom && (
              <span>Scroll to read entire contract ({Math.round(percentage * 100)}%)</span>
            )}
            {hasScrolledToBottom && timeSpent < minimumReadTimeSeconds && (
              <span>Please review for {minimumReadTimeSeconds - timeSpent} more seconds</span>
            )}
            {canSign && <span className="text-green-600">Ready to sign</span>}
          </div>

          <button
            disabled={!canSign}
            className={`px-6 py-2 rounded-lg font-medium ${
              canSign
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-slate-300 text-slate-500 cursor-not-allowed'
            }`}
          >
            Continue to Sign
          </button>
        </div>
      </div>
    </div>
  );
}
```

### KYC Gate Middleware
```typescript
// Source: Existing Phase 1 patterns + tRPC middleware
// src/server/trpc/middleware/kycGate.ts
import { TRPCError } from '@trpc/server';
import { middleware } from '../trpc';

export const requireKYCApproved = middleware(async ({ ctx, next }) => {
  const latestKYC = await ctx.prisma.kYCSubmission.findFirst({
    where: {
      userId: ctx.user.id,
      tenantId: ctx.user.tenantId,
      status: 'approved',
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!latestKYC) {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'KYC approval required to access this resource',
    });
  }

  return next({
    ctx: {
      ...ctx,
      kycSubmission: latestKYC,
    },
  });
});

// Usage in router:
export const dealsRouter = router({
  getFullDetails: protectedProcedure
    .use(requireKYCApproved)
    .input(z.object({ dealId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      // Only KYC-approved users reach here
      return ctx.prisma.deal.findUnique({
        where: { id: input.dealId, tenantId: ctx.user.tenantId },
        include: { documents: true, club: true },
      });
    }),
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Separate PDF viewer packages | @react-pdf-viewer with built-in toolbar | 2024 | Better UX, fewer dependencies |
| DocuSign redirect flow | DocuSign.js embedded iframe | 2023 | Users stay in-app, better conversion |
| Manual scroll event listeners | IntersectionObserver-based tracking | 2022 | Better performance, more reliable |
| XML webhooks | JSON webhooks with HMAC verification | 2024 | Easier parsing, better security |
| Manual JWT token management | SDK built-in token caching | 2024 | Less boilerplate, fewer bugs |

**Deprecated/outdated:**
- DocuSign Legacy Header Authentication: Deprecated, use OAuth 2.0 (JWT Grant)
- react-pdf without worker: Now requires explicit worker configuration in Next.js
- Plain iframe DocuSign embedding: Use DocuSign.js for proper event handling

## Open Questions

Things that couldn't be fully resolved:

1. **DocuSign IDV (Identity Verification) in iframe**
   - What we know: IDV features may not work within iframes
   - What's unclear: Whether our embedded flow will need IDV or if MFA is sufficient
   - Recommendation: Test without IDV first since we have our own MFA; add later if required

2. **PDF Watermark on Large Documents**
   - What we know: pdf-lib processes entire PDF in memory
   - What's unclear: Performance impact on 50+ page documents
   - Recommendation: Implement streaming for large docs; set 20MB size limit initially

3. **DocuSign Connect Webhook Reliability**
   - What we know: DocuSign retries failed webhooks
   - What's unclear: Exact retry schedule and maximum attempts
   - Recommendation: Implement idempotency keys and manual status polling as fallback

4. **Contract Template Legal Review**
   - What we know: Template structure is technical
   - What's unclear: Whether legal has reviewed template format
   - Recommendation: Flag for legal review before production; use placeholder text initially

## Sources

### Primary (HIGH confidence)
- [DocuSign Node.js SDK GitHub](https://github.com/docusign/docusign-esign-node-client) - SDK setup and authentication
- [pdf-lib GitHub](https://github.com/Hopding/pdf-lib) - PDF manipulation API
- [tRPC useInfiniteQuery docs](https://trpc.io/docs/client/react/useInfiniteQuery) - Infinite scroll pattern
- [Supabase Row Level Security docs](https://supabase.com/docs/guides/database/postgres/row-level-security) - RLS policies

### Secondary (MEDIUM confidence)
- [DocuSign createRecipientView reference](https://developers.docusign.com/docs/esign-rest-api/reference/envelopes/envelopeviews/createrecipient/) - Embedded signing parameters
- [DocuSign Connect webhooks](https://developers.docusign.com/platform/webhooks/connect/) - Webhook event handling
- [Handlebars documentation](https://handlebarsjs.com/guide/) - Template syntax and helpers
- [react-scroll-percentage npm](https://www.npmjs.com/package/react-scroll-percentage) - Scroll tracking API

### Tertiary (LOW confidence - needs validation)
- DocuSign focused view iframe security settings may require account-level configuration
- Large PDF watermarking performance benchmarks not verified with real documents
- Contract template versioning patterns inferred from general best practices

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Libraries well-documented and widely used
- Architecture: MEDIUM-HIGH - Patterns based on official docs and existing codebase
- DocuSign integration: MEDIUM - Core flow verified, some edge cases unclear
- Pitfalls: MEDIUM - Based on community reports and official docs

**Research date:** 2026-01-26
**Valid until:** 2026-02-26 (30 days - DocuSign API stable, libraries mature)
