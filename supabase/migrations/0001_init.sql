-- Mica MVP 初始数据库结构
-- 所有表启用 RLS，浏览器不直接访问 Supabase，服务端使用 service role。

create extension if not exists "pgcrypto";

-- 访客：只保存令牌的 keyed hash，不保存原始令牌。
create table public.visitors (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_at timestamptz not null default now()
);

-- 项目：以匿名访客为所有者。
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null references public.visitors(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 版本：保存完整生成文件，支持从任意历史版本继续修改。
create table public.versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  number integer not null,
  title text not null,
  summary text not null,
  parent_version_id uuid references public.versions(id) on delete set null,
  files jsonb not null,
  source_run_id uuid,
  created_at timestamptz not null default now(),
  unique (project_id, number)
);

-- 运行：一次构建或修改请求。
create table public.runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_message text not null,
  base_version_id uuid references public.versions(id) on delete set null,
  status text not null check (status in ('running', 'completed', 'failed', 'interrupted')),
  current_stage text check (current_stage in ('lead', 'architect', 'engineer', 'reviewer', 'validate', 'save')),
  error_code text,
  error_message text,
  version_id uuid references public.versions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

-- 运行事件：刷新后可恢复真实活动时间线。
create table public.run_events (
  id bigint generated always as identity primary key,
  run_id uuid not null references public.runs(id) on delete cascade,
  sequence integer not null,
  agent text not null,
  type text not null,
  title text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (run_id, sequence)
);

-- 每日额度计数器。
create table public.usage_counters (
  visitor_id uuid not null references public.visitors(id) on delete cascade,
  period_date date not null,
  count integer not null default 0,
  primary key (visitor_id, period_date)
);

create index projects_visitor_updated_idx on public.projects (visitor_id, updated_at desc);
create index versions_project_created_idx on public.versions (project_id, created_at desc);
create index runs_project_created_idx on public.runs (project_id, created_at desc);

alter table public.visitors enable row level security;
alter table public.projects enable row level security;
alter table public.versions enable row level security;
alter table public.runs enable row level security;
alter table public.run_events enable row level security;
alter table public.usage_counters enable row level security;

-- 原子创建版本：锁定项目行，确保并发下版本号不重复。
create or replace function public.create_project_version(
  p_project_id uuid,
  p_title text,
  p_summary text,
  p_parent_version_id uuid,
  p_files jsonb,
  p_source_run_id uuid
)
returns public.versions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_number integer;
  v_version public.versions;
begin
  perform 1 from public.projects where id = p_project_id for update;

  select coalesce(max(number), 0) + 1
    into v_number
    from public.versions
   where project_id = p_project_id;

  insert into public.versions (
    project_id, number, title, summary, parent_version_id, files, source_run_id
  )
  values (
    p_project_id, v_number, p_title, p_summary, p_parent_version_id, p_files, p_source_run_id
  )
  returning * into v_version;

  update public.projects
     set updated_at = now()
   where id = p_project_id;

  return v_version;
end;
$$;

-- 原子扣减每日额度：成功返回剩余额度，超限返回 -1 并回滚本次计数。
create or replace function public.consume_quota(
  p_visitor_id uuid,
  p_limit integer
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  insert into public.usage_counters (visitor_id, period_date, count)
  values (p_visitor_id, current_date, 1)
  on conflict (visitor_id, period_date)
  do update set count = public.usage_counters.count + 1
  returning count into v_count;

  if v_count > p_limit then
    update public.usage_counters
       set count = public.usage_counters.count - 1
     where visitor_id = p_visitor_id
       and period_date = current_date;
    return -1;
  end if;

  return p_limit - v_count;
end;
$$;
