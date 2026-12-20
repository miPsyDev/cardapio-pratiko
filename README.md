# Cardápio Prátiko

Aplicação web de cardápio digital, pedidos online e painel administrativo, desenvolvida com **React + TypeScript + Vite + Tailwind CSS + Firebase**.

Projetada inicialmente para **A Kitandellas Lanchonete Caseira** com arquitetura desacoplada (`storeConfig/main` e camada `src/services/`), pronta para operar no plano gratuito **Firebase Spark** e preparada para evoluções futuras (como múltiplos estabelecimentos e pagamento online integrado).

---

## Funcionalidades

### Catálogo Público (`/`)
- **Identidade e informações da loja:** cabeçalho com status de funcionamento (Aberto/Fechado), horários e página de privacidade (`/privacidade`).
- **Busca instantânea:** filtro no cardápio com normalização de acentos e maiúsculas/minúsculas.
- **Navegação organizada:** seções de **Destaques**, **Especial do Dia**, categorias (`/c/:categorySlug`) e página de produto (`/p/:productSlug`).
- **Produtos completos:** preço regular e promocional, selo de desconto, variações obrigatórias (ex.: tamanhos/sabores) e campo de observações.
- **Sacola persistente:** estado salvo no `localStorage` (Zustand) com cálculo em centavos e revalidação antes do envio.
- **Checkout e pedidos (`/checkout` e `/pedido-confirmado`):**
  - Escolha entre **Entrega** ou **Retirada**.
  - Validação com **Zod**, cooldown anti-spam e registro do pedido no Cloud Firestore.
  - Pagamento via **Pix Copia e Cola / QR Code**, cartão na maquininha ou dinheiro (com troco), além de envio formatado do pedido para o **WhatsApp**.
  - Suporte opcional ao **Checkout Integrado da InfinitePay** via Cloud Functions (requer plano Firebase Blaze).

### Painel Administrativo (`/admin`)
- **Bundle isolado:** rotas administrativas carregadas sob demanda com `React.lazy()`.
- **Autenticação exclusiva:** login via Firebase Authentication (`/admin/login`) com validação de administradores autorizados nas regras do Firestore.
- **Gestão de pedidos (`/admin`):** acompanhamento em tempo real (`onSnapshot`), atualização de status, detalhes do pedido e atalho para contato via WhatsApp.
- **Gestão do cardápio:** CRUD de produtos (`/admin/produtos`) com toggle rápido de disponibilidade e CRUD de categorias (`/admin/categorias`).
- **Configurações da loja (`/admin/configuracoes`):** controle de abertura/fechamento, entrega/retirada, taxa de entrega, pedido mínimo, WhatsApp, chave Pix e dados operacionais.

---

## Tecnologias

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React
- **Roteamento e Estado:** React Router DOM, TanStack Query, Zustand, Zod
- **Backend / Infraestrutura:** Firebase Authentication, Cloud Firestore (com Security Rules e índices), Firebase Hosting
- **Extras:** `qrcode` (QR Code Pix), `sharp` (otimização de imagens para WebP), Firebase Cloud Functions v2 (opcional em `functions/`)

---

## Estrutura do Projeto

```text
cardapio-pratiko/
├── docs/                  # Especificação técnica e créditos/licenças de imagens
├── functions/             # Cloud Functions v2 opcionais (integração InfinitePay / plano Blaze)
├── public/                # Manifesto PWA e assets públicos (logos e imagens WebP otimizadas)
├── scripts/               # Script de otimização de imagens de produtos (sharp)
├── src/
│   ├── components/        # Componentes de catálogo, admin e UI base
│   ├── config/            # Inicialização Firebase e constantes
│   ├── hooks/             # Hooks de autenticação admin e carregamento do catálogo
│   ├── pages/             # Páginas públicas (/catalog) e administrativas (/admin)
│   ├── routes/            # Rotas públicas e rotas admin com lazy loading
│   ├── schemas/           # Validações Zod (checkout e painel admin)
│   ├── services/          # Camada desacoplada de acesso ao Firestore, WhatsApp e InfinitePay
│   ├── stores/            # Store Zustand do carrinho persistente
│   ├── types/             # Tipagens TypeScript (store, catalog, order)
│   └── utils/             # Utilitários (moeda, slug, normalização, Pix payload, imagens)
├── .env.example           # Modelo de variáveis de ambiente
├── firebase.json          # Configuração de Hosting, Rules e Indexes
├── firestore.rules        # Regras de segurança do Cloud Firestore
└── firestore.indexes.json # Índices compostos do Cloud Firestore
```

---

## Como Rodar Localmente

### Pré-requisitos
- Node.js 20+ (recomendado Node 22 para `functions/`)
- Conta/projeto configurado no Firebase com Authentication (e-mail/senha) e Cloud Firestore habilitados

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar variáveis de ambiente

Copie o arquivo `.env.example` para `.env.local` e preencha com as credenciais do seu Firebase Web App:

```bash
cp .env.example .env.local
```

Variáveis em `.env.local`:

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=

# Opcional (requer plano Firebase Blaze + Cloud Functions publicadas)
VITE_INFINITEPAY_CREATE_LINK_URL=
VITE_INFINITEPAY_CHECK_PAYMENT_URL=
```

> O arquivo `.env.local` está listado no `.gitignore` e nunca deve ser versionado.

### 3. Iniciar o servidor de desenvolvimento

```bash
npm run dev
```

---

## Scripts Disponíveis

Na raiz do projeto:

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento Vite |
| `npm run typecheck` | Executa a verificação de tipos TypeScript (`tsc -b --noEmit`) |
| `npm run build` | Compila TypeScript e gera o build de produção em `dist/` |
| `npm run preview` | Pré-visualiza localmente o build de produção |
| `npm run images:optimize` | Converte e otimiza imagens de `raw-products/` para WebP em `public/assets/products/` |

Na pasta `functions/` (opcional, plano Blaze):

```bash
cd functions
npm install
npm run typecheck
npm run build
```

---

## Deploy no Firebase

Com o Firebase CLI autenticado e o projeto selecionado (`.firebaserc`):

```bash
npm run build
firebase deploy --only hosting,firestore:rules,firestore:indexes
```

---

## Documentação Adicional

- [Especificação Técnica do MVP](docs/CARDAPIO-PRATIKO-MVP-ESPECIFICACAO-REVISAO-TECNICA.md)
- [Créditos e Licenças das Imagens](docs/IMAGENS-CREDITOS-LICENCAS.md)
