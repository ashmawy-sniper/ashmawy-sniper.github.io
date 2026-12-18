CREATE OR REPLACE FUNCTION public.issue_invoice(p_order_id uuid, p_tax numeric DEFAULT 0, p_due_at date DEFAULT NULL::date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_org uuid;
  v_customer uuid;
  v_prior_order_status text;
  v_subtotal numeric(16,2);
  v_total numeric(16,2);
  v_invoice uuid;
  v_no text;
  v_ar uuid;
  v_rev uuid;
  v_vat uuid;
  v_entry uuid;
  v_entry_no text;
begin
  select org_id,customer_id,status
    into v_org,v_customer,v_prior_order_status
  from public.orders
  where id=p_order_id
  for update;

  if v_org is null then raise exception 'Order not found'; end if;
  if not private.has_order_access(v_org,p_order_id) then raise exception 'Branch access denied'; end if;
  if not private.has_org_role(v_org,array['owner','admin','accounting','sales']) then raise exception 'Not authorized'; end if;

  if exists(
    select 1 from public.invoices
    where order_id=p_order_id and status in ('issued','partially_paid','paid')
  ) then
    raise exception 'An active invoice already exists for this order';
  end if;

  if coalesce(p_tax,0)<0 then raise exception 'Tax cannot be negative'; end if;
  select coalesce(sum(quantity*unit_price),0)
    into v_subtotal
  from public.order_items
  where order_id=p_order_id;

  if v_subtotal<=0 then raise exception 'Order must have a positive total before invoicing'; end if;

  v_total:=v_subtotal+p_tax;
  v_no:='INV-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('private.invoice_number_seq')::text,6,'0');

  insert into public.invoices(
    org_id,order_id,customer_id,invoice_no,status,subtotal,tax,total,
    issued_at,due_at,order_status_before_invoice
  )
  values(
    v_org,p_order_id,v_customer,v_no,'issued',v_subtotal,p_tax,v_total,
    current_date,p_due_at,v_prior_order_status
  )
  returning id into v_invoice;

  select id into v_ar from public.chart_accounts where org_id=v_org and code='1100';
  select id into v_rev from public.chart_accounts where org_id=v_org and code='4000';
  select id into v_vat from public.chart_accounts where org_id=v_org and code='2100';

  if v_ar is null or v_rev is null or (p_tax>0 and v_vat is null) then
    raise exception 'Default chart of accounts is incomplete';
  end if;

  v_entry_no:='JE-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('private.journal_number_seq')::text,6,'0');
  insert into public.journal_entries(
    org_id,entry_no,entry_date,description,source_type,source_id,status,created_by
  )
  values(
    v_org,v_entry_no,current_date,'إثبات فاتورة '||v_no,'invoice',v_invoice,'draft',auth.uid()
  )
  returning id into v_entry;

  insert into public.journal_lines(
    org_id,journal_entry_id,account_id,description,debit,credit,customer_id
  )
  values
    (v_org,v_entry,v_ar,'مدين - العميل',v_total,0,v_customer),
    (v_org,v_entry,v_rev,'دائن - إيراد المبيعات',0,v_subtotal,v_customer);

  if p_tax>0 then
    insert into public.journal_lines(
      org_id,journal_entry_id,account_id,description,debit,credit,customer_id
    )
    values(v_org,v_entry,v_vat,'ضريبة قيمة مضافة مستحقة',0,p_tax,v_customer);
  end if;

  update public.journal_entries
  set status='posted',posted_by=auth.uid(),posted_at=now()
  where id=v_entry;

  update public.orders
  set status='invoiced',updated_at=now()
  where id=p_order_id;

  return v_invoice;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.list_payment_audit(p_org_id uuid)
 RETURNS TABLE(payment_id uuid, created_by uuid, username text, display_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT private.has_org_role(p_org_id, ARRAY['owner','admin','accounting','sales']) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN QUERY
  SELECT
    p.id,
    p.created_by,
    COALESCE(NULLIF(u.raw_user_meta_data->>'username',''), NULLIF(u.email,''), p.created_by::text),
    COALESCE(NULLIF(u.raw_user_meta_data->>'display_name',''), NULLIF(u.raw_user_meta_data->>'username',''), NULLIF(u.email,''), 'مستخدم')
  FROM public.payments p
  JOIN public.invoices i ON i.id = p.invoice_id AND i.org_id = p.org_id
  LEFT JOIN public.orders o ON o.id = i.order_id AND o.org_id = i.org_id
  LEFT JOIN auth.users u ON u.id = p.created_by
  WHERE p.org_id = p_org_id
    AND (i.order_id IS NULL OR private.has_order_access(p_org_id, i.order_id))
  ORDER BY p.paid_at DESC;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.record_payment(p_invoice_id uuid, p_amount numeric, p_method text DEFAULT 'cash'::text, p_reference text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_org uuid;
  v_customer uuid;
  v_order uuid;
  v_total numeric;
  v_paid numeric;
  v_invoice_status text;
  v_payment uuid;
  v_ar uuid;
  v_cash uuid;
  v_entry uuid;
  v_entry_no text;
begin
  select org_id,customer_id,order_id,total,status
    into v_org,v_customer,v_order,v_total,v_invoice_status
  from public.invoices
  where id=p_invoice_id
  for update;

  if v_org is null then raise exception 'Invoice not found'; end if;
  if v_invoice_status='void' then raise exception 'لا يمكن تسجيل تحصيل على فاتورة ملغاة'; end if;
  if v_order is not null and not private.has_order_access(v_org,v_order) then raise exception 'Branch access denied'; end if;
  if not private.has_org_role(v_org,array['owner','admin','accounting','sales']) then raise exception 'Not authorized'; end if;
  if p_amount is null or p_amount<=0 then raise exception 'Payment must be positive'; end if;
  if p_method not in ('cash','bank','instapay','card','other') then raise exception 'Invalid payment method'; end if;

  select coalesce(sum(amount),0)
    into v_paid
  from public.payments
  where invoice_id=p_invoice_id and reversed_at is null;

  if v_paid+p_amount>v_total then raise exception 'Payment exceeds outstanding invoice balance'; end if;

  insert into public.payments(org_id,invoice_id,amount,payment_method,reference_no,created_by)
  values(v_org,p_invoice_id,p_amount,p_method,p_reference,auth.uid())
  returning id into v_payment;

  select id into v_ar from public.chart_accounts where org_id=v_org and code='1100';
  select id into v_cash
  from public.chart_accounts
  where org_id=v_org and code=case p_method
    when 'bank' then '1010'
    when 'instapay' then '1020'
    when 'card' then '1010'
    else '1000'
  end;

  if v_ar is null or v_cash is null then raise exception 'Default chart of accounts is incomplete'; end if;

  v_entry_no:='JE-'||to_char(current_date,'YYYY')||'-'||lpad(nextval('private.journal_number_seq')::text,6,'0');
  insert into public.journal_entries(
    org_id,entry_no,entry_date,description,source_type,source_id,status,created_by
  )
  values(v_org,v_entry_no,current_date,'تحصيل فاتورة','payment',v_payment,'draft',auth.uid())
  returning id into v_entry;

  insert into public.journal_lines(
    org_id,journal_entry_id,account_id,description,debit,credit,customer_id
  )
  values
    (v_org,v_entry,v_cash,'مدين - النقدية',p_amount,0,v_customer),
    (v_org,v_entry,v_ar,'دائن - العميل',0,p_amount,v_customer);

  update public.journal_entries
  set status='posted',posted_by=auth.uid(),posted_at=now()
  where id=v_entry;

  v_paid:=v_paid+p_amount;
  update public.invoices
  set status=case when v_paid>=v_total then 'paid' else 'partially_paid' end
  where id=p_invoice_id;

  return v_payment;
end;
$function$
;

REVOKE ALL ON FUNCTION public.list_payment_audit(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_payment_audit(uuid) TO authenticated;
