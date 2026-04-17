import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Modal } from '../ui/Modal';
import { priorityLabels, statusLabels, translateLabel } from '../../utils/format';

const schema = z.object({
  status: z.string().min(2),
  priority: z.string().min(2),
  assignedAdminId: z.string().optional(),
  comment: z.string().optional(),
});

export function RequestUpdateModal({ open, requestItem, statuses, priorities, assignees, onClose, onSubmit, loading }) {
  const { register, handleSubmit } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      status: requestItem?.status ?? 'new',
      priority: requestItem?.priority ?? 'medium',
      assignedAdminId: requestItem?.assignedAdminId ?? '',
      comment: '',
    },
  });

  return (
    <Modal
      footer={
        <>
          <button className="ghost-button" onClick={onClose} type="button">
            Отмена
          </button>
          <button className="primary-button" disabled={loading} form="request-update-form" type="submit">
            {loading ? 'Сохранение...' : 'Обновить'}
          </button>
        </>
      }
      onClose={onClose}
      open={open}
      title="Редактирование заявки"
    >
      <form className="stack-form" id="request-update-form" onSubmit={handleSubmit(onSubmit)}>
        <div className="field-grid two-cols">
          <label>
            <span>Статус</span>
            <select {...register('status')}>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {translateLabel(statusLabels, status)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Приоритет</span>
            <select {...register('priority')}>
              {priorities.map((priority) => (
                <option key={priority} value={priority}>
                  {translateLabel(priorityLabels, priority)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          <span>Ответственный</span>
          <select {...register('assignedAdminId')}>
            <option value="">Не назначен</option>
            {assignees.map((item) => (
              <option key={item.id} value={item.id}>
                {item.fullName}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Комментарий администратора</span>
          <textarea {...register('comment')} rows="4" />
        </label>
      </form>
    </Modal>
  );
}
