import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth } from '../config/firebaseAuth';
import { checkIsAdmin } from '../services/storeService';

export interface AdminAuthState {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
}

export function useAdminAuth() {
  const [state, setState] = useState<AdminAuthState>({
    user: null,
    isAdmin: false,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    const auth = getFirebaseAuth();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;

      if (!firebaseUser) {
        setState({ user: null, isAdmin: false, loading: false, error: null });
        return;
      }

      try {
        const authorized = await checkIsAdmin(firebaseUser.uid);
        if (!active) return;

        if (!authorized) {
          await firebaseSignOut(auth);
          setState({
            user: null,
            isAdmin: false,
            loading: false,
            error: 'Esta conta não possui permissão de administrador ativa.',
          });
          return;
        }

        setState({
          user: firebaseUser,
          isAdmin: true,
          loading: false,
          error: null,
        });
      } catch {
        if (!active) return;
        setState({
          user: null,
          isAdmin: false,
          loading: false,
          error: 'Não foi possível verificar suas permissões de administrador.',
        });
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const authorized = await checkIsAdmin(credential.user.uid);

    if (!authorized) {
      await firebaseSignOut(auth);
      throw new Error('Esta conta não possui permissão de administrador ativa.');
    }

    return credential.user;
  };

  const signOut = async () => {
    await firebaseSignOut(getFirebaseAuth());
  };

  return {
    ...state,
    signIn,
    signOut,
  };
}
