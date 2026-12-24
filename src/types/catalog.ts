export interface Category {
  id: string;
  name: string;
  slug: string;
  order: number;
  active: boolean;
}

export type CategoryInput = Omit<Category, 'id'>;

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  promotionalPrice?: number | null;
  available: boolean;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  price: number;
  promotionalPrice?: number | null;
  hasVariants: boolean;
  variantLabel?: string;
  variants?: ProductVariant[];
  servesCount?: number | null;
  isFeatured: boolean;
  isDailySpecial: boolean;
  available: boolean;
  active: boolean;
  order: number;
  /** Cor opcional de fundo/placeholder (somente leitura; não gravada no Firestore). */
  bgColor?: string;
  placeholderColor?: string;
}

export type ProductInput = Omit<
  Product,
  'id' | 'bgColor' | 'placeholderColor'
>;
