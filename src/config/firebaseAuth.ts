import { getAuth, type Auth } from 'firebase/auth';
import { getFirebaseApp } from './firebase';

let cachedAuth: Auth | null = null;

/**
 * Isolado em módulo separado para que clientes do catálogo público
 * não baixem o SDK firebase/auth no bundle inicial.
 */
export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
  }
  return cachedAuth;
}
