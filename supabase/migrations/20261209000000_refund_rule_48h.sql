-- ==============================================================================
-- COOKR — Regra dos 48 h aplicada na base de dados
-- Aplicar DEPOIS de 20261123110000_chef_security_agenda_lock.sql. Idempotente.
--
-- Problema: era a app (browser) que decidia se um cancelamento do cliente era
-- "cancelled" (reembolso total) ou "cancelled_partial_refund" (50 %). Quem chamasse
-- a API diretamente podia escolher sempre "cancelled" e receber tudo, mesmo
-- a poucas horas do serviço.
--
-- Solução: quando o CLIENTE cancela, a base de dados corrige o estado:
-- a menos de 48 h do serviço (ou depois de ele já ter começado) passa sempre
-- a "cancelled_partial_refund". O servidor de pagamentos continua a usar o estado.
-- Cancelamentos do chef, recusas e ações do servidor/admin não são tocados.
-- ==============================================================================

-- Início do serviço (hora de Lisboa). Devolve NULL se a data/hora não for válida.
CREATE OR REPLACE FUNCTION public.booking_service_start(p_data text, p_hora text)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
    RETURN ((btrim(p_data) || ' ' || coalesce(nullif(btrim(p_hora), ''), '12:00'))::timestamp)
           AT TIME ZONE 'Europe/Lisbon';
EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_cancellation_refund_rule()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_start timestamptz;
BEGIN
    -- admin, service_role e funções internas não são afetados
    IF public.is_trusted_context() THEN
        RETURN NEW;
    END IF;

    -- só o cliente da reserva
    IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM OLD.client_id THEN
        RETURN NEW;
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status::text = 'cancelled' THEN
        v_start := public.booking_service_start(OLD.data::text, OLD.hora::text);
        IF v_start IS NOT NULL AND v_start - now() < interval '48 hours' THEN
            NEW.status := 'cancelled_partial_refund';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_zz_enforce_refund_rule ON public.bookings;
CREATE TRIGGER trg_zz_enforce_refund_rule
BEFORE UPDATE OF status ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.enforce_cancellation_refund_rule();

REVOKE EXECUTE ON FUNCTION public.enforce_cancellation_refund_rule() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.booking_service_start(text, text) FROM PUBLIC, anon, authenticated;
