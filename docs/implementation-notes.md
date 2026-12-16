# SNIPER ERP — implementation notes

## Database
Migration: `sniper_erp_initial_core`  
Project: `wsbfekjhxeawewbnmhaf`  
18 public tables created, all with RLS enabled.

## First-owner bootstrap
The migration creates the SNIPER organization and MAIN branch but deliberately creates no user membership. This avoids granting ownership to an unverified email or account. Once the owner signs up in Supabase Auth, assign the exact Auth user UUID to `org_memberships` with role `owner` using a trusted administrative session.

## Inventory invariants to implement next
- Reservations do not alter on-hand stock.
- Issuing stock writes immutable inventory movement rows.
- Posted movements are not edited/deleted; corrections use compensating movements.
- Transfers must post paired source/destination movements atomically.
- Reservation and issue operations require database transactions and concurrency-safe checks.

## Costing
Track estimated and actual materials, machine hours, measured ink use, finishing, labor, waste, transport and outsourced supplier charges. Calibrate ink consumption by machine, substrate, print mode and job.

## Accounting
Current invoices and payments are operational records only. Full accounting requires journal entries, balanced journal lines, posting periods, chart of accounts and reconciliation.

## Security
RLS is enabled on all public application tables. Review policies and role matrix before real multi-user deployment. Never expose service_role/secret keys to the browser.
