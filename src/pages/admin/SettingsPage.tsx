import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Save } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { catalogQueryKeys, useStoreConfig } from '../../hooks/useCatalogData';
import { storeConfigSchema } from '../../schemas/adminSchemas';
import { updateStoreConfig } from '../../services/storeService';
import { formatPaymentMethodLabel } from '../../services/whatsappService';
import type { PaymentMethod } from '../../types/store';
import { parseBRLToCents } from '../../utils/currency';

const ALL_PAYMENT_METHODS: PaymentMethod[] = [
  'pix',
  'credit_card',
  'debit_card',
  'cash',
  'infinitepay',
];

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const storeQuery = useStoreConfig();

  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [address, setAddress] = useState('');
  const [openingHoursText, setOpeningHoursText] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [pickupEnabled, setPickupEnabled] = useState(true);
  const [deliveryFeeText, setDeliveryFeeText] = useState('0,00');
  const [minOrderText, setMinOrderText] = useState('0,00');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([
    'pix',
    'cash',
  ]);
  const [pixKey, setPixKey] = useState('');
  const [infinitePayHandle, setInfinitePayHandle] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!storeQuery.data) return;
    const cfg = storeQuery.data;
    setName(cfg.name);
    setLegalName(cfg.legalName);
    setCnpj(cfg.cnpj);
    setWhatsappNumber(cfg.whatsappNumber);
    setAddress(cfg.address);
    setOpeningHoursText(cfg.openingHoursText);
    setIsOpen(cfg.isOpen);
    setDeliveryEnabled(cfg.deliveryEnabled);
    setPickupEnabled(cfg.pickupEnabled);
    setDeliveryFeeText(centsToInput(cfg.deliveryFee));
    setMinOrderText(centsToInput(cfg.minOrderValue));
    setPaymentMethods(cfg.paymentMethods);
    setPixKey(cfg.pixKey);
    setInfinitePayHandle(cfg.infinitePayHandle ?? '');
  }, [storeQuery.data]);

  const togglePaymentMethod = (method: PaymentMethod) => {
    setPaymentMethods((prev) =>
      prev.includes(method)
        ? prev.filter((item) => item !== method)
        : [...prev, method],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSavedNotice(false);

    const deliveryFee = parseBRLToCents(deliveryFeeText) ?? 0;
    const minOrderValue = parseBRLToCents(minOrderText) ?? 0;

    const validated = storeConfigSchema.safeParse({
      name,
      legalName,
      cnpj,
      whatsappNumber,
      address,
      openingHoursText,
      isOpen,
      deliveryEnabled,
      pickupEnabled,
      deliveryFee,
      minOrderValue,
      paymentMethods,
      pixKey,
      infinitePayHandle,
    });

    if (!validated.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of validated.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await updateStoreConfig(validated.data);
      await queryClient.invalidateQueries({
        queryKey: catalogQueryKeys.storeConfig,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch {
      setErrors({ form: 'Não foi possível salvar as configurações da loja.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Configurações da Loja">
      <form
        onSubmit={handleSubmit}
        className="max-w-3xl space-y-5 rounded-3xl border border-border-soft bg-surface-card p-5 sm:p-6"
        noValidate
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
            isOpen
              ? 'border-emerald-200 bg-emerald-50'
              : 'border-amber-200 bg-amber-50'
          }`}
        >
          <div>
            <p className="text-sm font-extrabold text-ink">
              Status de funcionamento
            </p>
            <p className="text-xs text-ink-muted">
              {isOpen
                ? 'A loja está aberta e recebendo novos pedidos.'
                : 'A loja está fechada; clientes só visualizam o cardápio.'}
            </p>
          </div>
          <Button
            variant={isOpen ? 'secondary' : 'primary'}
            onClick={() => setIsOpen((v) => !v)}
          >
            {isOpen ? 'Fechar loja' : 'Abrir loja agora'}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="cfg-name"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Nome da loja *
            </label>
            <input
              id="cfg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-700">{errors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="cfg-legal"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Razão social *
            </label>
            <input
              id="cfg-legal"
              type="text"
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="cfg-cnpj"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              CNPJ *
            </label>
            <input
              id="cfg-cnpj"
              type="text"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="cfg-wa"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              WhatsApp oficial (somente dígitos com DDI 55)
            </label>
            <input
              id="cfg-wa"
              type="tel"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="5564999999999"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm"
            />
            {errors.whatsappNumber && (
              <p className="mt-1 text-xs text-red-700">
                {errors.whatsappNumber}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="cfg-hours"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Horário de funcionamento
            </label>
            <input
              id="cfg-hours"
              type="text"
              value={openingHoursText}
              onChange={(e) => setOpeningHoursText(e.target.value)}
              placeholder="Ex.: Seg a Sáb, 08h às 19h"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="cfg-address"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Endereço completo *
            </label>
            <input
              id="cfg-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm"
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-border-soft pt-4">
          <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">
            Entrega, Retirada e Valores
          </p>

          <div className="flex flex-wrap gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={deliveryEnabled}
                onChange={(e) => setDeliveryEnabled(e.target.checked)}
                className="h-4 w-4 accent-brand-primary"
              />
              Aceitar Entrega
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={pickupEnabled}
                onChange={(e) => setPickupEnabled(e.target.checked)}
                className="h-4 w-4 accent-brand-primary"
              />
              Aceitar Retirada no balcão
            </label>
          </div>
          {errors.deliveryEnabled && (
            <p className="text-xs text-red-700">{errors.deliveryEnabled}</p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cfg-fee"
                className="mb-1 block text-xs font-semibold text-ink"
              >
                Taxa de entrega (R$)
              </label>
              <input
                id="cfg-fee"
                type="text"
                inputMode="decimal"
                value={deliveryFeeText}
                onChange={(e) => setDeliveryFeeText(e.target.value)}
                className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="cfg-min"
                className="mb-1 block text-xs font-semibold text-ink"
              >
                Pedido mínimo (R$)
              </label>
              <input
                id="cfg-min"
                type="text"
                inputMode="decimal"
                value={minOrderText}
                onChange={(e) => setMinOrderText(e.target.value)}
                className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-border-soft pt-4">
          <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">
            Formas de pagamento
          </p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ALL_PAYMENT_METHODS.map((method) => (
              <label
                key={method}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-border-soft bg-surface p-2.5 text-xs font-semibold"
              >
                <input
                  type="checkbox"
                  checked={paymentMethods.includes(method)}
                  onChange={() => togglePaymentMethod(method)}
                  className="accent-brand-primary"
                />
                {formatPaymentMethodLabel(method)}
              </label>
            ))}
          </div>
          {errors.paymentMethods && (
            <p className="text-xs text-red-700">{errors.paymentMethods}</p>
          )}

          <div>
            <label
              htmlFor="cfg-pix"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Chave Pix (opcional — Pix Copia e Cola no plano Spark)
            </label>
            <input
              id="cfg-pix"
              type="text"
              value={pixKey}
              onChange={(e) => setPixKey(e.target.value)}
              placeholder="Deixe vazio se não desejar exibir"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm"
            />
          </div>

          <div className="rounded-2xl border border-border-soft bg-surface p-3.5">
            <label
              htmlFor="cfg-infinitepay"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              InfiniteTag — Checkout Online InfinitePay (opcional • requer plano
              Firebase Blaze / Cloud Functions)
            </label>
            <input
              id="cfg-infinitepay"
              type="text"
              value={infinitePayHandle}
              onChange={(e) => setInfinitePayHandle(e.target.value)}
              placeholder="Ex.: kitandellas (sem o símbolo $)"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface-card px-3 text-sm"
            />
            {errors.infinitePayHandle && (
              <p className="mt-1 text-xs text-red-700">
                {errors.infinitePayHandle}
              </p>
            )}
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted">
              No plano gratuito Spark, os clientes continuam usando normalmente
              Pix Copia e Cola, cartão na maquininha e dinheiro. O botão de
              pagamento online só aparece no checkout quando a InfiniteTag e as
              Cloud Functions estiverem configuradas.
            </p>
          </div>
        </div>

        {errors.form && (
          <p className="text-xs font-semibold text-red-700">{errors.form}</p>
        )}

        {savedNotice && (
          <p className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            Configurações salvas com sucesso!
          </p>
        )}

        <div className="flex justify-end border-t border-border-soft pt-4">
          <Button type="submit" size="lg" loading={saving}>
            <Save className="h-4 w-4" />
            Salvar configurações
          </Button>
        </div>
      </form>
    </AdminLayout>
  );
}
