\set ON_ERROR_STOP on

BEGIN;

GRANT CONNECT ON DATABASE :"DBNAME" TO poysha_runtime;
GRANT USAGE ON SCHEMA public TO poysha_runtime;

GRANT SELECT ON TABLE
  public.users, public.creator_profiles, public.creator_earnings,
  public.support_payments, public.payment_reconciliation, public.mock_payments,
  public.withdrawals, public.admin_credentials, public.admin_audit_logs,
  public.account_activity, public.platform_controls, public.owner_setup_invites,
  public.revoked_creator_sessions, public.auth_attempts
TO poysha_runtime;

GRANT INSERT ON TABLE
  public.users, public.creator_profiles, public.creator_earnings,
  public.support_payments, public.payment_reconciliation, public.mock_payments,
  public.withdrawals, public.admin_credentials, public.admin_audit_logs,
  public.account_activity, public.revoked_creator_sessions, public.auth_attempts
TO poysha_runtime;

GRANT UPDATE ON TABLE
  public.users, public.creator_profiles, public.support_payments, public.mock_payments,
  public.withdrawals, public.admin_credentials, public.platform_controls, public.auth_attempts
TO poysha_runtime;

GRANT DELETE ON TABLE
  public.owner_setup_invites, public.revoked_creator_sessions, public.auth_attempts
TO poysha_runtime;

GRANT USAGE ON SEQUENCE
  public.users_id_seq, public.creator_profiles_id_seq, public.creator_earnings_id_seq,
  public.payment_reconciliation_id_seq, public.withdrawals_id_seq,
  public.admin_audit_logs_id_seq, public.account_activity_id_seq
TO poysha_runtime;

COMMIT;
