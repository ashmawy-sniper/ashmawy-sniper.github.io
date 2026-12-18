-- Prevent unauthenticated callers from reaching the customer-delete SECURITY DEFINER RPC.
revoke execute on function public.delete_customer_if_unused(uuid) from public, anon;
grant execute on function public.delete_customer_if_unused(uuid) to authenticated;
