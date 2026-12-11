import React, { useEffect, useRef, useState } from "react";
import { ICONS } from "../constants";
import { supabase } from "../lib/supabaseClient";
import { tr } from "../lib/tr";

interface ConfirmEmailScreenProps {
  email: string;
  isCook?: boolean;
  /** Tenta entrar com os dados do registo; devolve true quando o email já foi confirmado. */
  onCheckConfirmed: () => Promise<boolean>;
  onBack: () => void;
}

const RESEND_COOLDOWN_S = 60;
const POLL_INTERVAL_MS = 6000;

const ConfirmEmailScreen: React.FC<ConfirmEmailScreenProps> = ({ email, isCook, onCheckConfirmed, onBack }) => {
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_S);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const checking = useRef(false);

  // Contagem decrescente para poder reenviar.
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Verifica periodicamente se o email já foi confirmado (funciona também se o link for aberto noutro dispositivo).
  useEffect(() => {
    const check = async () => {
      if (checking.current || document.hidden) return;
      checking.current = true;
      try {
        await onCheckConfirmed();
      } finally {
        checking.current = false;
      }
    };
    const id = setInterval(check, POLL_INTERVAL_MS);
    const onVisible = () => {
      if (!document.hidden) check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [onCheckConfirmed]);

  const handleResend = async () => {
    if (cooldown > 0 || sending) return;
    setSending(true);
    setFeedback(null);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      setFeedback({ ok: true, text: tr("Email reenviado. Veja também a pasta de spam.") });
      setCooldown(RESEND_COOLDOWN_S);
    } catch (err: any) {
      const m = String(err?.message || "").toLowerCase();
      setFeedback({
        ok: false,
        text:
          m.includes("rate") || m.includes("seconds") || m.includes("too many")
            ? tr("Demasiadas tentativas. Aguarde um minuto e tente de novo.")
            : tr("Não foi possível reenviar o email. Tente novamente daqui a pouco."),
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 flex items-center justify-center px-4 py-8">
      <div className="max-w-sm w-full bg-white p-6 md:p-8 rounded-[2rem] shadow-xl space-y-6 text-center animate-in slide-in-from-bottom-8 duration-700">
        <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto border border-orange-100">
          <ICONS.Mail className="text-orange-500" size={28} />
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl font-black uppercase italic tracking-tighter">{tr("Confirma o teu email")}</h2>
          <p className="text-slate-500 text-sm font-medium">{tr("Enviámos um link de confirmação para")}</p>
          <p className="text-slate-900 font-black text-sm break-all">{email}</p>
          <p className="text-slate-400 text-xs font-medium">
            {isCook
              ? tr("Clica no link para confirmar. Depois, a nossa equipa analisa a tua candidatura.")
              : tr("Clica no link e entras automaticamente na tua conta. Esta página atualiza sozinha.")}
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
          {tr("A aguardar confirmação…")}
        </div>

        {feedback && (
          <p className={`text-xs font-bold ${feedback.ok ? "text-emerald-600" : "text-red-500"}`} role="status">
            {feedback.text}
          </p>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={handleResend}
            disabled={cooldown > 0 || sending}
            className="w-full h-11 rounded-xl bg-orange-500 text-white font-black text-xs uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
          >
            {sending
              ? tr("A enviar…")
              : cooldown > 0
                ? `${tr("Reenviar email")} (${cooldown}s)`
                : tr("Reenviar email")}
          </button>
          <button
            type="button"
            onClick={onBack}
            className="w-full h-11 rounded-xl bg-slate-50 text-slate-500 font-black text-xs uppercase tracking-widest hover:bg-slate-100 transition-all"
          >
            {tr("Voltar ao início")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmEmailScreen;
