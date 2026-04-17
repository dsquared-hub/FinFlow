import { useRef, useState } from 'react';
import { useAppStore } from '../store/appStore';

const SUPPORTED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'png', 'jpg', 'jpeg', 'txt', 'csv', 'json'];
const SUPPORTED_FORMATS = ['PDF', 'DOCX', 'XLSX', 'PNG', 'JPG', 'TXT', 'CSV', 'JSON'];

function formatFileSize(size) {
  if (size < 1024) return `${size} Б`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} КБ`;
  return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
}

function getExtension(fileName) {
  return fileName.split('.').pop()?.toLowerCase() ?? '';
}

function bytesToText(arrayBuffer) {
  return new TextDecoder('utf-8', { fatal: false }).decode(arrayBuffer);
}

function getBinarySignature(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer.slice(0, 8));
  return Array.from(bytes)
    .map((value) => value.toString(16).padStart(2, '0'))
    .join(' ')
    .toUpperCase();
}

function countMatches(text, pattern) {
  return (text.match(pattern) ?? []).length;
}

function loadImageMetadata(file) {
  return new Promise((resolve, reject) => {
    const src = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      resolve({
        width: image.width,
        height: image.height,
        orientation: image.width >= image.height ? 'Горизонтальное' : 'Вертикальное',
      });
      URL.revokeObjectURL(src);
    };

    image.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error('Не удалось прочитать изображение.'));
    };

    image.src = src;
  });
}

async function analyzeTextFile(file) {
  const text = await file.text();
  const normalized = text.trim();
  const lines = normalized ? normalized.split(/\r?\n/).length : 0;
  const words = normalized ? normalized.split(/\s+/).filter(Boolean).length : 0;
  const characters = text.length;

  return {
    summary: 'Текстовый файл успешно прочитан и разобран локально.',
    details: [
      { label: 'Строк', value: String(lines) },
      { label: 'Слов', value: String(words) },
      { label: 'Символов', value: String(characters) },
    ],
    preview: normalized.slice(0, 220) || 'Файл пустой.',
  };
}

async function analyzePdfFile(file) {
  const buffer = await file.arrayBuffer();
  const text = bytesToText(buffer);
  const pageCount = Math.max(countMatches(text, /\/Type\s*\/Page\b/g), 1);
  const hasPdfSignature = text.startsWith('%PDF');

  return {
    summary: hasPdfSignature
      ? 'PDF-файл распознан. Выполнена базовая проверка структуры документа.'
      : 'Файл похож на PDF, но сигнатура читается не полностью.',
    details: [
      { label: 'Сигнатура', value: hasPdfSignature ? 'PDF подтверждён' : 'PDF не подтверждён' },
      { label: 'Оценка страниц', value: String(pageCount) },
      { label: 'Сигнатура байтов', value: getBinarySignature(buffer) },
    ],
    preview: 'Локально выполнен быстрый структурный анализ PDF без отправки файла на сервер.',
  };
}

async function analyzeOfficeFile(file, label) {
  const buffer = await file.arrayBuffer();
  const signature = getBinarySignature(buffer);
  const isZipContainer = signature.startsWith('50 4B');

  return {
    summary: `${label} загружен. Выполнена базовая проверка контейнера и формата файла.`,
    details: [
      { label: 'Контейнер', value: isZipContainer ? 'ZIP-структура подтверждена' : 'Контейнер не распознан' },
      { label: 'Сигнатура байтов', value: signature },
      { label: 'Назначение', value: label === 'DOCX' ? 'Документ' : 'Таблица' },
    ],
    preview: 'Для глубокого анализа офисных файлов потребуется отдельный парсер или backend-модуль.',
  };
}

async function analyzeImageFile(file) {
  const metadata = await loadImageMetadata(file);

  return {
    summary: 'Изображение успешно прочитано. Подходящий сценарий: чек, скриншот или подтверждающий документ.',
    details: [
      { label: 'Ширина', value: `${metadata.width}px` },
      { label: 'Высота', value: `${metadata.height}px` },
      { label: 'Ориентация', value: metadata.orientation },
    ],
    preview: 'Изображение готово для дальнейшей проверки или OCR-анализа.',
  };
}

async function analyzeFile(file) {
  const extension = getExtension(file.name);
  const normalizedType = file.type || 'Не определён';
  const base = {
    extension: extension ? extension.toUpperCase() : 'Файл',
    size: formatFileSize(file.size),
    type: normalizedType,
  };

  if (['txt', 'csv', 'json'].includes(extension)) {
    return { ...base, ...(await analyzeTextFile(file)) };
  }

  if (extension === 'pdf') {
    return { ...base, ...(await analyzePdfFile(file)) };
  }

  if (extension === 'docx') {
    return { ...base, ...(await analyzeOfficeFile(file, 'DOCX')) };
  }

  if (extension === 'xlsx') {
    return { ...base, ...(await analyzeOfficeFile(file, 'XLSX')) };
  }

  if (['jpg', 'jpeg', 'png'].includes(extension)) {
    return { ...base, ...(await analyzeImageFile(file)) };
  }

  return {
    ...base,
    summary: 'Файл загружен и готов к дальнейшему анализу.',
    details: [{ label: 'Статус', value: 'Только базовая проверка' }],
    preview: 'Для этого типа файла пока доступна только базовая диагностика.',
  };
}

export function FileUploadPage() {
  const inputRef = useRef(null);
  const pushToast = useAppStore((state) => state.pushToast);
  const [isDragging, setIsDragging] = useState(false);
  const [files, setFiles] = useState([]);
  const [activeFileId, setActiveFileId] = useState(null);

  async function appendFiles(fileList) {
    const incoming = Array.from(fileList ?? []);
    if (!incoming.length) return;

    const acceptedFiles = incoming.filter((file) => SUPPORTED_EXTENSIONS.includes(getExtension(file.name)));
    const rejected = incoming.length - acceptedFiles.length;

    if (rejected > 0) {
      pushToast({
        tone: 'warning',
        title: 'Не все файлы поддерживаются',
        description: `Пропущено файлов: ${rejected}`,
      });
    }

    if (!acceptedFiles.length) return;

    const placeholders = acceptedFiles.map((file) => ({
      id: `${file.name}-${file.size}-${file.lastModified}`,
      name: file.name,
      uploadedAt: new Date().toISOString(),
      analysis: null,
      isAnalyzing: true,
      error: '',
    }));

    setFiles((current) => {
      const next = [...placeholders, ...current.filter((item) => !placeholders.some((added) => added.id === item.id))];
      if (!activeFileId) {
        setActiveFileId(next[0]?.id ?? null);
      }
      return next;
    });

    setActiveFileId((current) => current ?? placeholders[0].id);

    const analyzedItems = await Promise.all(
      acceptedFiles.map(async (file) => {
        const id = `${file.name}-${file.size}-${file.lastModified}`;

        try {
          const analysis = await analyzeFile(file);
          return {
            id,
            name: file.name,
            uploadedAt: new Date().toISOString(),
            analysis,
            isAnalyzing: false,
            error: '',
          };
        } catch (error) {
          return {
            id,
            name: file.name,
            uploadedAt: new Date().toISOString(),
            analysis: null,
            isAnalyzing: false,
            error: error.message || 'Не удалось проанализировать файл.',
          };
        }
      }),
    );

    setFiles((current) =>
      current.map((item) => analyzedItems.find((analyzed) => analyzed.id === item.id) ?? item),
    );

    pushToast({
      tone: 'success',
      title: 'Анализ завершён',
      description: acceptedFiles.length > 1 ? `Обработано файлов: ${acceptedFiles.length}` : acceptedFiles[0].name,
    });
  }

  function openFileDialog() {
    inputRef.current?.click();
  }

  function removeFile(fileId) {
    setFiles((current) => {
      const next = current.filter((item) => item.id !== fileId);
      if (fileId === activeFileId) {
        setActiveFileId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    appendFiles(event.dataTransfer.files);
  }

  const activeFile = files.find((item) => item.id === activeFileId) ?? null;

  function renderEmptyState(title, description) {
    return (
      <div className="upload-empty-state">
        <div className="upload-empty-state-mark">◎</div>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <section className="premium-card">
        <div className="section-head spacious-head">
          <div>
            <p className="section-kicker">Загрузка файла</p>
            <h3>Документы для проверки и анализа</h3>
          </div>
        </div>
        <p className="page-subtitle docs-subtitle">
          Здесь можно загрузить файл, сразу увидеть его в системе и получить локальный анализ по структуре, типу,
          размеру и, где это возможно, по содержимому.
        </p>
      </section>

      <section className="content-grid-v2 upload-main-grid">
        <article className="premium-card upload-dropzone-card">
          <div
            className={`upload-dropzone ${isDragging ? 'dragging' : ''}`}
            onDragEnter={() => setIsDragging(true)}
            onDragLeave={() => setIsDragging(false)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
            role="presentation"
          >
            <input
              ref={inputRef}
              accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.txt,.csv,.json"
              className="upload-input"
              onChange={(event) => appendFiles(event.target.files)}
              type="file"
            />
            <div className="upload-dropzone-mark">+</div>
            <strong>Перетащите файл сюда</strong>
            <p>После загрузки система автоматически проведёт базовый анализ и покажет результат справа.</p>
            <div className="upload-dropzone-actions">
              <button className="primary-button" onClick={openFileDialog} type="button">
                Выбрать файл
              </button>
              <span className="upload-dropzone-note">Поддерживаются: PDF, DOCX, XLSX, PNG, JPG, TXT, CSV, JSON</span>
            </div>
          </div>
        </article>

        <article className="premium-card list-card upload-list-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Загруженные файлы</p>
              <h3>Текущий список</h3>
            </div>
          </div>

          {files.length ? (
            <div className="upload-file-list">
              {files.map((file) => (
                <div
                  key={file.id}
                  className={`upload-file-item ${activeFileId === file.id ? 'active' : ''}`}
                  onClick={() => setActiveFileId(file.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setActiveFileId(file.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <div className="upload-file-copy">
                    <strong>{file.name}</strong>
                    <span>
                      {file.isAnalyzing ? 'Идёт анализ...' : file.error ? 'Ошибка анализа' : file.analysis?.size}
                    </span>
                  </div>
                  <button
                    className="ghost-button upload-remove-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      removeFile(file.id);
                    }}
                    type="button"
                  >
                    Удалить
                  </button>
                </div>
              ))}
            </div>
          ) : (
            renderEmptyState('Файлы пока не загружены', 'Добавь первый документ, и он сразу появится в этом списке.')
          )}
        </article>
      </section>

      <section className="content-grid-v2 upload-secondary-grid">
        <article className="premium-card list-card upload-analysis-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Анализ</p>
              <h3>Результат по файлу</h3>
            </div>
          </div>

          {activeFile ? (
            activeFile.isAnalyzing ? (
              renderEmptyState('Файл анализируется', 'Результат появится автоматически сразу после завершения обработки.')
            ) : activeFile.error ? (
              renderEmptyState('Не удалось завершить анализ', activeFile.error)
            ) : (
              <div className="upload-analysis-grid">
                <div className="insight-item">
                  <span>Имя файла</span>
                  <strong>{activeFile.name}</strong>
                </div>
                <div className="insight-item">
                  <span>Формат</span>
                  <strong>{activeFile.analysis.extension}</strong>
                </div>
                <div className="insight-item">
                  <span>Размер</span>
                  <strong>{activeFile.analysis.size}</strong>
                </div>
                <div className="insight-item">
                  <span>MIME-тип</span>
                  <strong>{activeFile.analysis.type}</strong>
                </div>

                {activeFile.analysis.details.map((detail) => (
                  <div key={detail.label} className="insight-item">
                    <span>{detail.label}</span>
                    <strong>{detail.value}</strong>
                  </div>
                ))}

                <div className="upload-analysis-summary">
                  <span>Краткий вывод</span>
                  <strong>{activeFile.analysis.summary}</strong>
                </div>

                <div className="upload-analysis-summary">
                  <span>Превью анализа</span>
                  <strong>{activeFile.analysis.preview}</strong>
                </div>
              </div>
            )
          ) : (
            renderEmptyState('Выбери файл для анализа', 'После выбора документа здесь появятся его структура, детали и краткий вывод.')
          )}
        </article>

        <article className="premium-card list-card upload-formats-card">
          <div className="section-head spacious-head">
            <div>
              <p className="section-kicker">Форматы</p>
              <h3>Поддерживаемые типы файлов</h3>
            </div>
          </div>
          <div className="docs-tags upload-format-tags">
            {SUPPORTED_FORMATS.map((format) => (
              <span key={format} className="docs-tag">
                {format}
              </span>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
