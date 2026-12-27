import { useEffect, useRef, useState, type FormEvent } from 'react';
import { dishes, money, photo } from '../dishes';
import { toIdString } from '../contracts';
import { Icon } from '../shared';
import {
  loadAdminRestaurants,
  saveAdminRestaurants,
  type StoredMenuItem,
  type StoredRestaurant,
} from '../storageAdapters';

type Editor =
  | { kind: 'restaurant'; item?: StoredRestaurant }
  | { kind: 'dish'; item?: StoredMenuItem };

const DEMO_RESTAURANTS: StoredRestaurant[] = [
  {
    id: 'demo',
    name: 'На обед',
    address: 'Москва, ул. Садовая, 12',
    phone: '',
    isActive: true,
    menu: dishes.map(({ id, title, description, price }) => ({
      id,
      name: title,
      description,
      price,
      stock: 12,
      isActive: true,
    })),
  },
];

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((row) => row.id === item.id)
    ? items.map((row) => (row.id === item.id ? item : row))
    : [...items, item];
}

export function Admin() {
  const [restaurants, setRestaurants] = useState<StoredRestaurant[]>(() =>
    loadAdminRestaurants(DEMO_RESTAURANTS),
  );
  const [selectedId, setSelectedId] = useState(() => restaurants[0]?.id ?? 'demo');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState('');
  const restaurant = restaurants.find((row) => row.id === selectedId) ?? restaurants[0];

  function save(updated: StoredRestaurant) {
    const next = upsert(restaurants, updated);
    setRestaurants(next);
    setSelectedId(updated.id);
    setEditor(null);
    const saved = saveAdminRestaurants(next);
    setNotice(
      saved
        ? 'Изменения сохранены в этом браузере.'
        : 'Хранилище недоступно. Изменения видны до выхода из кабинета.',
    );
  }

  return (
    <main className="wrap admin" id="page">
      <h1>Кабинет администратора</h1>
      <p className="subtitle">Деморежим · Изменения видны только в этом кабинете.</p>
      <div className="actions">
        <h2>Рестораны</h2>
        <button className="outline" onClick={() => setEditor({ kind: 'restaurant' })}>
          + Ресторан
        </button>
      </div>
      <div className="restaurants" role="group" aria-label="Выбор ресторана">
        {restaurants.map((row) => (
          <button
            key={row.id}
            className="filter"
            aria-pressed={row.id === restaurant.id}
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
      <section className="panel actions restaurant">
        <div>
          <h3>{restaurant.name}</h3>
          <p className="hint">
            {restaurant.address}
            {restaurant.phone && ' · ' + restaurant.phone}
          </p>
        </div>
        <span className="badge">{restaurant.isActive ? 'Активен' : 'Отключён'}</span>
        <button
          className="outline"
          onClick={() => setEditor({ kind: 'restaurant', item: restaurant })}
        >
          Изменить ресторан
        </button>
      </section>
      <p role="status" className="hint">
        {notice}
      </p>
      <div className="actions">
        <h2>Блюда ({restaurant.menu.length})</h2>
        {restaurant.isActive && (
          <button className="primary" onClick={() => setEditor({ kind: 'dish' })}>
            + Добавить блюдо
          </button>
        )}
      </div>
      {!restaurant.isActive && (
        <p className="notice">Включите ресторан, чтобы добавлять блюда.</p>
      )}
      {!restaurant.menu.length && <p className="panel">В меню пока нет блюд.</p>}
      <section className="admin-menu" aria-label="Меню ресторана">
        {restaurant.menu.map((item) => {
          const original = dishes.find((dish) => dish.id === item.id);
          return (
            <article className="card" key={item.id}>
              {original ?


(
                <img src={photo(original)} alt="" />
              ) : (
                <div className="placeholder">
                  <Icon name="cutlery" />
                </div>
              )}
              <div className="details">
                <h3>{item.name}</h3>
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
                  aria-label={'Изменить блюдо ' + item.name}
                  onClick={() => setEditor({ kind: 'dish', item })}
                >
                  Изменить
                </button>
              </div>
            </article>
          );
        })}
      </section>
      {editor && (
        <EditorDialog
          editor={editor}
          restaurants={restaurants}
          restaurant={restaurant}
          onSave={save}
          onClose={() => setEditor(null)}
        />
      )}
    </main>
  );
}

interface EditorProps {
  editor: Editor;
  restaurants: StoredRestaurant[];
  restaurant: StoredRestaurant;
  onSave: (value: StoredRestaurant) => void;
  onClose: () => void;
}

function EditorDialog({
  editor,
  restaurants,
  restaurant,
  onSave,
  onClose,
}: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const isRestaurant = editor.kind === 'restaurant';
  const title =
    (editor.item ? 'Изменить ' : 'Добавить ') +
    (isRestaurant ? 'ресторан' : 'блюдо');

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? '').trim();
    const name = field('name');
    if (!name) return setError('Введите название.');

    const entries = isRestaurant ? restaurants : restaurant.menu;
    if (
      entries.some(
        (row) =>
          row.id !== editor.item?.id &&
          row.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      return setError(
        isRestaurant
          ? 'Ресторан с таким названием уже есть.'
          : 'Такое блюдо уже есть в этом ресторане.',
      );
    }

    const id = editor.item?.id ?? `${editor.kind}-${toIdString(Date.now())}`;
    const isActive = data.has('active');

    if (editor.kind === 'restaurant') {
      const address = field('address');
      if (!address) return setError('Введите адрес ресторана.');
      onSave({
        id,
        name,
        isActive,
        address,
        phone: field('phone'),
        menu: editor.item?.menu ?? [],
      });
    } else {
      const dish: StoredMenuItem = {
        id,
        name,
        isActive,
        description: field('description'),
        price: Number(field('price')),
        stock: Number(field('stock')),
      };
      onSave({ ...restaurant, menu: upsert(restaurant.menu, dish) });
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
            maxLength={100}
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
                defaultValue={editor.item?.address}
/>
            </label>
            <label className="field">
              Телефон
              <input
                name="phone"
                type="tel"
                defaultValue={editor.item?.phone}
              />
            </label>
          </>
        ) : (
          <>
            <label className="field">
              Описание
              <textarea
                name="description"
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
          <button type="button" className="outline" onClick={onClose}>
            Отмена
          </button>
          <button className="primary">Сохранить</button>
        </div>
      </form>
    </dialog>
  );
}