-- ==============================================================================
-- COOKR — Impedir reservas duplicadas no mesmo horário
-- APLICADO EM PRODUÇÃO a 2026-12-23.
--
-- Até aqui só a interface é que escondia os horários ocupados. Se a chamada a
-- get_chef_busy_slots falhasse (o erro é engolido e devolve lista vazia), ou se
-- dois clientes finalizassem o pagamento ao mesmo tempo, a base de dados
-- aceitava as duas reservas para o mesmo chef, data e hora.
--
-- Índice parcial: só conta as reservas vivas. Canceladas, rejeitadas e
-- expiradas libertam o horário outra vez.
-- ==============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS uniq_booking_slot_ativo
    ON public.bookings (cook_id, data, hora)
    WHERE status IN ('pending', 'accepted', 'in_progress', 'completed');
