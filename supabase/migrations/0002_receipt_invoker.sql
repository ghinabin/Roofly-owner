create policy "own counters insert" on public.receipt_counters for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "own counters update" on public.receipt_counters for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
alter function public.next_receipt(integer) security invoker;
