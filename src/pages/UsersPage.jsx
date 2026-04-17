import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAppStore } from '../store/appStore';
import { formatDate, roleLabels, statusLabels, translateLabel } from '../utils/format';
import { UserFormModal } from '../components/admin/UserFormModal';

function getInitialFilters(locationState) {
  return {
    search: '',
    role: '',
    status: '',
    ...(locationState?.initialFilters ?? {}),
  };
}

export function UsersPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const session = useAppStore((state) => state.session);
  const pushToast = useAppStore((state) => state.pushToast);
  const [meta, setMeta] = useState({ roles: [] });
  const [data, setData] = useState({ items: [], total: 0, page: 1, pageSize: 10 });
  const [filters, setFilters] = useState(() => getInitialFilters(location.state));
  const [modalUser, setModalUser] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (location.state?.initialFilters) {
      setFilters((current) => ({ ...current, ...location.state.initialFilters }));
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const query = useMemo(
    () => new URLSearchParams({ actorId: session.user.id, ...filters }).toString(),
    [filters, session.user.id],
  );

  async function load() {
    const [users, currentMeta] = await Promise.all([api(`/api/users?${query}`), api('/api/meta')]);
    setData(users);
    setMeta(currentMeta);
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, [query]);

  async function handleSave(values) {
    setSaving(true);
    try {
      if (modalUser?.id) {
        await api(`/api/users/${modalUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ actorId: session.user.id, ...values }),
        });
        pushToast({ title: 'Пользователь обновлён', tone: 'success' });
      } else {
        await api('/api/users', {
          method: 'POST',
          body: JSON.stringify({ actorId: session.user.id, ...values }),
        });
        pushToast({ title: 'Пользователь создан', tone: 'success' });
      }
      setModalOpen(false);
      setModalUser(null);
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(userId) {
    if (!window.confirm('Удалить пользователя?')) return;
    await api(`/api/users/${userId}?actorId=${session.user.id}`, { method: 'DELETE' });
    pushToast({ title: 'Пользователь удалён', tone: 'success' });
    await load();
  }

  return (
    <div className="page-stack">
      <section className="saas-card premium-table-card">
        <div className="section-head spacious-head">
          <div>
            <p className="section-kicker">Управление пользователями</p>
            <h3>Пользователи</h3>
          </div>
          <div className="table-toolbar-actions">
            <span className="table-toolbar-chip">Всего: {data.total}</span>
            <button
              className="primary-button"
              onClick={() => {
                setModalUser(null);
                setModalOpen(true);
              }}
              type="button"
            >
              Добавить пользователя
            </button>
          </div>
        </div>

        <div className="filters-row premium-filters">
          <input
            placeholder="Имя, email, телефон"
            value={filters.search}
            onChange={(event) => setFilters((state) => ({ ...state, search: event.target.value }))}
          />
          <select value={filters.role} onChange={(event) => setFilters((state) => ({ ...state, role: event.target.value }))}>
            <option value="">Все роли</option>
            {meta.roles.map((role) => (
              <option key={role.value} value={role.value}>
                {roleLabels[role.value] ?? role.label}
              </option>
            ))}
          </select>
          <select value={filters.status} onChange={(event) => setFilters((state) => ({ ...state, status: event.target.value }))}>
            <option value="">Все статусы</option>
            <option value="active">активен</option>
            <option value="inactive">неактивен</option>
            <option value="blocked">заблокирован</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="saas-table premium-data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Пользователь</th>
                <th>Контакты</th>
                <th>Роль</th>
                <th>Статус</th>
                <th>Регистрация</th>
                <th>Активность</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((user) => (
                <tr key={user.id}>
                  <td>
                    <span className="mono-chip">{user.id.slice(0, 8)}</span>
                  </td>
                  <td>
                    <div className="entity-cell">
                      <span className="entity-avatar">{user.avatar || user.fullName.slice(0, 2).toUpperCase()}</span>
                      <div className="entity-copy">
                        <button className="link-button" onClick={() => navigate(`/admin/users/${user.id}`)} type="button">
                          {user.fullName}
                        </button>
                        <span>{user.login}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="table-secondary">
                      <strong>{user.email}</strong>
                      <span>{user.phone}</span>
                    </div>
                  </td>
                  <td>{roleLabels[user.role] ?? user.roleLabel}</td>
                  <td>
                    <span className={`status-pill ${user.status}`}>
                      {translateLabel(statusLabels, user.isBlocked ? 'blocked' : user.status)}
                    </span>
                  </td>
                  <td>{formatDate(user.createdAt)}</td>
                  <td>{formatDate(user.lastActivity)}</td>
                  <td>
                    <div className="table-actions compact-actions">
                      <button
                        className="icon-shell small-shell"
                        onClick={() => {
                          setModalUser(user);
                          setModalOpen(true);
                        }}
                        type="button"
                      >
                        ⋯
                      </button>
                      <button className="ghost-button danger" onClick={() => handleDelete(user.id)} type="button">
                        Удалить
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!data.items.length ? (
          <div className="premium-empty">
            <h3>Нет пользователей</h3>
            <p>Попробуйте изменить фильтры или создать нового пользователя.</p>
          </div>
        ) : null}
      </section>

      <UserFormModal
        key={modalUser?.id ?? 'create-user'}
        initialValues={modalUser}
        loading={saving}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
        open={modalOpen}
        roles={meta.roles}
      />
    </div>
  );
}
