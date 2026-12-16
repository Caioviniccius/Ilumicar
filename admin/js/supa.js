/**
 * Conexão com o Supabase e utilidades de fotos.
 * O cliente vem de vendor/supabase.js (carregado antes deste módulo).
 */
import { SUPABASE } from '../../js/config.js';

export const BUCKET = 'media';
const PUBLIC_PREFIX = `${SUPABASE.url}/storage/v1/object/public/${BUCKET}/`;

/** Raiz do site (o painel fica em /admin/). Fotos antigas usam caminhos relativos a ela. */
export const SITE_ROOT = new URL('../', window.location.href).href;

export const sb = window.supabase
  ? window.supabase.createClient(SUPABASE.url, SUPABASE.key, {
      auth: {
        storageKey: 'ilumicar-painel',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

/** Caminho (ou link) salvo no banco -> link que a <img> consegue abrir. */
export function mediaURL(src) {
  if (!src) return '';
  if (/^(https?:|blob:|data:)/.test(src)) return src;
  return new URL(src.replace(/^\/+/, ''), SITE_ROOT).href;
}

/** Link público do bucket -> caminho do arquivo dentro dele. Fotos fora do bucket retornam null. */
export function pathFromUrl(url) {
  if (typeof url !== 'string' || !url.startsWith(PUBLIC_PREFIX)) return null;
  return decodeURIComponent(url.slice(PUBLIC_PREFIX.length).split('?')[0]);
}

function randomId(length = 10) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
}

/**
 * Envia as versões de uma foto (ex.: grande e miniatura) com o mesmo nome-base.
 * Se uma falhar, apaga as que já tinham subido e repassa o erro.
 * @param {{blob: Blob, suffix: string}[]} variants
 * @returns {Promise<string[]>} links públicos, na mesma ordem
 */
export async function uploadImages(folder, variants) {
  const now = new Date();
  const base = `${folder}/${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}/${randomId()}`;
  const uploaded = [];
  try {
    for (const { blob, suffix } of variants) {
      const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
      const path = `${base}${suffix}.${ext}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, blob, {
        contentType: blob.type,
        cacheControl: '31536000',
        upsert: false,
      });
      if (error) throw error;
      uploaded.push(path);
    }
  } catch (error) {
    if (uploaded.length) await sb.storage.from(BUCKET).remove(uploaded).catch(() => {});
    throw error;
  }
  return uploaded.map((path) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
}

/** Apaga do bucket as fotos que não são mais usadas. Falhas são ignoradas (sobra só um arquivo). */
export async function removeImages(urls) {
  const paths = [...new Set(urls.map(pathFromUrl).filter(Boolean))];
  if (!paths.length) return;
  try {
    await sb.storage.from(BUCKET).remove(paths);
  } catch {
    /* sem problema: o arquivo só fica sobrando */
  }
}

const MESSAGES = [
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Este e-mail ainda não foi confirmado.'],
  [/failed to fetch|networkerror|load failed|network request failed/i, 'Sem conexão com o servidor. Confira a internet e tente de novo.'],
  [/jwt expired|invalid jwt|refresh token/i, 'Sua sessão expirou. Entre de novo.'],
  [/should be at least|password.*(short|weak)|weak_password/i, 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.'],
  [/should be different from the old/i, 'A nova senha precisa ser diferente da atual.'],
  [/rate limit|too many requests/i, 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'],
  [/payload too large|exceeded the maximum allowed size|entity too large/i, 'A foto ficou grande demais. Tente outra.'],
  [/mime type|invalid_mime/i, 'Formato de imagem não aceito. Use JPG, PNG ou WebP.'],
  [/products_sale_price_valid/i, 'O preço da promoção precisa ser menor que o preço normal.'],
  [/row-level security|permission denied|sem permissão/i, 'Sua conta não tem permissão para isso.'],
];

/** Erro técnico -> frase que o dono da loja entende. */
export function friendlyError(error) {
  if (!error) return 'Algo deu errado. Tente de novo.';
  const message = String(error.message || error.error_description || error);
  if (error.code === '22023' || error.code === 'P0001') return message;
  if (error.code === '23505') return 'Já existe um item com esse nome.';
  if (error.code === '42501') return 'Sua conta não tem permissão para isso.';
  for (const [pattern, text] of MESSAGES) if (pattern.test(message)) return text;
  if (error.code === '23514') return 'Algum valor está fora do permitido. Confira os campos.';
  console.error(error);
  return 'Não foi possível concluir. Tente de novo.';
}
