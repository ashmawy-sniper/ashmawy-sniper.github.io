# SNIPER ERP
**Precision in Every Print.**  
Advertising & Printing Solutions.

Arabic RTL, mobile-first ERP foundation for an advertising and printing business.

## Current foundation
- Responsive Arabic RTL application shell.
- Supabase Auth connection configured by Project URL + publishable key.
- Core schema for organizations, branches, memberships, customers, suppliers, materials, machines, services, orders, quotations, inventory movements/reservations, production, outsourcing, invoices, payments, and audit log.
- RLS enabled on all 18 public application tables.
- No demo customers, orders, inventory balances, invoices, or fake financial data.

## Deployment
The primary GitHub Pages site is published at: https://ashmawy-sniper.github.io/

Open `index.html`, go to Settings, enter the Supabase Project URL and the **publishable** key, then sign in.

Never put a Supabase secret or service_role key in the browser.

## Required before operational use
1. Create/confirm the owner's Supabase Auth account and add its UUID to `org_memberships` with role `owner`. The organization and MAIN branch are already created by migration `sniper_erp_initial_core`.
2. Implement and test role-specific permissions and transactional RPCs for stock reservations, inventory posting, transfers, and reversals.
3. Add proof/artwork approvals, delivery records, machine/material calibration tables, and full double-entry accounting.
4. Configure backups and a separate test environment.

This is an implementation foundation, not a fully production-ready accounting or inventory system yet.
