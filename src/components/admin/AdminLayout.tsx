import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  ExternalLink,
  FolderKanban,
  LogOut,
  Package,
  Settings,
} from 'lucide-react';
import { useAdminAuth } from '../../hooks/useAdminAuth';

interface AdminLayoutProps {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}

const navItems = [
  { to: '/admin', label: 'Pedidos', icon: ClipboardList, end: true },
  { to: '/admin/produtos', label: 'Produtos', icon: Package, end: false },
  { to: '/admin/categorias', label: 'Categorias', icon: FolderKanban, end: false },
  { to: '/admin/configuracoes', label: 'Configurações', icon: Settings, end: false },
];

export function AdminLayout({ title, action, children }: AdminLayoutProps) {
  const { user, signOut } = useAdminAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-surface text-ink">
      <header className="no-print sticky top-0 z-30 border-b border-border-soft bg-surface-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/assets/logo-kitandellas-equilibrada.png"
              alt="A Kitandellas"
              className="h-9 w-9 shrink-0 rounded-full border border-brand-secondary bg-brand-dark object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-ink">
                Painel Kitandellas
              </p>
              {user?.email && (
                <p className="truncate text-[11px] text-ink-muted">
                  {user.email}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-soft bg-surface px-3 text-xs font-semibold text-ink hover:bg-brand-accent/40"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ver cardápio</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border-soft bg-surface px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Navegação do painel"
          className="border-t border-border-soft bg-surface/60"
        >
          <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition sm:text-sm ${
                    isActive
                      ? 'bg-brand-primary text-white shadow-xs'
                      : 'text-ink-muted hover:bg-brand-accent/50 hover:text-ink'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            {title}
          </h1>
          {action}
        </div>
        {children}
      </main>
    </div>
  );
}
