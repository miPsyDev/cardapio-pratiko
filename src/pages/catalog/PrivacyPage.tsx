import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { StoreFooter } from '../../components/catalog/StoreFooter';
import { StoreHeader } from '../../components/catalog/StoreHeader';
import { useStoreConfig } from '../../hooks/useCatalogData';
import { DEFAULT_STORE_CONFIG } from '../../services/storeService';

export function PrivacyPage() {
  const storeQuery = useStoreConfig();
  const store = storeQuery.data ?? DEFAULT_STORE_CONFIG;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <StoreHeader store={store} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao cardápio
        </Link>

        <article className="mt-4 space-y-5 rounded-3xl border border-border-soft bg-surface-card p-5 text-sm leading-relaxed text-ink sm:p-8">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-brand-primary" />
            <h1 className="text-xl font-extrabold text-ink">
              Política de Privacidade
            </h1>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-ink">
              1. Controlador dos Dados
            </h2>
            <p className="text-ink-muted">
              Este cardápio digital pertence a{' '}
              <strong className="text-ink">{store.name}</strong> (
              {store.legalName}, CNPJ {store.cnpj}), localizada em{' '}
              {store.address}.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-ink">
              2. Dados Coletados e Minimização
            </h2>
            <p className="text-ink-muted">
              Coletamos apenas os dados estritamente necessários para receber,
              preparar e entregar seu pedido:
            </p>
            <ul className="list-disc space-y-1 pl-5 text-ink-muted">
              <li>Nome para identificação do pedido;</li>
              <li>Telefone/WhatsApp para contato e confirmação;</li>
              <li>
                Endereço de entrega (somente quando você escolhe a modalidade
                Entrega).
              </li>
            </ul>
            <p className="text-ink-muted">
              <strong className="text-ink">Não coletamos</strong> CPF, e-mail,
              senhas nem dados de cartão ou conta bancária neste cardápio.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-ink">
              3. Finalidade e Acesso Restrito
            </h2>
            <p className="text-ink-muted">
              Seus dados são utilizados exclusivamente para preparo, entrega ou
              retirada e comunicação sobre o pedido. Os registros de pedidos não
              são públicos e só podem ser visualizados pela administração
              autorizada da {store.name}.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-ink">
              4. Armazenamento Local no Navegador
            </h2>
            <p className="text-ink-muted">
              Utilizamos o armazenamento local do seu navegador (
              <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
                localStorage
              </code>
              ) exclusivamente para manter os itens da sua sacola caso a página
              seja recarregada. Você pode limpar sua sacola ou os dados do
              navegador a qualquer momento.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-ink">
              5. Encaminhamento para o WhatsApp
            </h2>
            <p className="text-ink-muted">
              Ao concluir o pedido, você pode abrir o resumo diretamente no
              WhatsApp para atendimento humano. O WhatsApp é um serviço de
              terceiros com termos e política de privacidade próprios.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-ink">
              6. Retenção e Solicitação de Exclusão
            </h2>
            <p className="text-ink-muted">
              Você pode solicitar informações ou a exclusão dos dados dos seus
              pedidos diretamente pelo WhatsApp oficial da {store.name},
              respeitadas eventuais obrigações legais e fiscais aplicáveis.
            </p>
          </section>
        </article>
      </main>

      <StoreFooter store={store} />
    </div>
  );
}
