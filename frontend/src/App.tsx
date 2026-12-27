import {
  Link,
  Route,
  Routes,
  NavLink,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from './shared';
import { Menu, Dish } from './pages/Menu';
import { CartPage, Checkout } from './pages/Order';
import { Account, Auth } from './pages/Account';
import { Admin } from './pages/Admin';
import { Courier } from './pages/Courier';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './auth';
import { api, getErrorMessage, type DishDto } from './api';
import { useCart, type Cart } from './cart';

function MissingPage() {
  return (
    <main className="wrap">
      <h1>Страница не найдена</h1>
      <Link to="/">Перейти в меню →</Link>
    </main>
  );
}

interface DishRouteProps {
  cart: Cart;
  dishes: DishDto[];
  loading: boolean;
  error: string;
  onRetry: () => void;
}

function DishRoute({ cart, dishes, loading, error, onRetry }: DishRouteProps) {
  const { slug } = useParams();
  const dish = dishes.find((item) => item.id === slug || item.slug === slug);

  if (loading && !dishes.length) {
    return (
      <main className="wrap" id="page">
        <p role="status">Загрузка блюда…</p>
      </main>
    );
  }

  if (error && !dishes.length) {
    return (
      <main className="wrap" id="page">
        <section className="panel">
          <p role="alert" className="error">
            {error}
          </p>
          <button className="outline" onClick={onRetry}>
            Повторить
          </button>
        </section>
      </main>
    );
  }

  return dish ? (
    <Dish key={dish.id} dish={dish} cart={cart} />
  ) : (
    <MissingPage />
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const [dishes, setDishes] = useState<DishDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [retry, setRetry] = useState(0);
  const loadDishes = useCallback(() => setRetry(value => value + 1), []);
  const catalogPage = pathname === '/' || pathname === '/cart' || pathname === '/checkout' || pathname.startsWith('/menu/');
  const refreshKey = catalogPage ? pathname : '';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.dishes.listPublic()
      .then(rows => { if (active) setDishes(rows); })
      .catch(err => { if (active) setError(getErrorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey, retry]);

  const cart = useCart(dishes);

  return (
    <>
      <Header count={cart.count} />
      <Routes>
        <Route
          path="/"
          element={
            <Menu
              cart={cart}
              dishes={dishes}
              loading={loading}
              error={error}
              onRetry={loadDishes}
            />
          }
        />
        <Route
          path="/menu/:slug"
          element={
            <DishRoute
              cart={cart}
              dishes={dishes}
              loading={loading}
              error={error}
              onRetry={loadDishes}
            />
          }
        />
        <Route path="/cart" element={<CartPage cart={cart} />} />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute roles={['client']}>
              <Checkout cart={cart} />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<Auth key="login" />} />
        <Route path="/register" element={<Auth key="register" register />} />
        <Route
          path="/account"
          element={
            <ProtectedRoute roles={['client']}>
              <Account />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account/orders"
          element={
            <ProtectedRoute roles={['client']}>
              <Account history />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin']}>
              <Admin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courier"
          element={
            <ProtectedRoute roles={['courier']}>
              <Courier />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<MissingPage />} />
      </Routes>
      <Footer />
    </>
  );
}

function Header({ count }: { count: number }) {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const roleLink = !user
    ? '/login'
    : user.role === 'admin'
      ? '/admin'
      : user.role === 'courier'
        ? '/courier'
        : '/account';
  const roleTitle = !user
    ? 'Войти'
    : user.role === 'admin'
      ? 'Администратор'
      : user.role === 'courier'
        ? 'Курьер'
        : 'Кабинет';

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header>
      <div className="wrap bar">
        <Link className="brand" to="/">
          <span className="brand-icon">
            <Icon name="cutlery" />
          </span>
          На обед
        </Link>
        <nav aria-label="Основная навигация">
          <NavLink
            to="/"
            className={pathname === '/' || pathname.startsWith('/menu/') ? 'active' : ''}
          >
            Меню
          </NavLink>
          {(!user || user.role === 'client') && (
            <NavLink
              to="/cart"
              className={['/cart', '/checkout'].includes(pathname) ? 'active' : ''}
            >
              <Icon name="cart" />
              Корзина {count > 0 && <span id="count">{count}</span>}
            </NavLink>
          )}
          {user ? (
            <>
              <NavLink
                to={roleLink}
                className={pathname.startsWith(roleLink) ? 'active' : ''}
              >
                <Icon name="user" />
                {roleTitle}
              </NavLink>
              <button type="button" className="link-button" onClick={handleLogout}>
                Выйти
              </button>
            </>
          ) : (
            <NavLink
              to="/login"
              className={['/login', '/register'].includes(pathname) ? 'active' : ''}
            >
              <Icon name="user" />
              Войти
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer>
      <div className="wrap bar">
        <span>Ежедневно, 10:00–22:00</span>
        <a href="tel:+70000000000">
          <Icon name="phone" />
          +7 (000) 000-00-00
        </a>
      </div>
    </footer>
  );
}
