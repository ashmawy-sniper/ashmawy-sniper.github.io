## SNIPER ERP v3.34 — 18 December 2026

- Distinct professional company cockpit and mobile-first quick workspace layouts.
- Offline outbox for a restricted set of inventory/production/quotation/draft-journal actions, with idempotent server receipts.
- Other sensitive, composite, destructive, and file-based workflows remain drafts or online-only.

# SNIPER ERP · Version 3.33
**Precision in Every Print.**  
Advertising & Printing Solutions.

Arabic RTL, mobile-first operational ERP for an advertising and printing business.

**Current release: v3.34 (18 December 2026).** This release separates the professional company cockpit from the task-focused quick workspace, strengthens desktop/mobile layout and introduces a restricted offline operation outbox in addition to the existing read-only cache, form drafts and order-status queue. Offline-supported movements are stored on the device and remain pending until the server rechecks access, stock/reservations and workflow rules and confirms the operation. A stable operation UUID plus a server-side receipt prevents a retry after a lost connection from applying the same movement twice. Sensitive, multi-step, financial, destructive and file-based workflows remain online-only or local drafts: invoice issuance, customer/supplier payments, supplier bills, customer/order creation, master-data changes, actual-cost adjustments, reversals and uploads are never silently replayed. Rejected operations remain visible for review and do not count as posted stock or accounting activity. The previous releases also added per-user cached REST reads, offline workspace snapshots, order-status conflict detection, an installable PWA shell and the Arabic user catalogue. Offline operation model (v3.34):
- The last synchronized workspace snapshot and successful authenticated reads are cached on the device for offline viewing.
- Form inputs are saved as local drafts when a workflow is not approved for offline execution.
- A restricted IndexedDB outbox can queue inventory movements, branch transfers, stock reservations, production-job starts, quotations, and draft journal entries. These are not reflected in server balances or official ledgers until the server successfully validates and applies them.
- Replays use a stable operation UUID and a server-side receipt in `offline_operation_receipts` to prevent the same queued operation from being applied twice after a lost network response.
- Customer/order creation, customer/supplier master-data edits, customer invoice issuance, customer/supplier payments, supplier bills, actual-cost adjustments, reversals, file uploads, and other multi-step or destructive operations remain online-only or local drafts. They are not silently replayed.
- Stock availability, reservations, access rights, and accounting rules are rechecked by the server at sync time. A rejected/stale operation stays in the queue as blocked for review; it is not treated as a posted transaction.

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
- A restricted outbox queues inventory movements, inter-branch transfers, reservations, production-job starts, quotations and unposted manual journal entries. Delivery creation remains online-only because its header and item rows are saved in separate steps. These actions remain pending locally; they do not change official stock/accounting balances until server-side validation and idempotent replay succeed.
- Invoice issuance, customer/supplier payments, supplier bills, order/customer creation, master-data changes, actual-cost adjustments, reversals, status edits other than the existing order-status queue, and file uploads stay online-only or as drafts. Multi-step and destructive workflows are deliberately not replayed automatically.
- If a queued action is rejected because stock, access or a workflow condition changed, it remains marked for review; a pending card is never presented as a posted ledger movement.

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
