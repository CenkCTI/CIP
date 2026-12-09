-- Additive method catalog expansion. No existing rows or RPC permissions change.
-- The existing structured_save_v1 remains the sole authenticated mutation path.
-- Its shared MATERIAL/FINDING/FEEDBACK/RELATION branches work for every method.
-- The existing structured_method_entry_v1 rejects all non-shared entry kinds for
-- unknown handlers, including DM/CKC/POP until their dedicated phases.
alter table public.structured_analysis_sessions
  drop constraint structured_analysis_sessions_method_check,
  add constraint structured_analysis_sessions_method_check
  check (method in ('SB','KAC','QIC','ACH','ISC','DM','CKC','POP'));
