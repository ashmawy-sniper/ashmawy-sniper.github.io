# SNIPER ERP · Version 3.14
**Precision in Every Print.**  
Advertising & Printing Solutions.

Arabic RTL, mobile-first operational ERP for an advertising and printing business.

**Current release: v3.14 (17 December 2026).** Offline-first expansion adds a durable IndexedDB outbox for order-status changes. Status edits are applied locally while offline, visibly marked as pending, and automatically synchronized when the device reconnects. The synchronizer checks the current server status before writing; if another device changed the same order, it preserves both versions and marks a conflict instead of overwriting newer server data. Non-status transactions (invoice/payment, inventory, production, customer/order creation and file uploads) remain local drafts while offline and require explicit submission after reconnecting; they are not silently replayed. Fixes the order-status save workflow in both the main Orders page and quick-workspace cards. Status updates now use one shared validated RPC path, update local state after the server acknowledges the change, attempt a server read-back, and show persistent errors inside the modal. The Save button is disabled during submission and offline attempts are explicitly blocked with a clear explanation. Fixes per-page offline navigation: each navigated HTML page is cached under its own request URL and served from that exact cache entry when offline, so opening `guide.html` no longer replaces or falls back to the main app shell. Adds the Arabic interactive 23-page user catalogue at `guide.html`, a SANAD DIGITAL brand mark, an in-app sidebar/top-bar entry point, and pre-caches the catalogue and logo for offline viewing. Offline use remains limited to cached app/data and locally saved drafts; official writes and financial/inventory actions require an active connection. Adds an IndexedDB offline cache for authenticated Supabase REST reads, separated by user and exact query; stale cached results are used only when the network is unavailable or the API returns a server error. The PWA shell and bundled Supabase ESM module are pre-cached by the service worker. Modal inputs are auto-saved as local drafts and can be restored after reconnecting; drafts remain until a successful online save. The Sync Now action revalidates the active screen and updates the service worker without clearing local drafts. Offline writes are not automatically replayed: transactional RPCs and financial/stock actions require a live connection to avoid duplicate or partially applied accounting/stock changes. Invoice cancellation now atomically reverses the invoice journal and every linked receipt journal, marks receipts reversed without deleting their evidence, restores customer/cash/bank balances, and reopens the linked order. Finance screens show cancelled invoices and reversed receipts in the audit history. A receipt reversal is an accounting refund and must correspond to an actual refund or a mistaken receipt. Visual refresh inspired by modern self-service apps; improved layout and KPI cards; corrected open-order counts; customer edit/safe-delete actions; explicit WhatsApp PDF actions; invoice voiding preserves its accounting audit trail. Replaces the viewport-sensitive html2pdf wrapper with isolated iframe + direct html2canvas/jsPDF rendering. Adds safeguards against empty PDFs and supports A4 multi-page output. Pages deployment now uses GitHub's standard artifact name with upload-pages-artifact@v4 and deploy-pages@v4. Fixes PDF horizontal offset by pinning the render root at x=0, using a 794×1123 A4 viewport, and separating fixed PDF rules from responsive preview rules. Replaces the fixed-width invoice preview with a responsive screen layout (compact item cards on narrow displays) while preserving a separate fixed-width A4 PDF export. Rebuilds the invoice to exact A4 width and removes the flex-based capture wrapper that could shrink it in a narrow browser pane. Fixes invoice A4 layout alignment and adds attachment upload to payment collection, linked to the customer, invoice and payment. Adds a simple branded invoice, invoice viewer, editable presentation text, and WhatsApp PDF action. Adds modern invoice PDF export and WhatsApp file sharing, private customer document storage, and wallet / InstaPay / bank transfer receipt archiving.

## Live application
https://ashmawy-sniper.github.io/

## Implemented modules
- Authentication, owner bootstrap, team membership, role permissions and branch-scoped access.
- Customers, suppliers, materials, services and machine catalogues.
- Orders with line items, quotations and workflow statuses.
- Service cost recipes with material, machine, labor, overhead, outsourcing and other components.
- Cost estimation by square meter, piece, linear meter, hour or fixed basis, including waste, setup fees and cost-plus markup.
- Per-order-item estimated versus actual cost lines; actual material consumption posts stock issues and respects reservations.
- Inventory ledger, reservations, issue/release and inter-branch transfers.
- Supplier purchase bills with goods receipt, supplier balances and supplier payments.
- Production jobs with actual hours, ink usage, labor and other costs.
- Artwork proof versions, approval/rejection and private file uploads.
- Delivery documents and delivery line items.
- Customer invoices, partial/full receipts and automatic journal posting.
- Chart of accounts, manual journals, posting, reversal, trial balance and P&L.
- Operational dashboard, reports and audit log.

## Pricing and costing setup
1. Enter actual material units and purchase costs for each branch.
2. Enter machine hourly costs and configure each service's pricing basis, markup, waste and setup fee.
3. Add a cost recipe to each service and define its component consumption rates.
4. Link each order item to a service, enter quantity and dimensions, then run **حساب التكلفة**.
5. Record actual consumption/hours from **تفاصيل التكلفة** after production.

Read the detailed Arabic guide: [docs/print-costing-guide.md](docs/print-costing-guide.md).

The price suggestion uses a **markup on cost**, not a gross-margin percentage. The material estimate uses a weighted average of positive inbound movement costs for the selected branch. It does not guess missing purchase costs.

## Security and data
- PostgreSQL tenant isolation with RLS on all 30 public application tables.
- Role-specific database policies and transactional RPCs for stock, reservations, costing and finance operations.
- Public client uses only the Supabase publishable key.
- Artwork files are stored in a private bucket with membership/branch-scoped storage policies and expiring signed preview links.
- No demo customer, supplier, material, service recipe, order, inventory, invoice or journal data is seeded.

## Initial setup
1. Sign in with the verified owner account already provisioned in Supabase.
2. Add real customers, suppliers, materials, services, machines and team members.
3. Record opening stock using real quantities and values for each branch.
4. Configure actual service recipes, consumption rates, markup, tax treatment and branch procedures.
5. Verify opening financial balances with the company's accountant.

Employees first create and verify their own accounts, then the owner/admin assigns their organization role and branch.

Never put a Supabase secret or `service_role` key in this browser application. The owner password should be unique and should be rotated after any prior sharing. Enable leaked-password protection in Supabase Auth.

## Offline and synchronization
- Previously loaded SNIPER screens and successful authenticated REST queries are cached locally per signed-in user and exact request.
- Forms auto-save text/selection fields as local IndexedDB drafts. Reopen the same record/form context to restore the draft; file attachments must be selected again.
- On reconnect, the sync button or online event refreshes the active server data and updates the PWA shell while keeping local drafts.
- Order-status changes are queued locally and synchronized automatically after reconnecting, with a server-side status check to prevent overwriting changes made on another device.
- Other business writes, accounting RPCs, stock movements, invoice issue/payment/reversal and file uploads remain drafts while offline. Reconnect, restore the draft, verify the current record, then submit once. This intentionally avoids duplicate invoices, payments or inventory movements.

## Important operating limitations
This is an operational MVP, not yet a certified or fully closed accounting/manufacturing system.
- Cost estimation and actual cost tracking work at order-item level, but material issues and production costs do not yet post automatically to work-in-progress (WIP) and cost of goods sold (COGS) in the general ledger.
- The material cost reference is a weighted average of inbound costs; it is not a full perpetual moving-average or FIFO inventory valuation implementation.
- Ink coverage is not extracted automatically from artwork files, and roll/sheet nesting or cutting optimization is not yet included. Consumption rates must be configured from measured shop-floor usage.
- Delivery creation currently adds all order lines; partial-delivery quantity editing is not yet available.
- Tax setup, opening balances, supplier credit notes, bank reconciliation, period closing and statutory invoice requirements need the company's accountant's review.
- Backups, restore drills and a separate test environment should be configured before production use.

## Deployment
GitHub Pages deploys from `main` using the workflow at `.github/workflows/deploy-pages.yml`.
