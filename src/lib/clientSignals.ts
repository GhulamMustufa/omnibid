// Client trust signals stated in job text (Upwork-style copy-paste):
// "Payment method verified. 18 hires. $25K total spent. 4.9 rating."
// Code reads them deterministically; structured form fields win over text.
export interface ClientSignals {
  paymentVerified?: boolean;
  hires?: number;
  totalSpend?: number;
  feedbackScore?: number;
  location?: string;
  name?: string;
  avgHourlyRate?: number;
}

export function parseClientSignals(text: string): ClientSignals {
  const t = (text || '').replace(/\s+/g, ' ');
  const out: ClientSignals = {};
  if (/payment (method )?verified|verified payment/i.test(t)) out.paymentVerified = true;
  const hires = t.match(/(\d[\d,]*)\s*(?:hires?|contracts?|jobs posted|total jobs)\b/i);
  if (hires) out.hires = parseInt(hires[1].replace(/,/g, ''), 10);
  const spend = t.match(/\$\s*([\d,.]+)\s*([kKmM])?\+?\s*(?:total\s+)?(?:spent|spend)\b/i)
    || t.match(/(?:total\s+)?(?:spent|spend)(?:ing)?\s*(?:is|:)?\s*\$\s*([\d,.]+)\s*([kKmM])?/i);
  if (spend) {
    const mult = /k/i.test(spend[2] || '') ? 1000 : /m/i.test(spend[2] || '') ? 1_000_000 : 1;
    out.totalSpend = Math.round(parseFloat(spend[1].replace(/,/g, '')) * mult);
  }
  const rating = t.match(/\b([0-5](?:\.\d+)?)\s*(?:\/\s*5|stars?|rating|feedback score)\b/i)
    || t.match(/(?:rating|feedback(?: score)?)\s*(?:is|:)?\s*([0-5](?:\.\d+)?)/i);
  if (rating) { const r = parseFloat(rating[1]); if (r > 0 && r <= 5) out.feedbackScore = r; }
  return out;
}

/** Structured fields (typed by user) win; text signals fill gaps. */
export function mergeClientSignals<T extends ClientSignals>(structured: T | undefined, fromText: ClientSignals): T & ClientSignals {
  const merged: Record<string, unknown> = { ...fromText };
  for (const [k, v] of Object.entries(structured || {})) {
    if (v !== undefined && v !== null && v !== '' && v !== 0) merged[k] = v;
  }
  return merged as T & ClientSignals;
}

/** Deterministic quality from signals; undefined = truly unknown. */
export function clientQualityFromSignals(s: ClientSignals): 'HIGH' | 'MEDIUM' | 'LOW' | undefined {
  const spend = s.totalSpend || 0, hires = s.hires || 0, rating = s.feedbackScore || 0;
  if (!s.paymentVerified && !spend && !hires && !rating) return undefined;
  if (rating && rating < 3.5 && hires >= 3) return 'LOW';
  if ((s.paymentVerified && (spend >= 10000 || hires >= 10) && rating >= 4.5) || spend >= 50000 || (hires >= 20 && rating >= 4.5)) return 'HIGH';
  if (s.paymentVerified || spend >= 1000 || hires >= 3 || rating >= 4) return 'MEDIUM';
  return 'MEDIUM';
}
