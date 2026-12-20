#!/usr/bin/env node
/**
 * Pipeline local de otimização e mapeamento exato de imagens de produtos do CARDAPIO-PRATIKO.
 * Compatível com Firebase Spark (assets estáticos no Firebase Hosting, sem Firebase Storage).
 *
 * Regras de casamento:
 * - Correspondência 100% exata pelo slug completo do produto (sem substring parcial
 *   como includes/startsWith que misturaria "pastel" com "pastelao-de-carne").
 * - Dicionário explícito de aliases (PRODUCT_SLUG_ALIASES) para variações conhecidas
 *   de grafia (ex.: h20 / h2o / h2oh -> h2oh-limoneto-500ml).
 *
 * Uso:
 *   npm run images:optimize
 *   npm run images:optimize -- --report-only
 *   npm run images:optimize -- --seed=scripts/catalog-seed.json
 *   npm run images:optimize -- --size=800 --quality=82
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const RAW_DIR = path.join(ROOT_DIR, 'raw-products');
const OUTPUT_DIR = path.join(ROOT_DIR, 'public', 'assets', 'products');

const DEFAULT_SIZE = 800;
const DEFAULT_QUALITY = 82;
const SLUG_MAX_LENGTH = 80;

const SUPPORTED_RAW_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.tif',
  '.tiff',
  '.gif',
]);

const DEFAULT_SEED_CANDIDATES = [
  'scripts/catalog-seed.json',
  'scripts/seed-catalog.json',
  'scripts/seed.json',
  'seed/products.json',
  'seed/catalog.json',
  'data/catalog-seed.json',
  'src/data/catalog-seed.json',
];

/**
 * Dicionário explícito de aliases (chave normalizada via slugify -> slug exato do catálogo).
 *
 * IMPORTANTE:
 * - Nunca usa correspondência parcial por substring.
 * - "pastel" propositalmente NÃO é alias de "pastelao-de-carne" (só casará se
 *   existir um produto cujo slug exato seja "pastel").
 */
const PRODUCT_SLUG_ALIASES = Object.freeze({
  // Variações de grafia da H2OH! Limoneto 500ml (h20 / h2o / h2oh)
  h20: 'h2oh-limoneto-500ml',
  h2o: 'h2oh-limoneto-500ml',
  h2oh: 'h2oh-limoneto-500ml',
  'h20-limoneto': 'h2oh-limoneto-500ml',
  'h2o-limoneto': 'h2oh-limoneto-500ml',
  'h2oh-limoneto': 'h2oh-limoneto-500ml',
  'h20-limoneto-500ml': 'h2oh-limoneto-500ml',
  'h2o-limoneto-500ml': 'h2oh-limoneto-500ml',
  'h20-500ml': 'h2oh-limoneto-500ml',
  'h2o-500ml': 'h2oh-limoneto-500ml',
  'h2oh-500ml': 'h2oh-limoneto-500ml',

  // Variações comuns exatas de outros itens do catálogo da Kitandellas
  'coca-lata': 'coca-cola-lata-350ml',
  'coca-cola-lata': 'coca-cola-lata-350ml',
  'coca-350ml': 'coca-cola-lata-350ml',
  'coca-zero': 'coca-cola-zero-lata-350ml',
  'coca-zero-lata': 'coca-cola-zero-lata-350ml',
  'coca-cola-zero-lata': 'coca-cola-zero-lata-350ml',
  'coca-zero-350ml': 'coca-cola-zero-lata-350ml',
  'coca-200ml': 'coquinha-200ml',
  coquinha: 'coquinha-200ml',
  'guarana-mineiro': 'guarana-mineiro-lata-350ml',
  'guarana-mineiro-lata': 'guarana-mineiro-lata-350ml',
  'agua-sem-gas': 'agua-sem-gas-500ml',
  'agua-com-gas': 'agua-com-gas-500ml',
  pirakids: 'achocolatado-pirakids-200ml',
  'pirakids-200ml': 'achocolatado-pirakids-200ml',
  'achocolatado-pirakids': 'achocolatado-pirakids-200ml',
  'red-bull': 'energetico-red-bull',
  redbull: 'energetico-red-bull',
  monster: 'energetico-monster-lata-grande',
  'monster-lata-grande': 'energetico-monster-lata-grande',
  'extra-power': 'energetico-extra-power-lata-grande',
  extrapower: 'energetico-extra-power-lata-grande',
  'extra-power-lata-grande': 'energetico-extra-power-lata-grande',
  'sonho-de-valsa': 'bombom-sonho-de-valsa',
  pacoca: 'pacoca-moreninha-do-rio',
  pacoquinha: 'pacoca-moreninha-do-rio',
  pastelao: 'pastelao-de-carne',
  coxinha: 'coxinha-de-frango-com-cheddar',
  cookie: 'cookie-artesanal',
});

function slugify(value, maxLength = SLUG_MAX_LENGTH) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

/**
 * Resolve o slug canônico de destino para um arquivo em `raw-products/` usando:
 * 1. Correspondência exata com o conjunto de slugs do catálogo (prioridade absoluta);
 * 2. Dicionário explícito `PRODUCT_SLUG_ALIASES` (somente se o destino existir no catálogo ou offline);
 * 3. Slug normalizado literal (sem nenhum casamento parcial por substring).
 */
function resolveCanonicalSlug(rawBaseName, catalogSlugSet) {
  const normalized = slugify(rawBaseName);
  if (!normalized) {
    return { slug: '', rawSlug: '', aliasApplied: false };
  }

  if (catalogSlugSet && catalogSlugSet.has(normalized)) {
    return { slug: normalized, rawSlug: normalized, aliasApplied: false };
  }

  const aliased = PRODUCT_SLUG_ALIASES[normalized];
  if (aliased && (!catalogSlugSet || catalogSlugSet.has(aliased))) {
    return { slug: aliased, rawSlug: normalized, aliasApplied: true };
  }

  return { slug: normalized, rawSlug: normalized, aliasApplied: false };
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseArgs(argv) {
  const options = {
    reportOnly: false,
    seedPath: null,
    size: DEFAULT_SIZE,
    quality: DEFAULT_QUALITY,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--report-only' || arg === '--report') {
      options.reportOnly = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg.startsWith('--seed=')) {
      options.seedPath = arg.slice('--seed='.length).trim();
    } else if (arg === '--seed' && argv[i + 1]) {
      options.seedPath = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith('--size=')) {
      const parsed = Number.parseInt(arg.slice('--size='.length), 10);
      if (Number.isFinite(parsed) && parsed > 0) options.size = parsed;
    } else if (arg.startsWith('--quality=')) {
      const parsed = Number.parseInt(arg.slice('--quality='.length), 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
        options.quality = parsed;
      }
    }
  }

  return options;
}

function printHelp() {
  console.log(`
CARDAPIO-PRATIKO — Otimização e Casamento Exato de Imagens Locais (.webp)

Uso:
  npm run images:optimize [opções]

Opções:
  --report-only         Apenas gera o diagnóstico de casamento e cobertura
  --seed=<caminho>      Arquivo JSON de seed/catálogo para o relatório
  --size=<px>           Dimensão quadrada final em pixels (padrão: ${DEFAULT_SIZE})
  --quality=<1-100>     Qualidade WebP (padrão: ${DEFAULT_QUALITY})
  --help, -h            Exibe esta ajuda

Pastas:
  Entrada: raw-products/
  Saída:   public/assets/products/<slug>.webp
`);
}

async function fileExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function collectRawImages(dirPath) {
  if (!(await fileExists(dirPath))) {
    return [];
  }

  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectRawImages(fullPath);
      files.push(...nested);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_RAW_EXTENSIONS.has(ext)) {
        files.push(fullPath);
      }
    }
  }

  return files.sort((a, b) => a.localeCompare(b));
}

async function loadSharp() {
  try {
    const mod = await import('sharp');
    return mod.default ?? mod;
  } catch {
    return null;
  }
}

function printSharpInstallInstructions() {
  console.log('------------------------------------------------------------');
  console.log('Dependência opcional "sharp" não encontrada.');
  console.log('Para converter imagens de raw-products/ para WebP 800x800:');
  console.log('');
  console.log('  npm install -D sharp');
  console.log('  npm run images:optimize');
  console.log('------------------------------------------------------------');
}

async function optimizeRawImages({ size, quality, reportOnly, catalogSlugSet }) {
  await fs.mkdir(RAW_DIR, { recursive: true });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const rawFiles = await collectRawImages(RAW_DIR);

  if (reportOnly) {
    console.log('[modo] --report-only ativo: pulando conversão de raw-products/.');
    return { converted: 0, skipped: 0, failed: 0, missingSharp: false };
  }

  if (rawFiles.length === 0) {
    console.log(
      '[imagens] Nenhuma imagem encontrada em raw-products/ (.jpg, .jpeg, .png, .webp, .avif, .tiff, .gif).',
    );
    const sharpCheck = await loadSharp();
    if (!sharpCheck) {
      console.log(
        '[dica] Quando adicionar fotos em raw-products/, instale o sharp com: npm install -D sharp',
      );
    }
    return { converted: 0, skipped: 0, failed: 0, missingSharp: false };
  }

  const sharp = await loadSharp();
  if (!sharp) {
    console.error(
      `[erro] Encontradas ${rawFiles.length} imagem(ns) em raw-products/, mas "sharp" não está instalado.`,
    );
    printSharpInstallInstructions();
    return { converted: 0, skipped: rawFiles.length, failed: 0, missingSharp: true };
  }

  // Resolve o slug canônico de cada arquivo e prioriza arquivos com slug exato sobre aliases
  const plannedJobs = rawFiles.map((inputPath) => {
    const relInput = path.relative(ROOT_DIR, inputPath);
    const baseName = path.basename(inputPath, path.extname(inputPath));
    const resolved = resolveCanonicalSlug(baseName, catalogSlugSet);
    return { inputPath, relInput, ...resolved };
  });

  // Processa slugs exatos antes de aliases para evitar sobrescrita acidental
  plannedJobs.sort((a, b) => Number(a.aliasApplied) - Number(b.aliasApplied));

  console.log(
    `[imagens] Convertendo ${plannedJobs.length} arquivo(s) de raw-products/ -> public/assets/products/ (${size}x${size}, WebP q=${quality})...`,
  );

  let converted = 0;
  let skipped = 0;
  let failed = 0;
  const writtenBySlug = new Map();

  for (const job of plannedJobs) {
    if (!job.slug) {
      console.warn(
        `  [ignorado] "${job.relInput}" não gerou um slug válido após normalização.`,
      );
      failed += 1;
      continue;
    }

    const previous = writtenBySlug.get(job.slug);
    if (previous) {
      if (!previous.aliasApplied && job.aliasApplied) {
        console.warn(
          `  [ignorado] Alias "${job.relInput}" -> "${job.slug}" ignorado porque já existe arquivo com slug exato ("${previous.relInput}").`,
        );
        skipped += 1;
        continue;
      }
      console.warn(
        `  [aviso] Colisão de slug "${job.slug}": "${job.relInput}" sobrescreverá "${previous.relInput}".`,
      );
    }

    const outputFileName = `${job.slug}.webp`;
    const outputPath = path.join(OUTPUT_DIR, outputFileName);

    try {
      const inputStat = await fs.stat(job.inputPath);
      await sharp(job.inputPath)
        .rotate()
        .resize(size, size, {
          fit: 'cover',
          position: 'centre',
        })
        .webp({ quality })
        .toFile(outputPath);

      const outputStat = await fs.stat(outputPath);
      const deltaPercent =
        inputStat.size > 0
          ? Math.round((1 - outputStat.size / inputStat.size) * 100)
          : 0;
      const deltaLabel =
        deltaPercent >= 0 ? `-${deltaPercent}%` : `+${Math.abs(deltaPercent)}%`;
      const aliasTag = job.aliasApplied
        ? ` [alias: "${job.rawSlug}" -> "${job.slug}"]`
        : '';

      console.log(
        `  [ok] ${job.relInput} -> public/assets/products/${outputFileName}${aliasTag} (${formatBytes(inputStat.size)} -> ${formatBytes(outputStat.size)}, ${deltaLabel})`,
      );
      writtenBySlug.set(job.slug, job);
      converted += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`  [erro] Falha ao converter "${job.relInput}": ${msg}`);
      failed += 1;
    }
  }

  console.log(
    `[imagens] Conversão concluída: ${converted} convertida(s), ${skipped} ignorada(s), ${failed} falha(s).`,
  );

  return { converted, skipped, failed, missingSharp: false };
}

async function parseEnvFile(filePath) {
  const vars = {};
  if (!(await fileExists(filePath))) return vars;

  const content = await fs.readFile(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    vars[key] = value;
  }
  return vars;
}

async function resolveFirebaseConfig() {
  const envBase = await parseEnvFile(path.join(ROOT_DIR, '.env'));
  const envLocal = await parseEnvFile(path.join(ROOT_DIR, '.env.local'));

  let projectId =
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    envLocal.VITE_FIREBASE_PROJECT_ID?.trim() ||
    envBase.VITE_FIREBASE_PROJECT_ID?.trim() ||
    '';

  const apiKey =
    process.env.VITE_FIREBASE_API_KEY?.trim() ||
    envLocal.VITE_FIREBASE_API_KEY?.trim() ||
    envBase.VITE_FIREBASE_API_KEY?.trim() ||
    '';

  if (!projectId) {
    const firebasercPath = path.join(ROOT_DIR, '.firebaserc');
    if (await fileExists(firebasercPath)) {
      try {
        const rc = JSON.parse(await fs.readFile(firebasercPath, 'utf8'));
        projectId = String(rc?.projects?.default ?? '').trim();
      } catch {
        // Ignora erro de parse em .firebaserc
      }
    }
  }

  return { projectId, apiKey };
}

function normalizeProductRecord(raw, index) {
  const name = String(raw?.name ?? '').trim();
  const slug = slugify(raw?.slug || name);
  const imageUrl = String(raw?.imageUrl ?? '').trim();
  const order = typeof raw?.order === 'number' ? raw.order : index;
  const active = raw?.active !== false;

  return {
    name: name || slug || `produto-${index + 1}`,
    slug,
    imageUrl,
    order,
    active,
  };
}

async function loadProductsFromSeedFile(seedFilePath) {
  const resolved = path.isAbsolute(seedFilePath)
    ? seedFilePath
    : path.resolve(ROOT_DIR, seedFilePath);

  const rawText = await fs.readFile(resolved, 'utf8');
  const parsed = JSON.parse(rawText);
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.products)
      ? parsed.products
      : null;

  if (!list) {
    throw new Error(
      `Formato inválido em ${path.relative(ROOT_DIR, resolved)}: esperado array ou { "products": [...] }.`,
    );
  }

  return {
    source: `seed local (${path.relative(ROOT_DIR, resolved)})`,
    products: list.map(normalizeProductRecord).filter((p) => Boolean(p.slug)),
  };
}

async function loadProductsFromFirestore() {
  const { projectId, apiKey } = await resolveFirebaseConfig();
  if (!projectId) {
    return {
      source: 'Firestore',
      products: null,
      reason: 'Projeto Firebase não identificado (.env.local ou .firebaserc).',
    };
  }

  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents:runQuery`;
  const requestUrl = apiKey
    ? `${baseUrl}?key=${encodeURIComponent(apiKey)}`
    : baseUrl;

  try {
    const response = await fetch(requestUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'products' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'active' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
        },
      }),
    });

    if (!response.ok) {
      return {
        source: `Firestore (${projectId})`,
        products: null,
        reason: `HTTP ${response.status} ao consultar produtos públicos ativos.`,
      };
    }

    const rows = await response.json();
    if (!Array.isArray(rows)) {
      return {
        source: `Firestore (${projectId})`,
        products: [],
      };
    }

    const products = rows
      .filter((row) => row && row.document && row.document.fields)
      .map((row, index) => {
        const fields = row.document.fields;
        const name = fields.name?.stringValue ?? '';
        const slug = fields.slug?.stringValue ?? '';
        const imageUrl = fields.imageUrl?.stringValue ?? '';
        const orderRaw = fields.order?.integerValue ?? fields.order?.doubleValue;
        const order = orderRaw !== undefined ? Number(orderRaw) : index;

        return normalizeProductRecord(
          { name, slug, imageUrl, order, active: true },
          index,
        );
      })
      .filter((p) => Boolean(p.slug))
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'pt-BR'));

    return {
      source: `Firestore público (projeto "${projectId}", coleção products active==true)`,
      products,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      source: `Firestore (${projectId})`,
      products: null,
      reason: `Não foi possível consultar o Firestore agora (${msg}).`,
    };
  }
}

async function loadCatalogProducts(explicitSeedPath) {
  if (explicitSeedPath) {
    return loadProductsFromSeedFile(explicitSeedPath);
  }

  for (const relCandidate of DEFAULT_SEED_CANDIDATES) {
    const fullCandidate = path.join(ROOT_DIR, relCandidate);
    if (await fileExists(fullCandidate)) {
      return loadProductsFromSeedFile(fullCandidate);
    }
  }

  return loadProductsFromFirestore();
}

async function listOutputProductFiles() {
  if (!(await fileExists(OUTPUT_DIR))) {
    return [];
  }
  const entries = await fs.readdir(OUTPUT_DIR, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

function isExternalHttpsUrl(url) {
  return typeof url === 'string' && url.trim().toLowerCase().startsWith('https://');
}

function extractExactLocalProductFile(imageUrl) {
  if (typeof imageUrl !== 'string') return null;
  const trimmed = imageUrl.trim();
  const prefix = '/assets/products/';
  if (!trimmed.startsWith(prefix)) return null;
  const rest = trimmed.slice(prefix.length);
  // Somente arquivo direto em /assets/products/<nome> (sem subpastas nem "..")
  if (!rest || rest.includes('/') || rest.includes('..')) return null;
  return rest;
}

async function generateCoverageReport(catalogResult) {
  const allOutputFiles = await listOutputProductFiles();
  const exactOutputFileSet = new Set(allOutputFiles);

  console.log('\n============================================================');
  console.log('DIAGNÓSTICO DE CASAMENTO DE IMAGENS (public/assets/products/)');
  console.log('============================================================');
  console.log(`Total de arquivos em public/assets/products/: ${allOutputFiles.length}`);
  console.log(`Fonte do catálogo: ${catalogResult.source}`);

  if (catalogResult.products === null) {
    console.log(`[aviso] ${catalogResult.reason}`);
    console.log(
      'Para gerar o diagnóstico offline, crie um arquivo seed JSON (ex.: scripts/catalog-seed.json) com [{ "name": "...", "slug": "..." }] ou passe --seed=<caminho>.',
    );
    return;
  }

  const products = catalogResult.products;
  if (products.length === 0) {
    console.log('Nenhum produto encontrado na fonte de catálogo.');
    return;
  }

  const catalogSlugSet = new Set(products.map((p) => p.slug));
  const matchedPairs = [];
  const missingProducts = [];
  const matchedFileNames = new Set();

  for (const product of products) {
    // Casamento 100% exato (sensível a maiúsculas/minúsculas como no Firebase Hosting/Linux)
    const expectedWebp = `${product.slug}.webp`;
    const explicitLocalFile = extractExactLocalProductFile(product.imageUrl);

    if (exactOutputFileSet.has(expectedWebp)) {
      matchedPairs.push({ product, file: expectedWebp, via: 'slug exato' });
      matchedFileNames.add(expectedWebp);
    } else if (explicitLocalFile && exactOutputFileSet.has(explicitLocalFile)) {
      matchedPairs.push({
        product,
        file: explicitLocalFile,
        via: 'imageUrl local exato',
      });
      matchedFileNames.add(explicitLocalFile);
    } else {
      missingProducts.push(product);
    }
  }

  const leftoverFiles = allOutputFiles.filter((file) => !matchedFileNames.has(file));

  console.log(`Total de produtos analisados: ${products.length}`);
  console.log(`  (a) Casados 100% com o catálogo: ${matchedPairs.length}`);
  console.log(`  (b) Produtos sem imagem correspondente: ${missingProducts.length}`);
  console.log(`  (c) Arquivos sobrando sem par: ${leftoverFiles.length}`);

  console.log('\n(a) Arquivos em public/assets/products/ que casaram 100% com produtos do catálogo:');
  if (matchedPairs.length === 0) {
    console.log('  (nenhum)');
  } else {
    for (const pair of matchedPairs) {
      console.log(
        `  - public/assets/products/${pair.file} <-> ${pair.product.name} (slug: "${pair.product.slug}") [${pair.via}]`,
      );
    }
  }

  console.log('\n(b) Produtos ainda SEM imagem correspondente:');
  if (missingProducts.length === 0) {
    console.log('  Nenhum! Todos os produtos do catálogo possuem imagem local correspondente.');
  } else {
    for (const product of missingProducts) {
      const originHint = isExternalHttpsUrl(product.imageUrl)
        ? ' [usa URL https:// externa]'
        : ' [cairá em /assets/placeholder-produto.svg]';
      console.log(
        `  - ${product.name} | slug esperado: "${product.slug}" -> public/assets/products/${product.slug}.webp${originHint}`,
      );
    }
  }

  console.log('\n(c) Arquivos em public/assets/products/ que sobraram sem par:');
  if (leftoverFiles.length === 0) {
    console.log('  Nenhum arquivo sobrando sem par.');
  } else {
    for (const file of leftoverFiles) {
      const stem = slugify(path.basename(file, path.extname(file)));
      const aliasTarget = PRODUCT_SLUG_ALIASES[stem];
      let hint = '';
      if (aliasTarget && catalogSlugSet.has(aliasTarget)) {
        hint = ` [alias conhecido para "${aliasTarget}" — mova para raw-products/ e rode npm run images:optimize]`;
      } else if (catalogSlugSet.has(stem) && !file.endsWith('.webp')) {
        hint = ` [slug "${stem}" existe, mas o arquivo não está em .webp lowercase]`;
      }
      console.log(`  - public/assets/products/${file}${hint}`);
    }
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  let catalogResult;
  try {
    catalogResult = await loadCatalogProducts(options.seedPath);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    catalogResult = {
      source: options.seedPath ?? 'catálogo',
      products: null,
      reason: `Erro ao ler seed/catálogo: ${msg}`,
    };
  }

  const catalogSlugSet = Array.isArray(catalogResult.products)
    ? new Set(catalogResult.products.map((p) => p.slug))
    : null;

  const result = await optimizeRawImages({
    ...options,
    catalogSlugSet,
  });

  await generateCoverageReport(catalogResult);

  if (result.missingSharp || result.failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[erro inesperado]', err);
  process.exitCode = 1;
});
