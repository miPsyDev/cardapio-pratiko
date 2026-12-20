import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  COLLECTIONS,
  STORE_CONFIG_DOC_ID,
  STORE_INSTITUTIONAL_DEFAULTS,
} from '../config/constants';
import { getDb } from '../config/firebase';
import type { AdminUser, StoreConfig, StoreConfigInput } from '../types/store';

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  name: STORE_INSTITUTIONAL_DEFAULTS.name,
  legalName: STORE_INSTITUTIONAL_DEFAULTS.legalName,
  cnpj: STORE_INSTITUTIONAL_DEFAULTS.cnpj,
  whatsappNumber: '',
  address: STORE_INSTITUTIONAL_DEFAULTS.address,
  openingHoursText: '',
  isOpen: false,
  deliveryEnabled: true,
  pickupEnabled: true,
  deliveryFee: 0,
  minOrderValue: 0,
  paymentMethods: ['pix', 'credit_card', 'debit_card', 'cash'],
  pixKey: '',
  infinitePayHandle: '',
  updatedAt: 0,
};

export async function getStoreConfig(): Promise<StoreConfig> {
  const ref = doc(getDb(), COLLECTIONS.STORE_CONFIG, STORE_CONFIG_DOC_ID);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    return DEFAULT_STORE_CONFIG;
  }

  const data = snap.data() as Partial<StoreConfig>;
  return {
    ...DEFAULT_STORE_CONFIG,
    ...data,
  };
}

export async function updateStoreConfig(input: StoreConfigInput): Promise<void> {
  const ref = doc(getDb(), COLLECTIONS.STORE_CONFIG, STORE_CONFIG_DOC_ID);
  const payload: StoreConfig = {
    ...input,
    updatedAt: Date.now(),
  };

  await setDoc(ref, payload, { merge: true });
}

export async function checkIsAdmin(uid: string): Promise<boolean> {
  if (!uid) return false;
  const ref = doc(getDb(), COLLECTIONS.ADMINS, uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    return false;
  }

  const data = snap.data() as Partial<AdminUser>;
  return data.active === true;
}
