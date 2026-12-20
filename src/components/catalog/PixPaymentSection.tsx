import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, KeyRound, QrCode } from 'lucide-react';
import { Button } from '../ui/Button';
import { copyTextWithFallback } from '../../utils/clipboard';
import { formatCentsToBRL } from '../../utils/currency';
import {
  DEFAULT_PIX_MERCHANT_CITY,
  DEFAULT_PIX_MERCHANT_NAME,
  generatePixPayload,
  sanitizePixKey,
} from '../../utils/pixPayload';

interface PixPaymentSectionProps {
  pixKey: string;
  amountCents: number;
  txid: string;
  title?: string;
  subtitle?: string;
}

export function PixPaymentSection({
  pixKey,
  amountCents,
  txid,
  title = 'Pague com Pix agora',
  subtitle = 'Escaneie o QR Code ou copie o código Pix abaixo no app do seu banco.',
}: PixPaymentSectionProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedPixCode, setCopiedPixCode] = useState(false);
  const [copiedPixKey, setCopiedPixKey] = useState(false);

  const cleanPixKey = useMemo(() => sanitizePixKey(pixKey), [pixKey]);

  const pixCode = useMemo(() => {
    if (!cleanPixKey) return '';
    return generatePixPayload({
      pixKey,
      merchantName: DEFAULT_PIX_MERCHANT_NAME,
      merchantCity: DEFAULT_PIX_MERCHANT_CITY,
      amountCents,
      txid,
    });
  }, [pixKey, cleanPixKey, amountCents, txid]);

  useEffect(() => {
    let active = true;

    if (!pixCode) {
      setQrDataUrl('');
      return;
    }

    QRCode.toDataURL(pixCode, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#1C1917',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [pixCode]);

  if (!pixCode || !cleanPixKey) {
    return null;
  }

  const handleCopyPixCode = async () => {
    const ok = await copyTextWithFallback(pixCode);
    if (ok) {
      setCopiedPixCode(true);
      window.setTimeout(() => setCopiedPixCode(false), 2500);
    }
  };

  const handleCopyPixKey = async () => {
    const ok = await copyTextWithFallback(cleanPixKey);
    if (ok) {
      setCopiedPixKey(true);
      window.setTimeout(() => setCopiedPixKey(false), 2500);
    }
  };

  return (
    <section
      aria-label="Pagamento via Pix"
      className="space-y-3 rounded-2xl border-2 border-brand-secondary/70 bg-brand-accent/45 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-brand-primary" />
          <h2 className="text-sm font-extrabold text-ink">{title}</h2>
        </div>
        <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-extrabold text-brand-primary">
          {formatCentsToBRL(amountCents)}
        </span>
      </div>

      <p className="text-xs leading-relaxed text-ink">{subtitle}</p>

      {qrDataUrl && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-soft bg-white p-3.5 shadow-xs">
          <img
            src={qrDataUrl}
            alt={`QR Code Pix no valor de ${formatCentsToBRL(amountCents)}`}
            width={200}
            height={200}
            className="h-44 w-44 sm:h-48 sm:w-48"
          />
          <p className="mt-2 text-[11px] font-semibold text-ink-muted">
            {DEFAULT_PIX_MERCHANT_NAME} • {DEFAULT_PIX_MERCHANT_CITY}
          </p>
        </div>
      )}

      <div className="space-y-1">
        <p className="text-[11px] font-semibold text-ink-muted">
          Pix Copia e Cola
        </p>
        <div className="max-h-16 overflow-y-auto rounded-xl border border-border-soft bg-white px-3 py-2 font-mono text-[11px] leading-snug break-all text-ink select-all">
          {pixCode}
        </div>
      </div>

      <div className="space-y-2">
        <Button fullWidth size="lg" onClick={handleCopyPixCode}>
          {copiedPixCode ? (
            <>
              <Check className="h-4 w-4" />
              Copiado!
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              Copiar código Pix ({formatCentsToBRL(amountCents)})
            </>
          )}
        </Button>

        <Button variant="outline" fullWidth onClick={handleCopyPixKey}>
          {copiedPixKey ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              Copiado!
            </>
          ) : (
            <>
              <KeyRound className="h-4 w-4" />
              Copiar chave Pix (CNPJ)
            </>
          )}
        </Button>
      </div>
    </section>
  );
}
