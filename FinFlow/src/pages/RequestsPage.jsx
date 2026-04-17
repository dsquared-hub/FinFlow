import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAppStore } from '../store/appStore';
import { formatDate, formatMoney, priorityLabels, statusLabels, translateLabel, typeLabels } from '../utils/format';
import { RequestUpdateModal } from '../components/admin/RequestUpdateModal';

function getInitialFilters(locationState) {
  return {
    search: '',
    status: '',
    priority: '',
    type: '',
    ...(locationState?.initialFilters ?? {}),
  };
}

export function RequestsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const session = useAppStore((state) => state.session);
  const pushToast = useAppStore((state) => state.pushToast);
  const [meta, setMeta] = useState({ requestStatuses: [], requestPriorities: [], roles: [] });
  const [users, setUsers] = useState([]);
  const [data, setData] = useState({ items: [], total: 0, page: 1, pageSize: 10 });
  const [filters, setFilters] = useState(() => getInitialFilters(location.state));
  const [selected, setSelected] = useState(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    amount: '',
    type: 'Expense',
    priority: 'medium',
    summary: '',
    description: '',
  });

  const canManageRequests = ['super_admin', 'admin', 'moderator', 'manager'].includes(session.user.role);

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
    const [requests, currentMeta, allUsers] = await Promise.all([
      api(`/api/requests?${query}`),
      api('/api/meta'),
      ['super_admin', 'admin'].includes(session.user.role)
        ? api(`/api/users?actorId=${session.user.id}`)
        : Promise.resolve({ items: [] }),
    ]);

    setData(requests);
    setMeta(currentMeta);
    setUsers(allUsers.items.filter((item) => ['super_admin', 'admin', 'moderator', 'manager'].includes(item.role)));
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, [query]);

  async function handleUpdate(values) {
    if (!selected) return;

    setLoading(true);
    try {
      await api(`/api/requests/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ actorId: session.user.id, ...values }),
      });
      pushToast({ title: 'Заявка обновлена', tone: 'success' });
      setOpen(false);
      setSelected(null);
      await load();
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(event) {
    event.preventDefault();
    setCreating(true);
    try {
      await api('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          actorId: session.user.id,
          ...createForm,
          amount: Number(createForm.amount),
        }),
      });
      pushToast({ title: 'Заявка создана', tone: 'success' });
      setCreateForm({
        title: '',
        amount: '',
        type: 'Expense',
        priority: 'medium',
        summary: '',
        description: '',
      });
      await load();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="page-stack">
      {!canManageRequests ? (
        <section className="content-grid-v2 employee-requests-grid">
          <article className="premium-card employee-request-intro">
            <div className="section-head spacious-head">
              <div>
                <p className="section-kicker">Новая заявка</p>
                <h3>Создать заявку</h3>
              </div>
            </div>

            <p className="insight-description">
              Заполните форму, отправьте расход на согласование и отслеживайте решение в списке ниже.
            </p>

            <div className="employee-request-highlights">
              <div className="insight-item">
                <span>После отправки</span>
                <strong>Статус «Новая»</strong>
              </div>
              <div className="insight-item">
                <span>Согласование</span>
                <strong>Менеджер или модератор</strong>
              </div>
              <div className="insight-item">
                <span>Минимум данных</span>
                <strong>Сумма, тип и описание</strong>
              </div>
            </div>
          </article>

          <article className="premium-card employee-request-form-card">
            <div className="section-head spacious-head">
              <div>
                <p className="section-kicker">Форма</p>
                <h3>Детали расхода</h3>
              </div>
            </div>

            <form className="stack-form" onSubmit={handleCreate}>
              <div className="field-grid two-cols">
                <label>
                  <span>Название</span>
                  <input
                    placeholder="Например, такси до клиента"
                    value={createForm.title}
                    onChange={(event) => setCreateForm((state) => ({ ...state, title: event.target.value }))}
                  />
                </label>
                <label>
                  <span>Сумма</span>
                  <input
                    min="0"
                    placeholder="0"
                    step="1"
                    type="number"
                    value={createForm.amount}
                    onChange={(event) => setCreateForm((state) => ({ ...state, amount: event.target.value }))}
                  />
                </label>
              </div>

              <div className="field-grid two-cols">
                <label>
                  <span>Тип заявки</span>
                  <select
                    value={createForm.type}
                    onChange={(event) => setCreateForm((state) => ({ ...state, type: event.target.value }))}
                  >
                    <option value="Expense">Общее</option>
                    <option value="Travel">Поездка</option>
                    <option value="Office">Офис</option>
                    <option value="Food">Питание</option>
                    <option value="Software">ПО</option>
                  </select>
                </label>
                <label>
                  <span>Приоритет</span>
                  <select
                    value={createForm.priority}
                    onChange={(event) => setCreateForm((state) => ({ ...state, priority: event.target.value }))}
                  >
                    {meta.requestPriorities.map((priority) => (
                      <option key={priority} value={priority}>
                        {translateLabel(priorityLabels, priority)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                <span>Краткое описание</span>
                <input
                  placeholder="Одной строкой опишите цель расхода"
                  value={createForm.summary}
                  onChange={(event) => setCreateForm((state) => ({ ...state, summary: event.target.value }))}
                />
              </label>

              <label>
                <span>Подробности</span>
                <textarea
                  placeholder="Добавьте контекст для согласования"
                  rows="4"
                  value={createForm.description}
                  onChange={(event) => setCreateForm((state) => ({ ...state, description: event.target.value }))}
                />
              </label>

              <button className="primary-button" disabled={creating} type="submit">
                {creating ? 'Создание...' : 'Отправить заявку'}
              </button>
            </form>
          </article>
        </section>
      ) : null}

      <section className="premium-card list-card">
        <div className="section-head spacious-head">
          <div>
            <p className="section-kicker">{canManageRequests ? 'Управление заявками' : 'Рабочий кабинет'}</p>
            <h3>{canManageRequests ? 'Все заявки' : 'Мои заявки'}</h3>
          </div>
        </div>

        <div className="filters-row">
          <input
            placeholder="ID, пользователь, заголовок"
            value={filters.search}
            onChange={(event) => setFilters((state) => ({ ...state, search: event.target.value }))}
          />
          <select value={filters.status} onChange={(event) => setFilters((state) => ({ ...state, status: event.target.value }))}>
            <option value="">Все статусы</option>
            {meta.requestStatuses.map((status) => (
              <option key={status} value={status}>
                {translateLabel(statusLabels, status)}
              </option>
            ))}
          </select>
          <select value={filters.priority} onChange={(event) => setFilters((state) => ({ ...state, priority: event.target.value }))}>
            <option value="">Все приоритеты</option>
            {meta.requestPriorities.map((priority) => (
              <option key={priority} value={priority}>
                {translateLabel(priorityLabels, priority)}
              </option>
            ))}
          </select>
          <input
            placeholder="Тип заявки"
            value={filters.type}
            onChange={(event) => setFilters((state) => ({ ...state, type: event.target.value }))}
          />
        </div>

        <div className="table-wrap">
          <table className="saas-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Пользователь</th>
                <th>Тип</th>
                <th>Заголовок</th>
                <th>Создана</th>
                <th>Обновлена</th>
                <th>Статус</th>
                <th>Приоритет</th>
                <th>Ответственный</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.id}</td>
                  <td>{item.user?.fullName}</td>
                  <td>{translateLabel(typeLabels, item.type)}</td>
                  <td>
                    <button className="link-button" onClick={() => navigate(`/admin/requests/${item.id}`)} type="button">
                      {item.title}
                    </button>
                    <div className="muted-text">{formatMoney(item.amount)}</div>
                  </td>
                  <td>{formatDate(item.createdAt)}</td>
                  <td>{formatDate(item.updatedAt)}</td>
                  <td>
                    <span className={`status-pill ${item.status}`}>{translateLabel(statusLabels, item.status)}</span>
                  </td>
                  <td>{translateLabel(priorityLabels, item.priority)}</td>
                  <td>{item.assignedAdmin?.fullName || '—'}</td>
                  <td>
                    {canManageRequests ? (
                      <button
                        className="ghost-button"
                        onClick={() => {
                          setSelected(item);
                          setOpen(true);
                        }}
                        type="button"
                      >
                        Изменить
                      </button>
                    ) : (
                      <button className="ghost-button" onClick={() => navigate(`/admin/requests/${item.id}`)} type="button">
                        Открыть
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!data.items.length ? (
          <div className="premium-empty">
            <h3>{canManageRequests ? 'Заявок пока нет' : 'У вас пока нет заявок'}</h3>
            <p>{canManageRequests ? 'Измените фильтры или дождитесь новых обращений.' : 'Создайте первую заявку через форму выше.'}</p>
          </div>
        ) : null}
      </section>

      {canManageRequests ? (
        <RequestUpdateModal
          assignees={users}
          key={selected?.id ?? 'request-update'}
          loading={loading}
          onClose={() => setOpen(false)}
          onSubmit={handleUpdate}
          open={open}
          priorities={meta.requestPriorities}
          requestItem={selected}
          statuses={meta.requestStatuses}
        />
      ) : null}
    </div>
  );
}
