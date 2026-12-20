import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { loginSchema } from '../../schemas/adminSchemas';

export default function LoginPage() {
  const { user, isAdmin, loading, error: authError, signIn } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: string } | null)?.from ?? '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user && isAdmin) {
      navigate(from, { replace: true });
    }
  }, [loading, user, isAdmin, navigate, from]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
      navigate(from, { replace: true });
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes('permissão')
          ? err.message
          : 'E-mail ou senha inválidos.';
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface px-4 py-8">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-border-soft bg-surface-card shadow-sm">
        <div className="border-b-2 border-brand-primary bg-brand-dark px-6 py-5 text-center">
          <img
            src="/assets/logo-kitandellas-horizontal-fiel.png"
            alt="A Kitandellas Lanchonete Caseira"
            className="mx-auto h-14 w-auto object-contain"
          />
          <h1 className="mt-3 text-base font-extrabold text-white">
            Acesso Administrativo
          </h1>
          <p className="mt-1 text-xs text-white/75">
            Área restrita à equipe de A Kitandellas Lanchonete Caseira.
          </p>
        </div>

        <div className="space-y-5 p-6">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              E-mail
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@kitandellas.com"
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm text-ink focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 focus:outline-none"
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Senha
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-border-soft bg-surface px-3 text-sm text-ink focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 focus:outline-none"
            />
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-700">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {(submitError || authError) && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"
            >
              {submitError || authError}
            </p>
          )}

          <Button type="submit" fullWidth size="lg" loading={submitting}>
            <Lock className="h-4 w-4" />
            Entrar no painel
          </Button>
        </form>

        <div className="text-center">
          <Link
            to="/"
            className="text-xs font-semibold text-brand-primary hover:underline"
          >
            Voltar ao cardápio público
          </Link>
        </div>
        </div>
      </div>
    </div>
  );
}
