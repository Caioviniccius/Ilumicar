/**
 * "Pessoa fantasma": a Vercel chama esta rota uma vez por dia (veja vercel.json).
 * Ela grava um registro no banco. Assim o projeto do plano gratuito do Supabase
 * nunca fica 7 dias sem uso e não é pausado.
 *
 * Se a variável CRON_SECRET estiver definida na Vercel, só a própria Vercel
 * consegue chamar a rota (ela envia o segredo no cabeçalho Authorization).
 */
import { SUPABASE } from '../js/config.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    res.status(401).json({ ok: false, error: 'unauthorized' });
    return;
  }

  const source = req.headers['user-agent']?.includes('vercel-cron') ? 'vercel-cron' : 'manual';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(`${SUPABASE.url}/rest/v1/rpc/keepalive`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE.key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_source: source }),
      signal: controller.signal,
    });
    const body = await response.text();
    if (!response.ok) {
      console.error('keepalive falhou', response.status, body);
      res.status(502).json({ ok: false, status: response.status });
      return;
    }
    res.status(200).json({ ok: true, beatAt: JSON.parse(body), source });
  } catch (error) {
    console.error('keepalive falhou', error);
    res.status(502).json({ ok: false, error: String(error?.message ?? error) });
  } finally {
    clearTimeout(timer);
  }
}
