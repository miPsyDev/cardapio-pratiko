export type PaymentMethod =
  | 'pix'
  | 'credit_card'
  | 'debit_card'
  | 'cash'
  | 'infinitepay';

export interface AdminUser {
  email: string;
  role: 'admin';
  active: boolean;
}

export interface StoreConfig {
  name: string;
  legalName: string;
  cnpj: string;
  whatsappNumber: string;
  address: string;
  openingHoursText: string;
  isOpen: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFee: number;
  minOrderValue: number;
  paymentMethods: PaymentMethod[];
  pixKey: string;
  infinitePayHandle: string;
  updatedAt: number;
}

export type StoreConfigInput = Omit<StoreConfig, 'updatedAt'>;
