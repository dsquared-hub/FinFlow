import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../components/ui/Modal';
import { api } from '../services/api';
import { useAppStore } from '../store/appStore';
import { formatDate, formatMoney, statusLabels, translateLabel } from '../utils/format';

function WeeklyTrendChart({ items, onOpen }) {
  const width = 1000;
  const height = 240;
  const top = 20;
  const bottom = 34;
  const usableHeight = height - top - bottom;
  const max = Math.max(...items.map((item) => item.value), 1);
  const step = width / Math.max(items.length - 1, 1);

  const points = items.map((item, index) => {
    const x = index * step;
    const y = top + usableHeight - (item.value / max) * usableHeight;
    return { ...item, x, y };
  });

  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const area = `0,${height - bottom} ${line} ${width},${height - bottom}`;

  return (
    <button className="trend-chart trend-chart-button" onClick={onOpen} type="button">
      <div className="trend-grid" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>

      <svg className="trend-svg" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="trend-fill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#7f97ff" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#7f97ff" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="trend-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6b85ff" />
            <stop offset="100%" stopColor="#a7b8ff" />
          </linearGradient>
        </defs>

        <polygon fill="url(#trend-fill)" points={area} />
        <polyline
          fill="none"
          points={line}
          stroke="url(#trend-stroke)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point) => (
          <g key={point.label}>
            <circle cx={point.x} cy={point.y} fill="#0e1420" r="7" />
            <circle cx={point.x} cy={point.y} fill="#dce5ff" r="4.5" stroke="#6b85ff" strokeWidth="3" />
          </g>
        ))}
      </svg>

      <div className="trend-bottom">
        {items.map((item) => (
          <div key={item.label} className="trend-point">
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </button>
  );
}

function getWeeklyTrend(items) {
  if (items.length < 2) return 0;

  const middle = Math.ceil(items.length / 2);
  const firstHalf = items.slice(0, middle).reduce((sum, item) => sum + item.value, 0);
  const secondHalf = items.slice(middle).reduce((sum, item) => sum + item.value, 0);

  if (firstHalf === 0) return 0;
  return Math.round(((secondHalf - firstHalf) / firstHalf) * 100);
}

function getPeakDay(items) {
  return items.reduce((top, item) => (item.value > top.value ? item : top), items[0]);
}

export function DashboardPage() {
  const navigate = useNavigate();
  const session = useAppStore((state) => state.session);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [insight, setInsight] = useState(null);

  useEffect(() => {
    api(`/api/dashboard?actorId=${session.user.id}`)
      .then(setData)
      .catch((currentError) => setError(currentError.message));
  }, [session.user.id]);

  const statusEntries = useMemo(() => {
    if (!data) return [];

    return Object.entries(data.stats.statusCounts)
      .map(([status, count]) => ({ status, count }))
      .filter((item) => item.count > 0)
      .sort((left, right) => right.count - left.count);
  }, [data]);

  const chartValues = useMemo(() => {
    if (!statusEntries.length) return [35, 22, 18, 25];
    return statusEntries.map((item) => item.count);
  }, [statusEntries]);

  const weeklyItems = useMemo(
    () => [
      { label: 'Пн', value: 12 },
      { label: 'Вт', value: 18 },
      { label: 'Ср', value: 16 },
      { label: 'Чт', value: 24 },
      { label: 'Пт', value: 22 },
      { label: 'Сб', value: 17 },
      { label: 'Вс', value: 26 },
    ],
    [],
  );

  const weeklyTotal = weeklyItems.reduce((sum, item) => sum + item.value, 0);
  const weeklyAverage = Math.round(weeklyTotal / weeklyItems.length);
  const weeklyTrend = getWeeklyTrend(weeklyItems);
  const peakDay = getPeakDay(weeklyItems);

  const totalFlow = chartValues.reduce((sum, value) => sum + value, 0) || 1;
  const partOne = Math.round(((chartValues[0] ?? 0) / totalFlow) * 360);
  const partTwo = Math.round((((chartValues[0] ?? 0) + (chartValues[1] ?? 0)) / totalFlow) * 360);
  const partThree = Math.round(
    (((chartValues[0] ?? 0) + (chartValues[1] ?? 0) + (chartValues[2] ?? 0)) / totalFlow) * 360,
  );

  const ringStyle = {
    background: `conic-gradient(
      #2d5bff 0 ${partOne}deg,
      #7c8cff ${partOne}deg ${partTwo}deg,
      #8fd3ff ${partTwo}deg ${partThree}deg,
      #d7e6ff ${partThree}deg 360deg
    )`,
  };

  function openInsight(title, description, items) {
    setInsight({ title, description, items });
  }

  function openWeeklyOverview() {
    openInsight(
      'Объём заявок за неделю',
      'Подробная динамика по дням недели.',
      weeklyItems.map((item) => ({
        label: item.label,
        value: `${item.value} заявок`,
      })),
    );
  }

  if (error) {
    return (
      <div className="premium-empty">
        <h3>Не удалось загрузить панель</h3>
        <p>{error}</p>
      </div>
    );
  }

  if (!data) {
    return <div className="premium-loading">Загрузка аналитики...</div>;
  }

  const metrics = [
    {
      label: 'Пользователи',
      value: data.stats.totalUsers,
      note: 'в системе',
      action: () => navigate('/admin/users'),
    },
    {
      label: 'Активные',
      value: data.stats.activeUsers,
      note: 'в рабочем статусе',
      action: () => navigate('/admin/users', { state: { initialFilters: { status: 'active' } } }),
    },
    {
      label: 'Заблокированные',
      value: data.stats.blockedUsers,
      note: 'требуют внимания',
      action: () => navigate('/admin/users', { state: { initialFilters: { status: 'blocked' } } }),
    },
    {
      label: 'Заявки',
      value: data.stats.totalRequests,
      note: 'во всех потоках',
      action: () => navigate('/admin/requests'),
    },
  ];

  const focusSignals = [
    {
      label: 'Новых заявок',
      value: data.stats.newRequests,
      action: () => navigate('/admin/requests', { state: { initialFilters: { status: 'new' } } }),
    },
    {
      label: 'Отклонено',
      value: data.stats.statusCounts.rejected,
      action: () => navigate('/admin/requests', { state: { initialFilters: { status: 'rejected' } } }),
    },
    {
      label: 'Одобрено',
      value: data.stats.statusCounts.approved,
      action: () => navigate('/admin/requests', { state: { initialFilters: { status: 'approved' } } }),
    },
    {
      label: 'Нужно внимания',
      value: data.stats.blockedUsers + data.stats.statusCounts.rejected,
      action: () =>
        openInsight('Нужно внимания', 'Пользователи и заявки, которым нужен ручной контроль.', [
          { label: 'Заблокированные пользователи', value: `${data.stats.blockedUsers}` },
          { label: 'Отклонённые заявки', value: `${data.stats.statusCounts.rejected}` },
        ]),
    },
  ];

  return (
    <div className="dashboard-v2">
      <section className="hero-grid">
        <article className="premium-card hero-summary-card">
          <div className="hero-summary-head">
            <div>
              <p className="section-kicker">Обзор</p>
              <h2>Операционная устойчивость</h2>
            </div>
            <button className="secondary-button" onClick={() => navigate('/admin/requests')} type="button">
              Открыть поток
            </button>
          </div>

          <div className="hero-summary-stats">
            {metrics.map((item) => (
              <button key={item.label} className="metric-block metric-block-button" onClick={item.action} type="button">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
                <small>{item.note}</small>
              </button>
            ))}
          </div>

          <div className="hero-summary-footer">
            <div className="signal-block">
              <span>Роль</span>
              <strong>{session.user.roleLabel}</strong>
            </div>
            <div className="signal-block">
              <span>Новых заявок</span>
              <strong>{data.stats.newRequests}</strong>
            </div>
            <div className="signal-block">
              <span>Система</span>
              <strong>SQLite / локальный API</strong>
            </div>
          </div>
        </article>

        <article className="premium-card status-ring-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Структура потока</p>
              <h3>Статусы заявок</h3>
            </div>
          </div>

          <div className="ring-chart-wrap">
            <div className="ring-chart" style={ringStyle}>
              <div className="ring-chart-center">
                <span>Всего</span>
                <strong>{data.stats.totalRequests}</strong>
              </div>
            </div>

            <div className="ring-legend">
              {statusEntries.map((item, index) => (
                <button
                  key={item.status}
                  className="ring-legend-item ring-legend-button"
                  onClick={() => navigate('/admin/requests', { state: { initialFilters: { status: item.status } } })}
                  type="button"
                >
                  <span className={`legend-dot dot-${index + 1}`} />
                  <div>
                    <strong>{translateLabel(statusLabels, item.status)}</strong>
                    <p>{item.count} шт.</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </article>
      </section>

      <section className="analytics-grid">
        <article className="premium-card chart-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Динамика</p>
              <h3>Объём заявок за неделю</h3>
            </div>
            <span className="inline-note">Спокойный тренд по дням</span>
          </div>

          <div className="chart-summary-row chart-summary-row-compact">
            <button className="chart-summary-primary chart-summary-button" onClick={openWeeklyOverview} type="button">
              <span>Всего</span>
              <strong>{weeklyTotal}</strong>
            </button>
            <button
              className="chart-summary-stat chart-summary-button"
              onClick={() =>
                openInsight('Среднее значение', 'Среднее число заявок в день за неделю.', [
                  { label: 'Среднее за день', value: `${weeklyAverage}` },
                ])
              }
              type="button"
            >
              <span>Среднее</span>
              <strong>{weeklyAverage}</strong>
            </button>
            <button
              className="chart-summary-stat chart-summary-button"
              onClick={() =>
                openInsight('Пиковый день', 'День с наибольшим количеством заявок.', [
                  { label: peakDay.label, value: `${peakDay.value} заявок` },
                ])
              }
              type="button"
            >
              <span>Пиковый день</span>
              <strong>{peakDay.label}</strong>
            </button>
            <button
              className="chart-summary-stat chart-summary-button"
              onClick={() =>
                openInsight('Тренд недели', 'Изменение объёма заявок между первой и второй частью недели.', [
                  { label: 'Текущий тренд', value: `${weeklyTrend >= 0 ? '+' : ''}${weeklyTrend}%` },
                ])
              }
              type="button"
            >
              <span>Тренд</span>
              <strong className={weeklyTrend >= 0 ? 'trend-up' : 'trend-down'}>
                {weeklyTrend >= 0 ? '+' : ''}
                {weeklyTrend}%
              </strong>
            </button>
          </div>

          <div className="chart-surface chart-surface-soft">
            <WeeklyTrendChart items={weeklyItems} onOpen={openWeeklyOverview} />
          </div>
        </article>

        <article className="premium-card kpi-stack-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Фокус</p>
              <h3>Ключевые сигналы</h3>
            </div>
          </div>

          <div className="signal-stack">
            {focusSignals.map((item) => (
              <button key={item.label} className="signal-row signal-row-button" onClick={item.action} type="button">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </button>
            ))}
          </div>
        </article>
      </section>

      <section className="content-grid-v2">
        <article className="premium-card list-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Последние действия</p>
              <h3>Системная активность</h3>
            </div>
          </div>

          <div className="activity-feed">
            {data.recentActions.map((item) => (
              <div key={item.id} className="activity-row">
                <div className="activity-row-marker" />
                <div className="activity-row-copy">
                  <strong>{item.description}</strong>
                  <p>{item.actorName || 'Система'}</p>
                </div>
                <span>{formatDate(item.createdAt)}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="premium-card list-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Операции</p>
              <h3>Последние заявки</h3>
            </div>
          </div>

          <div className="request-stream">
            {data.recentRequests.map((item) => (
              <button
                key={item.id}
                className="request-stream-row"
                onClick={() => navigate(`/admin/requests/${item.id}`)}
                type="button"
              >
                <div className="request-stream-meta">
                  <strong>{item.title}</strong>
                  <p>{item.user?.fullName || item.id}</p>
                </div>
                <div className="request-stream-side">
                  <span className={`status-pill ${item.status}`}>{translateLabel(statusLabels, item.status)}</span>
                  <strong>{formatMoney(item.amount)}</strong>
                </div>
              </button>
            ))}
          </div>
        </article>
      </section>

      <Modal
        footer={
          insight ? (
            <button className="primary-button" onClick={() => setInsight(null)} type="button">
              Закрыть
            </button>
          ) : null
        }
        onClose={() => setInsight(null)}
        open={Boolean(insight)}
        title={insight?.title ?? 'Детали'}
      >
        {insight ? (
          <div className="insight-list">
            {insight.description ? <p className="insight-description">{insight.description}</p> : null}
            {insight.items.map((item) => (
              <div key={item.label} className="insight-item">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
