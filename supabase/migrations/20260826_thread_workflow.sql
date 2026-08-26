-- Run once in the Supabase SQL editor before deploying the Thread Workflow UI.
-- Adds workflow state and safe thread ↔ task references without altering existing content.

alter table public.discussion_threads
  add column if not exists workflow_status text not null default 'open'
    check (workflow_status in ('open', 'in_discussion', 'converted_to_task', 'resolved')),
  add column if not exists tags text[] not null default '{}',
  add column if not exists linked_task_id uuid references public.workspace_tasks(task_id) on delete set null,
  add column if not exists decision_reply_id uuid references public.thread_replies(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists discussion_threads_workspace_status_idx
  on public.discussion_threads (workspace_id, workflow_status, created_at desc);
create index if not exists discussion_threads_linked_task_idx
  on public.discussion_threads (linked_task_id) where linked_task_id is not null;

create or replace function public.set_discussion_thread_updated_at()
returns trigger language plpgsql security invoker set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists discussion_threads_set_updated_at on public.discussion_threads;
create trigger discussion_threads_set_updated_at
before update on public.discussion_threads
for each row execute function public.set_discussion_thread_updated_at();

-- Realtime makes workflow and conversion changes visible to active workspace members.
alter table public.discussion_threads replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.discussion_threads;
exception when duplicate_object then null;
end $$;
