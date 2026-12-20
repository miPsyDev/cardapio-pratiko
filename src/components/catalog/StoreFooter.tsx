import { Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import type { StoreConfig } from '../../types/store';

interface StoreFooterProps {
  store: StoreConfig;
  hasCartBar?: boolean;
}

export function StoreFooter({ store, hasCartBar = false }: StoreFooterProps) {
  return (
    <footer
      className={`mt-10 border-t-2 border-brand-primary bg-brand-dark text-xs text-white/75 ${
        hasCartBar ? 'pb-24' : 'pb-8'
      }`}
    >
      <div className="mx-auto max-w-5xl space-y-3 px-4 pt-6">
        <img
          src="/assets/logo-kitandellas-horizontal-fiel.png"
          alt={store.name}
          className="h-11 w-auto object-contain"
        />

        <div className="space-y-1">
          <p className="font-bold text-white">{store.name}</p>
          <p>
            {store.legalName} — CNPJ: {store.cnpj}
          </p>
          <p>{store.address}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <Link
            to="/privacidade"
            className="inline-flex items-center gap-1.5 font-semibold text-brand-secondary hover:underline"
          >
            <ShieldCheck className="h-4 w-4" />
            Política de Privacidade e LGPD
          </Link>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-white/60 hover:text-white"
          >
            <Lock className="h-3.5 w-3.5" />
            Área administrativa
          </Link>
        </div>
      </div>
    </footer>
  );
}
