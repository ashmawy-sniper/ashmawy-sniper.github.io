-- SNIPER ERP v3.35: harden the offline outbox and make status-changing replays conflict-safe.
create or replace function private.apply_offline_operation_core(
  p_operation_id uuid,p_org_id uuid,p_operation_type text,p_payload jsonb
) returns jsonb
language plpgsql security definer set search_path to ''
as $function$
declare
  v_uid uuid:=auth.uid();
  v_claimed uuid;
  v_existing public.offline_operation_receipts%rowtype;
  v_id uuid;
  v_result jsonb;
  v_current_status text;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_operation_id is null or p_org_id is null or p_payload is null
     or jsonb_typeof(p_payload)<>'object' then
    raise exception 'Invalid offline operation envelope';
  end if;
  if not private.has_org_access(p_org_id) then raise exception 'Organization access denied'; end if;
  if p_payload ? 'p_org_id'
     and nullif(p_payload->>'p_org_id','')::uuid is distinct from p_org_id then
    raise exception 'Organization mismatch in offline operation payload';
  end if;
  if p_operation_type not in (
    'post_inventory_movement','transfer_stock','reserve_stock',
    'start_production_job','create_quotation','create_journal_entry'
  ) then raise exception 'This operation is not enabled for offline synchronization'; end if;

  insert into public.offline_operation_receipts(operation_id,org_id,user_id,operation_type,payload)
  values(p_operation_id,p_org_id,v_uid,p_operation_type,p_payload)
  on conflict(operation_id) do nothing returning operation_id into v_claimed;

  if v_claimed is null then
    select * into v_existing from public.offline_operation_receipts where operation_id=p_operation_id;
    if not found or v_existing.user_id<>v_uid or v_existing.org_id<>p_org_id
       or v_existing.operation_type<>p_operation_type or v_existing.payload<>p_payload then
      raise exception 'Offline operation key was reused with different data or is not accessible';
    end if;
    if v_existing.completed_at is null or v_existing.result is null then
      raise exception 'Offline operation has no completed receipt; do not retry automatically';
    end if;
    return v_existing.result;
  end if;

  case p_operation_type
    when 'post_inventory_movement' then
      v_id:=public.post_inventory_movement(p_org_id,(p_payload->>'p_branch_id')::uuid,
       (p_payload->>'p_material_id')::uuid,p_payload->>'p_movement_type',
       (p_payload->>'p_quantity')::numeric,coalesce((p_payload->>'p_unit_cost')::numeric,0),
       p_payload->>'p_notes',p_payload->>'p_reference_type',nullif(p_payload->>'p_reference_id','')::uuid);
      v_result:=pg_catalog.jsonb_build_object('id',v_id);
    when 'transfer_stock' then
      v_id:=public.transfer_stock(p_org_id,(p_payload->>'p_from_branch_id')::uuid,
       (p_payload->>'p_to_branch_id')::uuid,(p_payload->>'p_material_id')::uuid,
       (p_payload->>'p_quantity')::numeric,coalesce((p_payload->>'p_unit_cost')::numeric,0),p_payload->>'p_notes');
      v_result:=pg_catalog.jsonb_build_object('id',v_id);
    when 'reserve_stock' then
      v_id:=public.reserve_stock(p_org_id,(p_payload->>'p_branch_id')::uuid,
       (p_payload->>'p_material_id')::uuid,(p_payload->>'p_order_id')::uuid,
       (p_payload->>'p_quantity')::numeric);
      v_result:=pg_catalog.jsonb_build_object('id',v_id);
    when 'start_production_job' then
      select o.status into v_current_status from public.orders o
      where o.id=(p_payload->>'p_order_id')::uuid and o.org_id=p_org_id for update;
      if not found or coalesce(p_payload->>'p_expected_status','')='' or
         v_current_status is distinct from p_payload->>'p_expected_status' then
        raise exception 'حالة الأوردر تغيرت على الخادم منذ تحميل الشاشة. حدّث الطلب وراجع الحالة ثم أعد المحاولة.';
      end if;
      v_id:=public.start_production_job((p_payload->>'p_order_id')::uuid,
       nullif(p_payload->>'p_machine_id','')::uuid,nullif(p_payload->>'p_planned_hours','')::numeric,p_payload->>'p_notes');
      v_result:=pg_catalog.jsonb_build_object('id',v_id);
    when 'create_quotation' then
      select o.status into v_current_status from public.orders o
      where o.id=(p_payload->>'p_order_id')::uuid and o.org_id=p_org_id for update;
      if not found or coalesce(p_payload->>'p_expected_status','')='' or
         v_current_status is distinct from p_payload->>'p_expected_status' then
        raise exception 'حالة الأوردر تغيرت على الخادم منذ تحميل الشاشة. حدّث الطلب وراجع الحالة ثم أعد المحاولة.';
      end if;
      v_id:=public.create_quotation((p_payload->>'p_order_id')::uuid,
       coalesce((p_payload->>'p_discount')::numeric,0),coalesce((p_payload->>'p_tax')::numeric,0),
       nullif(p_payload->>'p_valid_until','')::date);
      v_result:=pg_catalog.jsonb_build_object('id',v_id);
    when 'create_journal_entry' then
      v_id:=public.create_journal_entry(p_org_id,nullif(p_payload->>'p_entry_date','')::date,
       p_payload->>'p_description',p_payload->'p_lines');
      v_result:=pg_catalog.jsonb_build_object('id',v_id);
    else raise exception 'Unsupported offline operation';
  end case;

  update public.offline_operation_receipts set result=v_result,completed_at=now()
  where operation_id=p_operation_id and user_id=v_uid;
  return v_result;
end;
$function$;

revoke all on function private.apply_offline_operation_core(uuid,uuid,text,jsonb) from public,anon;
grant execute on function private.apply_offline_operation_core(uuid,uuid,text,jsonb) to authenticated;

drop policy if exists offline_operation_receipts_insert on public.offline_operation_receipts;
drop policy if exists offline_operation_receipts_update on public.offline_operation_receipts;
revoke all on table public.offline_operation_receipts from public,anon;
revoke insert,update,delete on table public.offline_operation_receipts from authenticated;
grant select on table public.offline_operation_receipts to authenticated;

create or replace function public.apply_offline_operation(
  p_operation_id uuid,p_org_id uuid,p_operation_type text,p_payload jsonb
) returns jsonb
language sql security invoker set search_path to ''
as $function$
  select private.apply_offline_operation_core(p_operation_id,p_org_id,p_operation_type,p_payload);
$function$;
revoke all on function public.apply_offline_operation(uuid,uuid,text,jsonb) from public,anon;
grant execute on function public.apply_offline_operation(uuid,uuid,text,jsonb) to authenticated;
