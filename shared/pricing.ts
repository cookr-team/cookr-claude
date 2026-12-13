// Regra de preço partilhada entre o cliente (resumo da reserva) e o servidor (cobrança Stripe).
// Tem de dar exatamente o mesmo resultado nos dois lados: o cliente nunca pode ver um preço
// diferente daquele que é cobrado.

export interface DynamicPricing {
  enabled?: boolean;
  weekend_surcharge?: number; // %
  group_discount?: number; // %
  min_group_size?: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const pct = (v: unknown) => Math.min(50, Math.max(0, Number(v) || 0));

/** Sábado ou domingo, a partir de uma data YYYY-MM-DD. */
export function isWeekendDate(dateISO?: string | null): boolean {
  if (!dateISO) return false;
  const d = new Date(`${String(dateISO).slice(0, 10)}T12:00:00Z`);
  if (isNaN(d.getTime())) return false;
  const day = d.getUTCDay();
  return day === 0 || day === 6;
}

/** Preço por pessoa do menu, já com sobretaxa de fim de semana e desconto de grupo. */
export function menuUnitPrice(
  basePrice: number,
  dp?: DynamicPricing | null,
  dateISO?: string | null,
  guests: number = 1,
): number {
  let price = Number(basePrice) || 0;
  if (!dp || !dp.enabled) return round2(price);

  const surcharge = pct(dp.weekend_surcharge);
  const discount = pct(dp.group_discount);
  const minGroup = Math.max(2, Math.round(Number(dp.min_group_size) || 5));

  if (surcharge > 0 && isWeekendDate(dateISO)) price *= 1 + surcharge / 100;
  if (discount > 0 && guests >= minGroup) price *= 1 - discount / 100;
  return round2(price);
}
