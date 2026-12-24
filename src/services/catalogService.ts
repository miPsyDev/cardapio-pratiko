import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { COLLECTIONS } from '../config/constants';
import { getDb } from '../config/firebase';
import type {
  Category,
  CategoryInput,
  Product,
  ProductInput,
} from '../types/catalog';

function mapCategory(id: string, data: Record<string, unknown>): Category {
  return {
    id,
    name: String(data.name ?? ''),
    slug: String(data.slug ?? ''),
    order: typeof data.order === 'number' ? data.order : 0,
    active: Boolean(data.active),
  };
}

const SAFE_CSS_COLOR_REGEX =
  /^(#[0-9a-fA-F]{3,8}|(rgb|hsl)a?\([\d\s.,/%+-]+\))$/;

function parseOptionalColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || !SAFE_CSS_COLOR_REGEX.test(trimmed)) return undefined;
  return trimmed;
}

function mapProduct(id: string, data: Record<string, unknown>): Product {
  const bgColor = parseOptionalColor(data.bgColor);
  const placeholderColor = parseOptionalColor(data.placeholderColor);

  return {
    id,
    categoryId: String(data.categoryId ?? ''),
    name: String(data.name ?? ''),
    slug: String(data.slug ?? ''),
    description: String(data.description ?? ''),
    imageUrl: String(data.imageUrl ?? ''),
    price: typeof data.price === 'number' ? data.price : 0,
    promotionalPrice:
      typeof data.promotionalPrice === 'number' ? data.promotionalPrice : null,
    hasVariants: Boolean(data.hasVariants),
    variantLabel:
      typeof data.variantLabel === 'string' ? data.variantLabel : undefined,
    variants: Array.isArray(data.variants)
      ? (data.variants as Product['variants'])
      : undefined,
    servesCount:
      typeof data.servesCount === 'number' ? data.servesCount : null,
    isFeatured: Boolean(data.isFeatured),
    isDailySpecial: Boolean(data.isDailySpecial),
    available: data.available !== false,
    active: Boolean(data.active),
    order: typeof data.order === 'number' ? data.order : 0,
    ...(bgColor ? { bgColor } : {}),
    ...(placeholderColor ? { placeholderColor } : {}),
  };
}

// --- Leitura pública (getDocs sem onSnapshot para economizar leituras no plano Spark) ---

export async function getPublicCategories(): Promise<Category[]> {
  const q = query(
    collection(getDb(), COLLECTIONS.CATEGORIES),
    where('active', '==', true),
    orderBy('order', 'asc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((docSnap) =>
    mapCategory(docSnap.id, docSnap.data() as Record<string, unknown>),
  );
}

export async function getPublicProducts(): Promise<Product[]> {
  const q = query(
    collection(getDb(), COLLECTIONS.PRODUCTS),
    where('active', '==', true),
    orderBy('order', 'asc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((docSnap) =>
    mapProduct(docSnap.id, docSnap.data() as Record<string, unknown>),
  );
}

export async function getPublicProductBySlug(slug: string): Promise<Product | null> {
  const q = query(
    collection(getDb(), COLLECTIONS.PRODUCTS),
    where('active', '==', true),
    where('slug', '==', slug),
    limit(1),
  );
  const snap = await getDocs(q);
  if (snap.empty) {
    return null;
  }
  const docSnap = snap.docs[0];
  return mapProduct(docSnap.id, docSnap.data() as Record<string, unknown>);
}

// --- CRUD Administrativo ---

export async function getAllCategories(): Promise<Category[]> {
  const q = query(
    collection(getDb(), COLLECTIONS.CATEGORIES),
    orderBy('order', 'asc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((docSnap) =>
    mapCategory(docSnap.id, docSnap.data() as Record<string, unknown>),
  );
}

export async function createCategory(input: CategoryInput): Promise<string> {
  const docRef = await addDoc(collection(getDb(), COLLECTIONS.CATEGORIES), input);
  return docRef.id;
}

export async function updateCategory(
  id: string,
  input: Partial<CategoryInput>,
): Promise<void> {
  await updateDoc(doc(getDb(), COLLECTIONS.CATEGORIES, id), input);
}

export async function deleteCategory(id: string): Promise<void> {
  await deleteDoc(doc(getDb(), COLLECTIONS.CATEGORIES, id));
}

export async function getAllProducts(): Promise<Product[]> {
  const q = query(
    collection(getDb(), COLLECTIONS.PRODUCTS),
    orderBy('order', 'asc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((docSnap) =>
    mapProduct(docSnap.id, docSnap.data() as Record<string, unknown>),
  );
}

export async function createProduct(input: ProductInput): Promise<string> {
  const docRef = await addDoc(collection(getDb(), COLLECTIONS.PRODUCTS), input);
  return docRef.id;
}

export async function updateProduct(
  id: string,
  input: Partial<ProductInput>,
): Promise<void> {
  await updateDoc(doc(getDb(), COLLECTIONS.PRODUCTS, id), input);
}

export async function toggleProductAvailable(
  id: string,
  available: boolean,
): Promise<void> {
  await updateDoc(doc(getDb(), COLLECTIONS.PRODUCTS, id), { available });
}

export async function deleteProduct(id: string): Promise<void> {
  await deleteDoc(doc(getDb(), COLLECTIONS.PRODUCTS, id));
}
