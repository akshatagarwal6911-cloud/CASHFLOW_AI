create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://<YOUR_PROJECT_REF>.supabase.co', 'cashflow_ai_project_url');
select vault.create_secret('<YOUR_SERVICE_ROLE_KEY>', 'cashflow_ai_service_role_key');

select cron.schedule(
  'cashflow-ai-daily-budget-alerts',
  '0 9 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'cashflow_ai_project_url') || '/functions/v1/check-budget-alerts',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cashflow_ai_service_role_key')
    ),
    body := '{}'::jsonb
  );
  $$
);

select cron.schedule(
  'cashflow-ai-weekly-tips',
  '0 9 * * 1',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'cashflow_ai_project_url') || '/functions/v1/weekly-tips',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cashflow_ai_service_role_key')
    ),
    body := '{}'::jsonb
  );
  $$
);
