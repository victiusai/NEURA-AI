with expected_columns(table_name, column_name, data_type) as (
  values
    ('profiles', 'id', 'uuid'),
    ('profiles', 'display_name', 'text'),
    ('profiles', 'avatar_url', 'text'),
    ('profiles', 'created_at', 'timestamp with time zone'),
    ('profiles', 'updated_at', 'timestamp with time zone'),
    ('library_items', 'id', 'uuid'),
    ('library_items', 'user_id', 'uuid'),
    ('library_items', 'kind', 'text'),
    ('library_items', 'title', 'text'),
    ('library_items', 'storage_path', 'text'),
    ('library_items', 'metadata', 'jsonb'),
    ('library_items', 'created_at', 'timestamp with time zone'),
    ('ai_usage', 'id', 'bigint'),
    ('ai_usage', 'user_id', 'uuid'),
    ('ai_usage', 'provider', 'text'),
    ('ai_usage', 'model', 'text'),
    ('ai_usage', 'operation', 'text'),
    ('ai_usage', 'input_tokens', 'integer'),
    ('ai_usage', 'output_tokens', 'integer'),
    ('ai_usage', 'created_at', 'timestamp with time zone'),
    ('subscriptions', 'id', 'uuid'),
    ('subscriptions', 'user_id', 'uuid'),
    ('subscriptions', 'provider', 'text'),
    ('subscriptions', 'provider_customer_id', 'text'),
    ('subscriptions', 'provider_subscription_id', 'text'),
    ('subscriptions', 'status', 'text'),
    ('subscriptions', 'current_period_end', 'timestamp with time zone'),
    ('subscriptions', 'created_at', 'timestamp with time zone'),
    ('subscriptions', 'updated_at', 'timestamp with time zone')
),
existing_tables as (
  select table_name
  from information_schema.tables
  where table_schema = 'public'
    and table_name in ('profiles', 'library_items', 'ai_usage', 'subscriptions')
),
column_conflicts as (
  select expected.table_name, expected.column_name
  from expected_columns expected
  join existing_tables tables using (table_name)
  left join information_schema.columns actual
    on actual.table_schema = 'public'
   and actual.table_name = expected.table_name
   and actual.column_name = expected.column_name
  where actual.column_name is null
     or actual.data_type <> expected.data_type
),
existing_bucket as (
  select public
  from storage.buckets
  where id = 'neura-ai'
),
unexpected_policies as (
  select tablename, policyname
  from pg_policies
  where schemaname = 'public'
    and tablename in ('profiles', 'library_items', 'ai_usage', 'subscriptions')
    and policyname not in (
      'Users read own profile',
      'Users update own profile',
      'Users manage own library',
      'Users read own AI usage',
      'Users read own subscriptions'
    )
),
policy_conflicts as (
  select actual.tablename, actual.policyname
  from pg_policies actual
  join (values
    ('profiles', 'Users read own profile', 'SELECT', 'id'),
    ('profiles', 'Users update own profile', 'UPDATE', 'id'),
    ('library_items', 'Users manage own library', 'ALL', 'user_id'),
    ('ai_usage', 'Users read own AI usage', 'SELECT', 'user_id'),
    ('subscriptions', 'Users read own subscriptions', 'SELECT', 'user_id')
  ) expected(tablename, policyname, command, owner_column)
    on expected.tablename = actual.tablename
   and expected.policyname = actual.policyname
  where actual.schemaname = 'public'
    and (
      actual.cmd <> expected.command
      or not ('authenticated' = any(actual.roles))
      or position('auth.uid()' in (coalesce(actual.qual, '') || coalesce(actual.with_check, ''))) = 0
      or position(expected.owner_column in (coalesce(actual.qual, '') || coalesce(actual.with_check, ''))) = 0
    )
)
select
  case
    when exists (select 1 from column_conflicts)
      or exists (select 1 from existing_bucket where public)
      or exists (select 1 from unexpected_policies)
      or exists (select 1 from policy_conflicts)
    then 'NEURA_AI_PREFLIGHT_CONFLICT'
    else 'NEURA_AI_PREFLIGHT_OK'
  end as result,
  coalesce((select json_agg(column_conflicts) from column_conflicts), '[]'::json) as column_conflicts,
  coalesce((select json_agg(unexpected_policies) from unexpected_policies), '[]'::json) as unexpected_policies,
  coalesce((select json_agg(policy_conflicts) from policy_conflicts), '[]'::json) as policy_conflicts,
  coalesce((select bool_or(public) from existing_bucket), false) as existing_bucket_is_public;
