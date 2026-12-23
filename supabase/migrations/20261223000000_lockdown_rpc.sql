-- Fecho de superfície de ataque na API REST (PostgREST).
--
-- Contexto: o linter de segurança do Supabase assinalou que dezenas de funções
-- SECURITY DEFINER estavam expostas em /rest/v1/rpc/... a qualquer visitante.
-- A maioria são funções de TRIGGER (não devem ser chamadas à mão) e uma delas
-- (redeem_gift_card) aceitava um código de vale vindo de um utilizador anónimo.
--
-- Revogar EXECUTE numa função de trigger NÃO desliga o trigger: os triggers
-- correm com os privilégios do dono da tabela, não do chamador.

-- 1. Funções de trigger: ninguém as deve poder chamar pela API.
DO $$
DECLARE
  fn text;
  trigger_fns text[] := ARRAY[
    'award_booking_completion',
    'delete_booking_secret',
    'guard_booking_insert',
    'guard_booking_update',
    'guard_chef_privileged_fields',
    'guard_profile_update',
    'handle_new_user',
    'handle_updated_at',
    'move_profile_private_fields',
    'move_service_pin',
    'notify_new_message',
    'prevent_admin_self_promotion_insert',
    'prevent_booking_overlap',
    'prevent_role_status_elevation',
    'protect_booking_fields',
    'protect_chef_admin_fields',
    'protect_profile_fields',
    'refresh_chef_rating',
    'respect_notification_settings',
    'sanitize_profile_insert',
    'sync_chef_slot_from_booking',
    'validate_booking_sanity',
    'validate_booking_target'
  ];
BEGIN
  FOREACH fn IN ARRAY trigger_fns LOOP
    IF EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = fn AND p.pronargs = 0
    ) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.%I() FROM PUBLIC, anon, authenticated', fn);
    END IF;
  END LOOP;
END $$;

-- 2. search_path fixo em handle_updated_at (evita sequestro por search_path).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'handle_updated_at' AND p.pronargs = 0
  ) THEN
    EXECUTE 'ALTER FUNCTION public.handle_updated_at() SET search_path = public, pg_temp';
  END IF;
END $$;

-- 3. Vales de oferta: só quem tem sessão iniciada pode tentar resgatar um código
--    (antes, um anónimo podia tentar códigos à sorte sem sequer ter conta).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'redeem_gift_card'
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.redeem_gift_card(text) FROM PUBLIC, anon';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.redeem_gift_card(text) TO authenticated';
  END IF;
END $$;

-- 4. booking_reminders_sent: tabela interna do envio de lembretes.
--    Tem RLS ligado e nenhuma policy (ou seja, já nega tudo a anon/authenticated);
--    deixamos isso explícito para quem ler o esquema no futuro.
COMMENT ON TABLE public.booking_reminders_sent IS
  'Interna: só o service_role (cron de lembretes) lê/escreve. RLS sem policies = negado a anon e authenticated.';
