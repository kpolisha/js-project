import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  api,
  getErrorMessage,
  type CreateDishInput,
  type CreateRestaurantInput,
  type DishDto,
  type RestaurantDto,
  type UpdateDishInput,
  type UpdateRestaurantInput,
} from '../api';
import { dishImage, money } from '../dishes';
import { Icon } from '../shared';
import { Rating, RestaurantReviews } from '../components/Reviews';

type Editor =
  | { kind: 'restaurant'; item?: RestaurantDto }
  | { kind: 'dish'; item?: DishDto };

function upsert<T extends { id: string }>(items: T[], item: T) {
  return items.some((row) => row.id === item.id)
    ? items.map((row) => (row.id === item.id ? item : row))
    : [...items, item];
}

export function Admin() {
  const [restaurants, setRestaurants] = useState<RestaurantDto[]>([]);
  const [dishes, setDishes] = useState<DishDto[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [restaurantList, dishList] = await Promise.all([
        api.restaurants.listAdmin(),
        api.dishes.listAdmin(),
      ]);
      setRestaurants(restaurantList);
      setDishes(dishList);
      setSelectedId((prev) =>
        prev && restaurantList.some((row) => row.id === prev)
          ? prev
          : (restaurantList[0]?.id ?? ''),
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const restaurant =
    restaurants.find((row) => row.id === selectedId) ?? restaurants[0];
  const menu = restaurant
    ? dishes.filter((dish) => dish.restaurantId === restaurant.id)
    : [];

  async function saveRestaurant(input: CreateRestaurantInput, id?: string) {
    const saved = id
      ? await api.restaurants.update(id, input as UpdateRestaurantInput)
      : await api.restaurants.create(input);
    setRestaurants((prev) => upsert(prev, saved));
    setSelectedId(saved.id);
    setEditor(null);
    setNotice('Ресторан сохранён.');
  }

  async function saveDish(
    input: CreateDishInput | UpdateDishInput,
    id?: string,
  ) {
    const saved = id
      ? await api.dishes.update(id, input)
      : await api.dishes.create(input as CreateDishInput);
    setDishes((prev) => upsert(prev, saved));
    setEditor(null);
    setNotice('Блюдо сохранено.');
  }

  if (loading && !restaurants.length) {
    return (
      <main className="wrap admin" id="page">
        <h1>Кабинет администратора</h1>
        <p role="status">Загрузка данных…</p>
      </main>
    );
  }

  if (error && !restaurants.length) {
    return (
      <main className="wrap admin" id="page">
        <h1>Кабинет администратора</h1>
        <section className="panel">
          <p role="alert" className="error">
            {error}
          </p>
          <button className="outline" onClick={load}>
            Повторить
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="wrap admin" id="page">
      <h1>Кабинет администратора</h1>
      <p className="subtitle">
        Управление ресторанами, меню и остатками блюд.
      </p>
      {error && (
        <div className="notice">
          <p role="alert" className="error">
            {error}
          </p>
          <button className="outline" onClick={load}>
            Повторить
          </button>
        </div>
      )}
      <div className="actions">
        <h2>Рестораны</h2>
        <button
          className="outline"
          onClick={() => setEditor({ kind: 'restaurant' })}
        >
          + Ресторан
        </button>
      </div>
      {restaurants.length > 0 && (
        <div className="restaurants" role="group" aria-label="Выбор ресторана">
          {restaurants.map((row) => (
            <button
              key={row.id}
              className="filter"
              aria-pressed={row.id === restaurant?.id}
              onClick={() => {
                setSelectedId(row.id);
                setNotice('');
              }}
            >
              <Icon name="cutlery" />
              {row.name}
            </button>
          ))}
        </div>
      )}
      {!restaurant && (
        <p className="panel">
          Ресторанов пока нет. Добавьте первый ресторан, чтобы начать работу.
        </p>
      )}
      {restaurant && (
        <>
          <section className="panel actions restaurant">
            <div>
              <h3>{restaurant.name}</h3>
              <Rating restaurant={restaurant} />
              <p className="hint">
                {restaurant.address}
                {restaurant.phone && ' · ' + restaurant.phone}
              </p>
            </div>
            <span className="badge">
              {restaurant.isActive ? 'Активен' : 'Отключён'}
            </span>
            <button
              className="outline"
              onClick={() => setEditor({ kind: 'restaurant', item: restaurant })}
            >
              Изменить ресторан
            </button>
          </section>
          <RestaurantReviews key={restaurant.id} id={restaurant.id} onRemove={load} />
          <p role="status" className="hint">
            {notice}
          </p>
          <div className="actions">
            <h2>Блюда ({menu.length})</h2>
            {restaurant.isActive && (
              <button
                className="primary"
                onClick={() => setEditor({ kind: 'dish' })}
              >
                + Добавить блюдо
              </button>
            )}
          </div>
          {!restaurant.isActive && (
            <p className="notice">Включите ресторан, чтобы добавлять блюда.</p>
          )}
          {!menu.length && <p className="panel">В меню пока нет блюд.</p>}
          <section className="admin-menu" aria-label="Меню ресторана">
            {menu.map((item) => {
              const image = dishImage(item);
              return (
                <article className="card" key={item.id}>
                  {image ? (
                    <img src={image} alt="" />
                  ) : (
                    <div className="placeholder">
                      <Icon name="cutlery" />
                    </div>
                  )}
                  <div className="details">
                    <h3>{item.title}</h3>
                    <p className="description">{item.description}</p>
                    <div className="actions">
                      <strong>{money(item.price)}</strong>
                      <span className="badge">
                        {!item.isActive
                          ? 'Скрыто'
                          : item.stock
                            ? 'Остаток · ' + item.stock
                            : 'Закончилось'}
                      </span>
                    </div>
                    <button
                      className="outline wide"
                      aria-label={'Изменить блюдо ' + item.title}
                      onClick={() => setEditor({ kind: 'dish', item })}
                    >
                      Изменить
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}
      {!restaurant && (
        <p role="status" className="hint">
          {notice}
        </p>
      )}
      {editor && (
        <EditorDialog
          editor={editor}
          restaurant={restaurant}
          onSaveRestaurant={saveRestaurant}
          onSaveDish={saveDish}
          onClose={() => setEditor(null)}
        />
      )}
    </main>
  );
}

interface EditorProps {
  editor: Editor;
  restaurant?: RestaurantDto;
  onSaveRestaurant: (
    input: CreateRestaurantInput,
    id?: string,
  ) => Promise<void>;
  onSaveDish: (input: CreateDishInput | UpdateDishInput, id?: string) => Promise<void>;
  onClose: () => void;
}

function EditorDialog({
  editor,
  restaurant,
  onSaveRestaurant,
  onSaveDish,
  onClose,
}: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const isRestaurant = editor.kind === 'restaurant';
  const title =
    (editor.item ? 'Изменить ' : 'Добавить ') +
    (isRestaurant ? 'ресторан' : 'блюдо');

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? '').trim();
    const name = field('name');
    if (!name) {
      setError('Введите название.');
      return;
    }

    if (isRestaurant) {
      const address = field('address');
      if (!address) {
        setError('Введите адрес ресторана.');
        return;
      }
      const input: CreateRestaurantInput = {
        name,
        address,
        phone: field('phone'),
        isActive: data.has('active'),
      };
      setSaving(true);
      setError('');
      try {
        await onSaveRestaurant(input, editor.item?.id);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setSaving(false);
      }
      return;
    }

    const price = Number(field('price'));
    const stock = Number(field('stock') || '0');
    if (!Number.isFinite(price) || price <= 0) {
      setError('Цена должна быть больше 0.');
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Количество порций должно быть целым неотрицательным числом.');
      return;
    }

    const base = {
      name,
      description: field('description'),
      price,
      stock,
      isActive: data.has('active'),
    };

    setSaving(true);
    setError('');
    try {
      if (editor.item) {
        await onSaveDish(base, editor.item.id);
      } else {
        const restaurantId = restaurant?.id;
        if (!restaurantId) {
          setError('Не выбран ресторан.');
          return;
        }
        await onSaveDish({ ...base, restaurantId });
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="editor-title" onCancel={onClose}>
      <form onSubmit={submit} onChange={() => setError('')}>
        <h2 id="editor-title">{title}</h2>
        <label className="field">
          Название
          <input
            name="name"
            required
            maxLength={255}
            defaultValue={editor.item?.name}
          />
        </label>
        {editor.kind === 'restaurant' ? (
          <>
            <label className="field">
              Адрес
              <input
                name="address"
                required
                maxLength={1000}
                defaultValue={editor.item?.address}
              />
            </label>
            <label className="field">
              Телефон
              <input
                name="phone"
                type="tel"
                maxLength={20}
                defaultValue={editor.item?.phone ?? ''}
              />
            </label>
          </>
        ) : (
          <>
            <label className="field">
              Описание
              <textarea
                name="description"
                maxLength={2000}
                defaultValue={editor.item?.description}
              />
            </label>
            <div className="admin-numbers">
              <label className="field">
                Цена, ₽
                <input
                  name="price"
                  type="number"
                  required
                  min="0.01"
                  max="99999999.99"
                  step="0.01"
                  defaultValue={editor.item?.price}
                />
              </label>
              <label className="field">
                Порций в наличии
                <input
                  name="stock"
                  type="number"
                  required
                  min="0"
                  max="2147483647"
                  defaultValue={editor.item?.stock ?? 0}
                />
              </label>
            </div>
          </>
        )}
        <label className="field">
          <input
            type="checkbox"
            name="active"
            defaultChecked={editor.item?.isActive ?? true}
          />
          {isRestaurant ? 'Ресторан активен' : 'Показывать в меню'}
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button
            type="button"
            className="outline"
            disabled={saving}
            onClick={onClose}
          >
            Отмена
          </button>
          <button className="primary" disabled={saving}>
            {saving ? 'Сохранение…' : 'Сохранить'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
