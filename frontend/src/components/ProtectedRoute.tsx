import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import type { UserRole } from '../api';
import { roleHome, roleLabels, useAuth } from '../auth';

interface Props {
  roles: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ roles, children }: Props) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="wrap narrow" id="page">
        <p role="status">Проверка сессии…</p>
      </main>
    );
  }

  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(next)}`}
        replace
      />
    );
  }

  if (!roles.includes(user.role)) {
    return (
      <main className="wrap narrow" id="page">
        <h1>Недостаточно прав</h1>
        <section className="panel">
          <p>Этот раздел недоступен для роли «{roleLabels[user.role]}».</p>
          <Link className="outline wide" to={roleHome(user.role)}>
            Перейти в свой кабинет
          </Link>
          <Link className="back" to="/">
            ← В меню
          </Link>
        </section>
      </main>
    );
  }

  return <>{children}</>;
}
