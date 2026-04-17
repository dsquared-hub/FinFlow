export function DocumentationPage() {
  const sections = [
    {
      title: 'О продукте',
      description:
        'FinFlow это административная система для управления пользователями, заявками и внутренними процессами согласования.',
      points: ['Роли и доступы', 'Панель мониторинга', 'Журнал действий'],
    },
    {
      title: 'Как работает система',
      description:
        'Пользователи входят в свой кабинет, работают по своей роли и проходят понятный маршрут от создания заявки до её обработки.',
      points: ['Регистрация и вход', 'Создание заявки сотрудником', 'Обработка заявки менеджером'],
    },
    {
      title: 'История и контроль',
      description:
        'Каждая заявка хранит историю изменений, комментарии и события, чтобы весь процесс оставался прозрачным.',
      points: ['Таймлайн заявки', 'Комментарии и заметки', 'Глобальный аудит действий'],
    },
    {
      title: 'Файлы и анализ',
      description:
        'В проекте уже подготовлена документация по будущему модулю загрузки файлов и автоматического анализа содержимого.',
      points: ['Сценарий загрузки файлов', 'Анализ документа', 'Привязка к заявке'],
    },
  ];

  const materials = [
    { name: 'README', purpose: 'Быстрый запуск проекта и общая информация.' },
    { name: 'PROJECT_DESCRIPTION', purpose: 'Полное описание продукта и пользовательского опыта.' },
    { name: 'HACKATHON_PRESENTATION_DESCRIPTION', purpose: 'Материал для презентации и устного выступления.' },
    { name: 'FILE_ANALYSIS_FEATURE', purpose: 'Документация по модулю загрузки и анализа файлов.' },
  ];

  return (
    <div className="page-stack">
      <section className="premium-card">
        <div className="section-head spacious-head">
          <div>
            <p className="section-kicker">Документация</p>
            <h3>Материалы по FinFlow</h3>
          </div>
        </div>
        <p className="page-subtitle docs-subtitle">
          Этот раздел собирает ключевую информацию о продукте, его сценариях, ролях и развитии. Он нужен как для
          внутренней команды, так и для подготовки демонстрации.
        </p>
      </section>

      <section className="docs-grid">
        {sections.map((section) => (
          <article key={section.title} className="premium-card docs-card">
            <p className="section-kicker">Раздел</p>
            <h3>{section.title}</h3>
            <p className="docs-copy">{section.description}</p>
            <div className="docs-tags">
              {section.points.map((point) => (
                <span key={point} className="docs-tag">
                  {point}
                </span>
              ))}
            </div>
          </article>
        ))}
      </section>

      <section className="content-grid-v2">
        <article className="premium-card list-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Что описано</p>
              <h3>Основные материалы</h3>
            </div>
          </div>
          <div className="docs-list">
            {materials.map((item) => (
              <div key={item.name} className="docs-list-item">
                <strong>{item.name}</strong>
                <p>{item.purpose}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="premium-card list-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Для чего это нужно</p>
              <h3>Практическая польза</h3>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-row">
              <span>Подготовка демонстрации</span>
              <strong>Структурированно</strong>
            </div>
            <div className="signal-row">
              <span>Передача проекта</span>
              <strong>Быстрее</strong>
            </div>
            <div className="signal-row">
              <span>Планирование развития</span>
              <strong>Понятнее</strong>
            </div>
            <div className="signal-row">
              <span>Презентация на хакатоне</span>
              <strong>Готово</strong>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
