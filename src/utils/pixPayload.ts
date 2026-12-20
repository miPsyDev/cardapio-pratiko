const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const DEFAULT_PIX_MERCHANT_NAME = 'KITANDELLAS';
export const DEFAULT_PIX_MERCHANT_CITY = 'GOIATUBA';

const utf8Encoder = new TextEncoder();

function tlv(id: string, value: string): string {
  const byteLength = utf8Encoder.encode(value).length;
  const length = String(byteLength).padStart(2, '0');
  return `${id}${length}${value}`;
}

function sanitizeAsciiText(value: string, maxLength: number): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, maxLength);
}

/**
 * Normaliza a chave Pix para o formato aceito pelo BR Code (Banco Central):
 * - E-mail e chave aleatória (UUID) permanecem intactos;
 * - Telefone com "+" ou parênteses vira "+55..." com apenas dígitos;
 * - CNPJ/CPF tem pontuação removida (somente dígitos).
 */
export function sanitizePixKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';

  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }

  if (UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  const digits = trimmed.replace(/\D/g, '');

  if (
    trimmed.startsWith('+') ||
    trimmed.includes('(') ||
    trimmed.includes(')')
  ) {
    if (digits.length === 10 || digits.length === 11) {
      return `+55${digits}`;
    }
    return `+${digits}`;
  }

  // CNPJ (14 dígitos), CPF (11 dígitos) ou número sem formatação de telefone
  if (/^[\d.\-/\s]+$/.test(trimmed)) {
    return digits;
  }

  return trimmed;
}

/**
 * TXID do BR Code estático: apenas caracteres alfanuméricos [A-Za-z0-9], até 25 chars.
 * Remove hífens (ex.: "ENTREGA-4821" -> "ENTREGA4821") para aceitação universal nos bancos.
 */
export function sanitizeTxid(rawTxid?: string): string {
  const cleaned = (rawTxid ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 25);

  return cleaned || '***';
}

/**
 * Calcula CRC16-CCITT-FALSE (polinômio 0x1021, inicial 0xFFFF) exigido pelo padrão EMV/Pix.
 */
export function crc16CCITT(payload: string): string {
  let crc = 0xffff;

  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface PixPayloadParams {
  pixKey: string;
  merchantName?: string;
  merchantCity?: string;
  amountCents: number;
  txid?: string;
}

/**
 * Gera o código Pix Copia e Cola no padrão EMV / BR Code do Banco Central.
 */
export function generatePixPayload({
  pixKey,
  merchantName = DEFAULT_PIX_MERCHANT_NAME,
  merchantCity = DEFAULT_PIX_MERCHANT_CITY,
  amountCents,
  txid,
}: PixPayloadParams): string {
  const cleanKey = sanitizePixKey(pixKey);
  if (!cleanKey) return '';

  const cleanName =
    sanitizeAsciiText(merchantName, 25) || DEFAULT_PIX_MERCHANT_NAME;
  const cleanCity =
    sanitizeAsciiText(merchantCity, 15) || DEFAULT_PIX_MERCHANT_CITY;
  const cleanTxid = sanitizeTxid(txid);

  const merchantAccountInfo = tlv(
    '26',
    `${tlv('00', 'br.gov.bcb.pix')}${tlv('01', cleanKey)}`,
  );

  const amountField =
    Number.isFinite(amountCents) && amountCents > 0
      ? tlv('54', (amountCents / 100).toFixed(2))
      : '';

  const additionalDataField = tlv('62', tlv('05', cleanTxid));

  const payloadWithoutCrc = [
    tlv('00', '01'),
    merchantAccountInfo,
    tlv('52', '0000'),
    tlv('53', '986'),
    amountField,
    tlv('58', 'BR'),
    tlv('59', cleanName),
    tlv('60', cleanCity),
    additionalDataField,
    '6304',
  ].join('');

  return `${payloadWithoutCrc}${crc16CCITT(payloadWithoutCrc)}`;
}
