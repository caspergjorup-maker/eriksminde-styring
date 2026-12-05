import { transcribeAudio, streamResponse, GatewayError, PaymentRequiredError, RateLimitError } from '@lovable.dev/ai-gateway';
import type { SupabaseClient } from '@supabase/supabase-js';

export const AI_MAX_BYTES = 25 * 1024 * 1024;

export async function transcribeGuideMedia(sb: SupabaseClient, filePath: string): Promise<{ guide: string; transcript: string }> {
  const { data: blob, error } = await sb.storage.from('farm-guides').download(filePath);
  if (error || !blob) throw new Error('Kunne ikke hente optagelsen.');
  if (blob.size > AI_MAX_BYTES) throw new Error('Optagelsen er over 25 MB – for stor til AI-transskription. Prøv et kortere klip.');
  const ext = filePath.split('.').pop() ?? 'mp4';
  const file = new File([blob], `optagelse.${ext}`, { type: blob.type || 'video/mp4' });
  try {
    const result = await transcribeAudio({ model: 'openai/gpt-transcribe', file, language: 'da', response_format: 'json' });
    const transcript = (typeof result === 'string' ? result : result.text ?? '').trim();
    if (!transcript) throw new Error('Der blev ikke fundet tale i optagelsen.');
    const stream = await streamResponse({
      model: 'openai/gpt-6-astra',
      instructions: 'Du omskriver en talt forklaring fra en landmand til en klar dansk trin-for-trin vejledning. Brug kort overskrift-linje "Trin-for-trin:" efterfulgt af nummererede trin (1., 2., ...). Tilføj evt. "Værktøj/materialer:" og "Pas på:" hvis det nævnes. Opfind intet, der ikke blev sagt. Ren tekst, ingen markdown-symboler som ** eller #.',
      input: transcript,
    });
    let guide = '';
    for await (const ev of stream) if (ev.type === 'response.output_text.delta') guide += ev.delta;
    return { guide: guide.trim(), transcript };
  } catch (e) {
    if (e instanceof PaymentRequiredError) throw new Error('AI-credits er brugt op. Tilføj credits og prøv igen.');
    if (e instanceof RateLimitError) throw new Error('AI-tjenesten er travl lige nu. Prøv igen om lidt.');
    if (e instanceof GatewayError) { console.error('guide transcribe', e.code, e.ids); throw new Error('AI-transskriptionen mislykkedes. Prøv igen senere.'); }
    throw e;
  }
}
