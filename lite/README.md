# SNIPER Lite
Standalone customer/order/accounts edition of SNIPER ERP.

## Scope
- Orders and sale values only; no production costing.
- Customers and contact records.
- Customer account balances and receipt recording/statements.
- Dedicated Supabase project: `dudxaurqferdqiahcpjy`.
- Independent auth, memberships, and RLS policies from the main SNIPER ERP project.

## Deployment
Published at `https://ashmawy-sniper.github.io/lite/` under its own app path and PWA service-worker scope.

## First owner activation
Create the first user from the signup form, sign in, then enter the one-time initial owner setup code provided privately to the installer. The code can be used once only.

## Roles
`owner`, `admin`, `sales`, `accounting`, `viewer`. Database RLS enforces access; hiding buttons in the browser is not treated as a security boundary.

## Important
The Lite app uses a separate Supabase project and contains no shared customer/order data from the full ERP. App-shell files can cache for installation; business records require an internet connection.
