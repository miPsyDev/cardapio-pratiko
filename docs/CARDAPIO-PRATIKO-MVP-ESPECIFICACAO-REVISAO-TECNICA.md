# CARDAPIO-PRATIKO-MVP-ESPECIFICACAO-REVISAO-TECNICA.md

**Projeto:** CARDAPIO-PRATIKO (MVP — Loja Única preparada para evolução futura)

**Implantação Inicial:** A Kitandellas Lanchonete Caseira (`68.838.881 MICHELLE VIEIRA DE OLIVEIRA`, CNPJ `68.838.881/0001-58`, `10A Avenida Presidente Vargas, 788, Centro, Goiatuba - GO, CEP 75600-000`)

**Stack Oficial:** React + TypeScript + Vite + Tailwind CSS + Firebase Authentication + Cloud Firestore + Firebase Hosting (Plano Spark)

**Finalidade:** Especificação técnica revisada, segura e consolidada para servir de referência oficial ao desenvolvimento no Google Antigravity IDE.

---

## 1. Diretriz Arquitetural e Classificação de Escopo

**Princípio Obrigatório:** *Desenvolver para uma loja, arquitetar para várias.*

O MVP atende exclusivamente **A Kitandellas Lanchonete Caseira**. Todo dado institucional, visual e operacional é carregado de forma desacoplada (`storeConfig/main` e camada `src/services/`), permitindo que uma futura expansão multi-loja altere apenas o roteamento e o prefixo das coleções, sem reescrever a interface.

### 1.1 OBRIGATÓRIO NO MVP

* **Catálogo Público:**
* Identidade visual própria da Kitandellas (selo circular com mascote, tons quentes de vermelho e amarelo, sem copiar o visual da referência).


* Header com logotipo, nome, status (Aberto/Fechado) e acesso a informações da loja e política de privacidade.


* Busca instantânea com normalização de acentos e caixa (`Buscar no cardápio`).


* Seções de **Destaques**, **Especial do Dia** (com porção, ex.: `Serve 2 pessoas`) e listagem por **Categorias** com visualização completa (`/c/:categorySlug`) e detalhe de produto (`/p/:productSlug`).


* Cards de produtos com preço regular, preço promocional tachado, selo de desconto percentual automático, variações obrigatórias (ex.: `300ml` / `500ml`) e campo de observações.


* Carrinho persistente no `localStorage` com barra inferior fixa, revalidação de catálogo antes do envio e recálculo de totais em centavos.


* Checkout com escolha de **Entrega** ou **Retirada**, validação rigorosa de campos, salvamento do pedido no Firestore e encaminhamento formatado para o **WhatsApp** da Kitandellas.


* Página `/privacidade` com informações claras sobre coleta e uso de dados.


* **Painel Administrativo:**
* Login exclusivo para administrador via Firebase Authentication (sem tela de cadastro público).
* CRUD de categorias (nome, slug, ordem, ativa/inativa).
* CRUD de produtos (dados, preços em centavos, variações, URL de imagem externa ou asset local, flags `isFeatured`/`isDailySpecial`, `active` e toggle rápido `available`).
* Gestão de pedidos recebidos (visualização em tempo real apenas no painel admin, atualização de status e atalho para WhatsApp do cliente).
* Configurações da loja (`storeConfig/main`).


* **Segurança e Custos:**
* Firestore Security Rules completas com validação de schema, bloqueio de leitura pública de pedidos e controle de acesso administrativo baseado em UID autorizado.
* Operação 100% compatível com o plano gratuito **Firebase Spark** (sem Cloud Functions, sem Firebase Storage obrigatório, sem pagamentos online).



### 1.2 RECOMENDADO, MAS NÃO BLOQUEANTE

* Impressão de comanda no painel administrativo via `window.print()` com folha de estilo `@media print` (58mm/80mm).
* Alerta sonoro discreto no painel `/admin` quando chegar um novo pedido.
* Cooldown de envio no checkout (ex.: 30 segundos após envio bem-sucedido) e campo *honeypot* invisível para reduzir spam básico.
* Manifesto PWA básico (`manifest.json`) para atalho na tela inicial do celular.
* Ativação do **Firebase App Check** com reCAPTCHA v3 (verificar disponibilidade e cotas atuais no plano Spark antes de habilitar).

### 1.3 FUTURO, FORA DO MVP

* Arquitetura multi-loja funcional, superadministrador, cadastro de múltiplos estabelecimentos e autenticação multi-tenant.
* Sistema de assinaturas, cobrança ou pagamentos online integrados (Pix dinâmico/cartão com webhook).
* Cloud Functions para recálculo server-side de preços, geração de código sequencial confiável e rate limiting por IP.
* Upload direto de imagens com Firebase Storage ou CDN dedicada.
* Cupons de desconto, programa de fidelidade, upsell automático, relatórios financeiros/CRM e notificações Push (FCM).

---

## 2. Arquitetura Revisada e Estrutura de Pastas

### 2.1 Decisões de Arquitetura

* **Isolamento do Bundle Admin:** Todas as rotas `/admin/*` devem ser carregadas com `React.lazy()` para que clientes do catálogo não baixem código administrativo.
* **Camada de Serviços Desacoplada:** Nenhum componente React acessa o SDK do Firestore diretamente. Todas as operações passam por `src/services/`, facilitando uma futura migração para caminhos multi-loja.
* **Leitura Eficiente no Catálogo:** A loja pública utiliza `getDocs` / `getDoc` com cache em memória (TanStack Query com `staleTime` de 5 minutos), evitando listeners `onSnapshot` para economizar leituras no plano Spark. O `onSnapshot` é utilizado **exclusivamente** na tela `/admin` de gestão de pedidos.

### 2.2 Estrutura de Pastas

```text
cardapio-pratiko/
├── public/
│   ├── manifest.json
│   └── assets/
│       ├── logo-kitandellas.png
│       ├── placeholder-produto.svg
│       └── products/                # Fotos próprias estáticas da Kitandellas (opcional)
├── src/
│   ├── config/
│   │   ├── firebase.ts              # Inicialização Auth e Firestore (sem Storage)
│   │   └── constants.ts             # Limites de validação (tamanhos, máx. itens)
│   ├── types/
│   │   ├── store.ts                 # StoreConfig
│   │   ├── catalog.ts               # Category, Product, ProductVariant
│   │   └── order.ts                 # Order, OrderItem, OrderStatus
│   ├── schemas/                     # Schemas Zod (checkout, produto, categoria, config)
│   │   ├── checkoutSchema.ts
│   │   └── adminSchemas.ts
│   ├── services/
│   │   ├── storeService.ts          # Leitura/escrita de storeConfig/main
│   │   ├── catalogService.ts        # Leitura pública (active==true) e CRUD admin
│   │   ├── orderService.ts          # Criação de pedido (público) e leitura/gestão (admin)
│   │   └── whatsappService.ts       # Formatação da mensagem e link wa.me
│   ├── stores/
│   │   └── useCartStore.ts          # Carrinho persistente no localStorage (Zustand)
│   ├── utils/
│   │   ├── currency.ts              # Formatação centavos -> "R$ 9,90"
│   │   ├── slugify.ts               # Geração de slugs amigáveis
│   │   ├── normalize.ts             # Remoção de acentos para busca
│   │   └── imageValidation.ts       # Validação de URL https e extensões aceitas
│   ├── components/
│   │   ├── ui/                      # Button, Input, Modal, BottomSheet, Badge, Skeleton
│   │   ├── catalog/                 # StoreHeader, SearchBar, CategoryNav, ProductCard,
│   │   │                            # ProductDetailModal, CartBar, StoreFooter, ProductImage
│   │   └── admin/                   # AdminLayout, OrderCard, OrderDetailModal,
│   │                                # ProductForm, CategoryForm
│   ├── pages/
│   │   ├── catalog/                 # HomePage, CategoryPage, ProductPage,
│   │   │                            # CheckoutPage, OrderConfirmationPage, PrivacyPage
│   │   └── admin/                   # LoginPage, OrdersPage, ProductsPage,
│   │                                # CategoriesPage, SettingsPage
│   ├── routes/
│   │   ├── AppRoutes.tsx
│   │   └── PrivateRoute.tsx
│   ├── App.tsx
│   └── main.tsx
├── firestore.rules                  # Regras de segurança revisadas
├── firestore.indexes.json           # Índices compostos necessários
└── firebase.json

```

---

## 3. Modelo de Dados Coerente (Firestore — Loja Única)

Todas as coleções residem na raiz do Firestore. Todos os valores monetários são armazenados como **números inteiros em centavos** (ex.: `990` = `R$ 9,90`).

```typescript
// Coleção: admins (documento ID = UID do administrador no Firebase Auth)
// Criado manualmente no Console do Firebase. Sem escrita via app.
export interface AdminUser {
  email: string;
  role: 'admin';
  active: boolean;
}

// Coleção: storeConfig (documento único: "main")
export interface StoreConfig {
  name: string;                  // "A Kitandellas Lanchonete Caseira"
  legalName: string;             // "68.838.881 MICHELLE VIEIRA DE OLIVEIRA"
  cnpj: string;                  // "68.838.881/0001-58"
  whatsappNumber: string;        // Somente dígitos com DDI (a confirmar)
  address: string;               // "10A Avenida Presidente Vargas, 788, Centro, Goiatuba - GO"
  openingHoursText: string;      // Texto informativo de horários (a confirmar)
  isOpen: boolean;               // Controle manual Aberto/Fechado
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFee: number;           // Em centavos (>= 0)
  minOrderValue: number;         // Em centavos (>= 0)
  paymentMethods: Array<'pix' | 'credit_card' | 'debit_card' | 'cash'>;
  pixKey: string;                // Opcional (vazio se não configurado)
  updatedAt: number;             // Timestamp (ms)
}

// Coleção: categories
export interface Category {
  id: string;
  name: string;                  // Máx. 60 caracteres
  slug: string;                  // Máx. 80 caracteres
  order: number;                 // Inteiro >= 0
  active: boolean;               // false = oculta no catálogo público
}

// Coleção: products
export interface ProductVariant {
  id: string;
  name: string;                  // Ex.: "300ml", "500ml"
  price: number;                 // Inteiro em centavos (> 0)
  promotionalPrice?: number | null;
  available: boolean;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;                  // Máx. 100 caracteres
  slug: string;
  description: string;           // Máx. 500 caracteres
  imageUrl: string;              // URL https:// válida ou caminho "/assets/..." ou ""
  price: number;                 // Inteiro em centavos (> 0)
  promotionalPrice?: number | null;
  hasVariants: boolean;
  variantLabel?: string;         // Ex.: "Escolha o tamanho"
  variants?: ProductVariant[];
  servesCount?: number | null;   // Ex.: 2 ("Serve 2 pessoas")
  isFeatured: boolean;
  isDailySpecial: boolean;
  available: boolean;            // false = aparece como Esgotado e bloqueia adição
  active: boolean;               // false = não aparece no catálogo público
  order: number;
}

// Coleção: orders
export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export interface OrderItem {
  productId: string;
  productName: string;           // Snapshot no momento da compra
  variantId: string | null;
  variantName: string | null;    // Snapshot no momento da compra
  unitPrice: number;             // Snapshot em centavos (> 0)
  quantity: number;              // Inteiro entre 1 e 50
  notes: string;                 // Máx. 200 caracteres
  subtotal: number;              // unitPrice * quantity (> 0)
}

export interface Order {
  id: string;
  orderNumber: string;           // Ex.: "KIT-4821"
  customerName: string;          // 2 a 80 caracteres
  customerPhone: string;         // 10 a 15 dígitos
  fulfillmentType: 'delivery' | 'pickup';
  deliveryAddress: string;       // Obrigatório se delivery (máx. 250 chars); "" se pickup
  items: OrderItem[];            // 1 a 30 itens distintos
  subtotal: number;              // Inteiro > 0
  deliveryFee: number;           // Inteiro >= 0
  total: number;                 // Inteiro == subtotal + deliveryFee
  paymentMethod: 'pix' | 'credit_card' | 'debit_card' | 'cash';
  changeFor: number | null;      // Inteiro > 0 ou null (apenas se cash)
  status: OrderStatus;           // Obrigatoriamente 'pending' na criação
  createdAt: number;             // Timestamp (ms) ou serverTimestamp()
}

```

---

## 4. Regras de Segurança do Firestore (Revisadas e Completas)

As regras abaixo eliminam as vulnerabilidades da versão anterior:

1. **Verificação real de administrador:** Não basta `request.auth != null`; o UID precisa existir e estar ativo na coleção `admins` (criada manualmente no console do Firebase).
2. **Privacidade total dos pedidos:** Visitantes **não podem ler, listar, editar ou excluir** nenhum documento em `orders`. A tela de confirmação pós-pedido exibe o resumo mantido em memória na sessão do navegador, sem consultar o Firestore novamente.
3. **Validação estrita na criação de pedidos:** Valida campos permitidos (`hasOnly`), campos obrigatórios (`hasAll`), tipos, tamanhos máximos, faixa de valores numéricos, status inicial obrigatoriamente `'pending'` e coerência aritmética (`total == subtotal + deliveryFee`).

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Função auxiliar: valida se o usuário autenticado é um administrador autorizado
    function isAdmin() {
      return request.auth != null
        && exists(/databases/$(database)/documents/admins/$(request.auth.uid))
        && get(/databases/$(database)/documents/admins/$(request.auth.uid)).data.active == true;
    }

    // Coleção de administradores: gerenciada apenas pelo Console do Firebase
    match /admins/{adminId} {
      allow read: if request.auth != null && request.auth.uid == adminId;
      allow write: if false;
    }

    // Configurações da loja: leitura pública, escrita somente admin
    match /storeConfig/{docId} {
      allow read: if docId == 'main';
      allow write: if isAdmin() && docId == 'main';
    }

    // Categorias: público lê apenas ativas; admin lê e gerencia todas
    match /categories/{categoryId} {
      allow read: if isAdmin() || resource.data.active == true;
      allow create, update, delete: if isAdmin();
    }

    // Produtos: público lê apenas ativos; admin lê e gerencia todos
    match /products/{productId} {
      allow read: if isAdmin() || resource.data.active == true;
      allow create, update, delete: if isAdmin();
    }

    // Validação de criação de pedido pelo cliente público
    function isValidNewOrder(data) {
      return data.keys().hasOnly([
          'orderNumber', 'customerName', 'customerPhone', 'fulfillmentType',
          'deliveryAddress', 'items', 'subtotal', 'deliveryFee', 'total',
          'paymentMethod', 'changeFor', 'status', 'createdAt'
        ])
        && data.keys().hasAll([
          'orderNumber', 'customerName', 'customerPhone', 'fulfillmentType',
          'deliveryAddress', 'items', 'subtotal', 'deliveryFee', 'total',
          'paymentMethod', 'changeFor', 'status', 'createdAt'
        ])
        && data.status == 'pending'
        && data.orderNumber is string && data.orderNumber.size() >= 4 && data.orderNumber.size() <= 20
        && data.customerName is string && data.customerName.size() >= 2 && data.customerName.size() <= 80
        && data.customerPhone is string && data.customerPhone.size() >= 10 && data.customerPhone.size() <= 15
        && data.fulfillmentType in ['delivery', 'pickup']
        && data.deliveryAddress is string
        && (
          (data.fulfillmentType == 'pickup' && data.deliveryAddress.size() <= 250)
          || (data.fulfillmentType == 'delivery' && data.deliveryAddress.size() >= 5 && data.deliveryAddress.size() <= 250)
        )
        && data.items is list && data.items.size() >= 1 && data.items.size() <= 30
        && data.subtotal is int && data.subtotal > 0 && data.subtotal <= 5000000
        && data.deliveryFee is int && data.deliveryFee >= 0 && data.deliveryFee <= 500000
        && data.total is int && data.total == data.subtotal + data.deliveryFee
        && data.paymentMethod in ['pix', 'credit_card', 'debit_card', 'cash']
        && (data.changeFor == null || (data.changeFor is int && data.changeFor > 0 && data.changeFor <= 5000000))
        && data.createdAt == request.time;
    }

    // Pedidos: público apenas cria com validação estrita; somente admin lê e atualiza
    match /orders/{orderId} {
      allow create: if isValidNewOrder(request.resource.data);
      allow read, delete: if isAdmin();
      allow update: if isAdmin()
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status'])
        && request.resource.data.status in ['pending', 'preparing', 'out_for_delivery', 'completed', 'cancelled'];
    }

    // Bloqueio padrão para qualquer outra coleção não prevista
    match /{document=**} {
      allow read, write: if false;
    }
  }
}

```

### 4.1 Limitações Conhecidas das Firestore Rules (Sem Servidor no Spark)

* **Integridade Financeira dos Preços:** Firestore Security Rules **não permitem iterar sobre arrays (`items`)** para consultar cada `productId` na coleção `products` e recalcular preços no servidor. Portanto, **a validação no navegador não garante integridade financeira absoluta** contra um usuário mal-intencionado que manipule requisições HTTP.
* **Mitigação Segura no MVP:** Como o pedido não é pago online e sempre passa pelo atendimento humano da Kitandellas (Painel Admin + WhatsApp), o atendente valida os itens e valores antes de confirmar o preparo.
* **Rate Limiting / Anti-Spam:** Firestore Rules não possuem controle de taxa por IP. Como mitigação sem custo no MVP, utilizar bloqueio de clique duplo, cooldown no navegador e avaliar a ativação do **Firebase App Check**.

---

## 5. Carrinho Persistente e Fluxo Completo de Pedidos

### 5.1 Regras do Carrinho (`localStorage`)

* O `localStorage` existe exclusivamente para **persistência da experiência do usuário** (não perder a sacola ao recarregar a página), **nunca como fonte confiável de valores comerciais**.
* **Identificação Única do Item no Carrinho:** Chave composta por `${productId}__${variantId || 'base'}__${normalizedNotes}` para diferenciar corretamente variações (ex.: *Creme de Maracujá 300ml* vs *500ml*) e observações distintas.
* **Seleção Obrigatória de Variação:** Produtos com `hasVariants: true` não podem ser adicionados diretamente pelo botão `+` do card; exigem abertura do modal/drawer e escolha explícita de uma variação disponível.
* **Bloqueio de Itens Indisponíveis/Inativos:** Produtos com `active: false` não são exibidos no catálogo. Produtos com `available: false` (esgotados) exibem selo "Esgotado" e têm o botão de adição desabilitado.
* **Revalidação Obrigatória no Checkout:** Ao abrir `/checkout` e imediatamente antes de gravar o pedido, a aplicação consulta o estado mais recente do catálogo (`products` e `storeConfig`), atualiza preços alterados, sinaliza/remove itens que ficaram esgotados ou inativos e **recalcula todos os subtotais e o total final em centavos**.

### 5.2 Fluxo de Criação e Encaminhamento do Pedido

1. **Revisão da Sacola:** Cliente confere itens, quantidades, observações e valida o pedido mínimo (se configurado).
2. **Dados do Cliente e Modalidade:** Preenche nome, telefone (WhatsApp), escolhe **Entrega** (com endereço obrigatório) ou **Retirada** (`10A Avenida Presidente Vargas, 788, Centro, Goiatuba - GO`) e seleciona a forma de pagamento (com campo de troco opcional se dinheiro).


3. **Validação e Envio:**
* Validação de schema com Zod no formulário e trava de botão (`isSubmitting`) para evitar pedidos duplicados.
* Revalidação final de `isOpen`, disponibilidade e preços.
* Gravação do documento em `orders` com `status: 'pending'`, `createdAt: serverTimestamp()` e snapshot dos nomes, variações e preços.


4. **Confirmação e WhatsApp:**
* O carrinho é limpo e o cliente é redirecionado para `/pedido-confirmado` (recebendo os dados do pedido via `location.state` do React Router, sem precisar ler `orders` no Firestore).
* Exibe resumo do pedido, código `KIT-XXXX`, aviso de que o pedido será confirmado pelo atendimento e botão principal para abrir o **WhatsApp** (`[https://wa.me/](https://wa.me/){whatsappNumber}?text=...`) com a mensagem estruturada.



---

## 6. Estratégia de Imagens (Sem Firebase Storage Obrigatório)

* **Fora do MVP:** Upload direto para Firebase Storage (devido à exigência de plano Blaze para novos projetos).
* **Fontes de Imagem Aceitas no MVP:**
1. **Assets locais do projeto:** Imagens próprias da Kitandellas salvas em `public/assets/products/` (hospedadas gratuitamente junto ao Firebase Hosting).
2. **URLs externas (`https://`):** Cadastradas no campo `imageUrl` do painel admin, com validação de protocolo `https://` e extensões comuns (`.jpg`, `.jpeg`, `.png`, `.webp`).


* *Nota:* Não se deve assumir que serviços externos gratuitos de hospedagem de imagens serão permanentes ou gratuitos indefinidamente; sempre que possível, priorizar imagens próprias no Hosting.


* **Placeholders e Consistência Visual:**
* Componente dedicado `<ProductImage/>` com proporção fixa (`aspect-square` ou `aspect-[4/3]` e `object-cover`).
* Quando `imageUrl` estiver vazio ou disparar erro de carregamento (`onError`), exibir automaticamente o placeholder padronizado da Kitandellas (`/assets/placeholder-produto.svg`), impedindo imagens quebradas e desalinhamento de layout.



---

## 7. Estratégia de Privacidade e LGPD

Um banner de cookies isolado **não equivale à conformidade completa com a LGPD**. O MVP adota medidas práticas de transparência e minimização, sujeitas à validação do responsável pelo negócio:

* **Página de Política de Privacidade (`/privacidade`):** Acessível no rodapé e no checkout, informando:
* Identificação do controlador dos dados (*68.838.881 MICHELLE VIEIRA DE OLIVEIRA*, CNPJ `68.838.881/0001-58`).


* **Dados coletados:** Apenas nome, telefone (WhatsApp) e endereço de entrega (quando aplicável). **Não coletar** CPF, e-mail ou dados bancários no checkout.
* **Finalidade:** Preparo, entrega/retirada e comunicação sobre o pedido.
* **Armazenamento local:** Explicação clara de que o navegador usa `localStorage` para manter o carrinho.
* **Encaminhamento ao WhatsApp:** Aviso explícito no checkout de que, ao finalizar, o resumo do pedido será enviado via WhatsApp (plataforma de terceiros com política própria).
* **Retenção e Exclusão:** Informar canal de contato (WhatsApp da loja) para o cliente solicitar exclusão de seus dados de pedidos, respeitadas obrigações legais/fiscais aplicáveis.


* **Proteção Técnica:** Pedidos são inacessíveis ao público pelas Firestore Security Rules; apenas o administrador autenticado visualiza os dados dos clientes.
* *Aviso:* Esta especificação implementa boas práticas técnicas, mas **não constitui aconselhamento jurídico nem garante conformidade legal automática**; o texto final da política deve ser aprovado pela responsável da Kitandellas.

---

## 8. Plano Firebase Spark e Controle de Custos

| Serviço | Uso no MVP | Cuidados e Limitações (Plano Spark) |
| --- | --- | --- |
| **Firebase Hosting** | Hospedagem da SPA React/Vite + assets locais | Otimizar imagens locais em WebP para economizar banda de transferência. *(Limites exatos de armazenamento/tráfego a verificar na documentação oficial do Firebase).* |
| **Cloud Firestore** | Catálogo, configurações e pedidos | **Sem `onSnapshot` na loja pública** (usar `getDocs` + cache). Usar `onSnapshot` apenas no `/admin` (com filtro/limite, ex.: últimos 50 pedidos). *(Cotas diárias de leitura/escrita a verificar na documentação oficial).* |
| **Firebase Authentication** | Login do administrador (E-mail/Senha) | Desabilitar criação pública de contas. Uso insignificante frente às cotas gratuitas. |
| **Firebase Storage** | **Não utilizado no MVP** | Evitado para não exigir upgrade para o plano Blaze. |
| **Cloud Functions** | **Não utilizado no MVP** | Exige plano Blaze; mantido fora do escopo do MVP. |

*Qualquer evolução futura envolvendo Cloud Functions, Firebase Storage, envio automatizado de SMS/WhatsApp API ou pagamentos online poderá gerar custos e exigirá aprovação prévia do responsável pelo projeto.*

---

## 9. Informações Comerciais Ainda Pendentes (Não Inventadas)

Os dados institucionais confirmados pelas fontes são: *A Kitandellas Lanchonete Caseira*, Razão Social `68.838.881 MICHELLE VIEIRA DE OLIVEIRA`, CNPJ `68.838.881/0001-58` (Ativo), endereço `10A Avenida Presidente Vargas, 788, Centro, Goiatuba - GO, CEP 75600-000`.

Permanecem **pendentes de confirmação humana** antes da publicação:

1. **Número oficial de WhatsApp** para recebimento de pedidos e atendimento.
2. **Horários de funcionamento** (dias e faixas de horário).
3. **Taxa de entrega** (valor fixo ou política inicial) e **valor de pedido mínimo** (se houver).
4. **Formas de pagamento aceitas** e **chave Pix** oficial (se aplicável).
5. **Higienização final de preços e itens duplicados** observados no cardápio de referência (ex.: *Coca-Cola 1.5L* listada a R$ 14,80 e R$ 14,20; *Coca-Cola Zero Lata 350ml* listada a R$ 6,99 e R$ 7,20).


6. **E-mail do administrador** que será cadastrado manualmente no Firebase Auth e na coleção `admins`.

---

## 10. Checklist de Validação Antes da Publicação

* [ ] Usuário administrador criado manualmente no Firebase Auth e UID cadastrado em `admins/{uid}` com `active: true`.
* [ ] `firestore.rules` e `firestore.indexes.json` publicados e testados no emulador/console:
* [ ] Visitante não autenticado **consegue** ler `storeConfig/main`, `categories` ativas e `products` ativos.
* [ ] Visitante não autenticado **não consegue** ler `orders`, alterar `products` ou criar pedido com `status != 'pending'` ou `total != subtotal + deliveryFee`.


* [ ] Todos os dados pendentes da Seção 9 preenchidos em `/admin/configuracoes`.
* [ ] Cardápio da Kitandellas revisado, sem duplicidades e com variações (`300ml`/`500ml`) testadas.
* [ ] Fluxo completo testado em smartphone real (busca com/sem acento, adição com variação, bloqueio de item esgotado, checkout Entrega e Retirada, salvamento no Firestore, recebimento em tempo real no `/admin` e abertura correta do WhatsApp).
* [ ] Texto da página `/privacidade` revisado e aprovado pela responsável da Kitandellas.
* [ ] Confirmado que o projeto Firebase permanece no plano **Spark** sem cobrança habilitada.

---

## Resumo das Alterações Realizadas em Relação ao Documento Original

1. **Segurança do Firestore corrigida:** Substituída a regra genérica `request.auth != null` por verificação explícita de UID autorizado na coleção `admins`; **removida a leitura pública de pedidos** (que expunha dados pessoais de clientes); adicionadas regras completas de validação de schema, tipos, tamanhos, limites numéricos, `status == 'pending'` e `total == subtotal + deliveryFee`.
2. **Fluxo de confirmação pós-pedido ajustado:** Como visitantes não leem mais `orders`, a tela de confirmação passa a usar os dados em memória da sessão (`location.state`) em vez de consultar `/pedido/:orderId` no Firestore.
3. **Realismo sobre integridade financeira e `localStorage`:** Deixado explícito que validação no navegador e `localStorage` não garantem integridade financeira sem servidor, e que a conferência humana no atendimento (Painel + WhatsApp) é a barreira operacional no Spark.
4. **Firebase Storage removido do MVP:** Retirado `storageService.ts` e `storage.rules` do escopo obrigatório, substituídos por estratégia segura de assets locais + URLs externas validadas + componente `<ProductImage/>` com fallback.
5. **Privacidade e LGPD aprofundadas:** Substituído o foco apenas em banner de cookies por estratégia completa com página `/privacidade`, minimização de dados, aviso de terceiros (WhatsApp) e ressalva de aprovação humana/jurídica.
6. **Estrutura de priorização em 3 níveis:** Requisitos reorganizados em *Obrigatório no MVP*, *Recomendado (não bloqueante)* e *Futuro (fora do MVP)*, com checklist de validação pré-publicação.

### Decisões que Ainda Dependem de Confirmação Humana

* Confirmação do **WhatsApp oficial**, **horários**, **taxa de entrega**, **pedido mínimo**, **formas de pagamento/chave Pix** e **preços corretos dos itens duplicados** (Seção 9).
* Aprovação do texto final da **Política de Privacidade** pela responsável da Kitandellas.
* Verificação das cotas atuais do **Firebase Spark** e decisão sobre ativar ou não o **Firebase App Check** nesta primeira entrega.
