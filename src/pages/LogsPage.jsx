import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../components/ui/Modal';
import { api } from '../services/api';
import { useAppStore } from '../store/appStore';
import { formatDate } from '../utils/format';

function getEntityLabel(value) {
  if (value === 'user') return 'Пользователь';
  if (value === 'request') return 'Заявка';
  if (value === 'auth') return 'Авторизация';
  return value || 'Система';
}

function resolveObjectAction(item, role) {
  if (item.entityType === 'request' && item.entityId) {
    return { enabled: true, label: 'Открыть заявку', to: `/admin/requests/${item.entityId}` };
  }

  if (item.entityType === 'user' && item.entityId && ['super_admin', 'admin'].includes(role)) {
    return { enabled: true, label: 'Открыть пользователя', to: `/admin/users/${item.entityId}` };
  }

  return { enabled: false, label: 'Объект недоступен', to: null };
}

export function LogsPage() {
  const navigate = useNavigate();
  const session = useAppStore((state) => state.session);
  const [data, setData] = useState({ items: [], total: 0, page: 1, pageSize: 10 });
  const [filters, setFilters] = useState({ search: '', actionType: '', entityType: '' });
  const [selected, setSelected] = useState(null);

  const query = useMemo(
    () => new URLSearchParams({ actorId: session.user.id, ...filters }).toString(),
    [filters, session.user.id],
  );

  useEffect(() => {
    api(`/api/logs?${query}`).then(setData).catch(() => undefined);
  }, [query]);

  const objectAction = selected
    ? resolveObjectAction(selected, session.user.role)
    : { enabled: false, label: 'Открыть объект', to: null };

  function handleOpenObject() {
    if (!selected || !objectAction.enabled || !objectAction.to) return;
    setSelected(null);
    navigate(objectAction.to);
  }

  return (
    <div className="page-stack">
      <section className="saas-card">
        <div className="section-head">
          <div>
            <p className="section-kicker">Журнал действий</p>
            <h3>Системный журнал</h3>
          </div>
        </div>

        <div className="filters-row">
          <input
            placeholder="Поиск по описанию"
            value={filters.search}
            onChange={(event) => setFilters((state) => ({ ...state, search: event.target.value }))}
          />
          <input
            placeholder="Тип действия"
            value={filters.actionType}
            onChange={(event) => setFilters((state) => ({ ...state, actionType: event.target.value }))}
          />
          <input
            placeholder="Объект"
            value={filters.entityType}
            onChange={(event) => setFilters((state) => ({ ...state, entityType: event.target.value }))}
          />
        </div>

        <div className="table-wrap">
          <table className="saas-table">
            <thead>
              <tr>
                <th>Дата</th>
                <th>Кто</th>
                <th>Тип</th>
                <th>Объект</th>
                <th>Описание</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id} className="clickable-row" onClick={() => setSelected(item)}>
                  <td>{formatDate(item.createdAt)}</td>
                  <td>{item.actorName || 'Система'}</td>
                  <td>{item.actionType}</td>
                  <td>{getEntityLabel(item.entityType)}</td>
                  <td>{item.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        footer={
          selected ? (
            <div className="button-row">
              <button className="ghost-button" onClick={() => setSelected(null)} type="button">
                Закрыть
              </button>
              <button
                className="primary-button"
                disabled={!objectAction.enabled}
                onClick={handleOpenObject}
                type="button"
              >
                {objectAction.label}
              </button>
            </div>
          ) : null
        }
        onClose={() => setSelected(null)}
        open={Boolean(selected)}
        title="Детали события"
      >
        {selected ? (
          <div className="detail-grid log-detail-grid">
            <div>
              <span>ID события</span>
              <strong>{selected.id}</strong>
            </div>
            <div>
              <span>Дата</span>
              <strong>{formatDate(selected.createdAt)}</strong>
            </div>
            <div>
              <span>Исполнитель</span>
              <strong>{selected.actorName || 'Система'}</strong>
            </div>
            <div>
              <span>Тип действия</span>
              <strong>{selected.actionType}</strong>
            </div>
            <div>
              <span>Объект</span>
              <strong>{getEntityLabel(selected.entityType)}</strong>
            </div>
            <div>
              <span>ID объекта</span>
              <strong>{selected.entityId || '—'}</strong>
            </div>
            <div className="log-detail-text">
              <span>Описание</span>
              <strong>{selected.description}</strong>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
