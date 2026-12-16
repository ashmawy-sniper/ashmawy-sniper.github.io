# SNIPER ERP
**Precision in Every Print.**  
Advertising & Printing Solutions.

Arabic RTL, mobile-first operational ERP for an advertising and printing business.

## Live application
https://ashmawy-sniper.github.io/

## Implemented modules
- Authentication, owner bootstrap, team membership and role-based permissions.
- Organizations, branches and branch-scoped access.
- Customer and supplier records.
- Materials, services and machine catalogues.
- Orders with line items, quotations and status workflow.
- Inventory ledger, reservations, issue/release and inter-branch transfers.
- Supplier purchase bills with goods receipt, supplier balances and supplier payments.
- Production jobs with actual hours, ink usage, labor and other costs.
- Artwork proof versions, approval/rejection and private file uploads.
- Delivery documents and delivery line items.
- Customer invoices, partial/full receipts and automatic journal posting.
- Chart of accounts, manual journals, posting, reversal, trial balance and P&L.
- Operational dashboard, reports and audit log.

## Security and data
- PostgreSQL tenant isolation with RLS on all 28 public application tables.
- Role-specific database policies and transactional RPCs.
- Public client uses only the Supabase publishable key.
- Artwork files are stored in a private bucket with membership/branch-scoped storage policies and expiring signed preview links.
- No demo customer, supplier, material, order, inventory, invoice or journal data is seeded.

## Initial setup
1. Sign in with the verified owner account already provisioned in Supabase.
2. Add real customers, suppliers, materials, services, machines and team members.
3. Record opening stock and opening financial balances using an accountant-approved method.
4. Configure the company's actual pricing rules, tax treatment, production rates and branch procedures.

Employees first create and verify their own accounts, then the owner/admin assigns their organization role and branch.

Never put a Supabase secret or `service_role` key in this browser application.

## Important operating limitations
This is an operational MVP, not yet a certified or fully closed accounting/manufacturing system.
- Inventory issues and production costs are recorded operationally, but a complete costing policy (FIFO or weighted average), work-in-progress accounting, and automatic COGS recognition must be configured and validated before relying on profit reports.
- Tax setup, opening balances, supplier credit notes, bank reconciliation, period closing and statutory invoice requirements need the company's accountant's review.
- Pricing depends on your actual media widths, print modes, ink coverage, finishing, spoilage and subcontracting rates; these should be configured from measured shop-floor data rather than guessed.
- Delivery creation currently adds all order lines; partial-delivery quantity editing is not yet available.
- Backups, restore drills and a separate test environment should be configured before production use.

## Deployment
GitHub Pages deploys from `main` using the workflow at `.github/workflows/deploy-pages.yml`.
