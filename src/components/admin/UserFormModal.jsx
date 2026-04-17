import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Modal } from '../ui/Modal';
import { roleLabels } from '../../utils/format';

const schema = z.object({
  login: z.string().min(2),
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(5),
  role: z.string().min(2),
  status: z.string().min(2),
  department: z.string().min(2),
  password: z.string().optional(),
  notes: z.string().optional(),
});

export function UserFormModal({ open, initialValues, roles, onClose, onSubmit, loading }) {
  const isCreate = !initialValues?.id;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(isCreate ? schema.extend({ password: z.string().min(4) }) : schema),
    defaultValues: {
      login: initialValues?.login ?? '',
      firstName: initialValues?.firstName ?? '',
      lastName: initialValues?.lastName ?? '',
      email: initialValues?.email ?? '',
      phone: initialValues?.phone ?? '',
      role: initialValues?.role ?? 'employee',
      status: initialValues?.status ?? 'active',
      department: initialValues?.department ?? '',
      password: '',
      notes: initialValues?.notes ?? '',
    },
  });

  return (
    <Modal
      footer={
        <>
          <button className="ghost-button" onClick={onClose} type="button">
            Отмена
          </button>
          <button className="primary-button" disabled={loading} form="user-form" type="submit">
            {loading ? 'Сохранение...' : 'Сохранить'}
          </button>
        </>
      }
      onClose={onClose}
      open={open}
      title={isCreate ? 'Новый пользователь' : 'Редактирование пользователя'}
    >
      <form className="stack-form" id="user-form" onSubmit={handleSubmit(onSubmit)}>
        <div className="field-grid two-cols">
          <label>
            <span>Логин</span>
            <input {...register('login')} disabled={!isCreate} />
            {errors.login ? <small>{errors.login.message}</small> : null}
          </label>
          <label>
            <span>Email</span>
            <input {...register('email')} />
            {errors.email ? <small>{errors.email.message}</small> : null}
          </label>
        </div>
        <div className="field-grid two-cols">
          <label>
            <span>Имя</span>
            <input {...register('firstName')} />
          </label>
          <label>
            <span>Фамилия</span>
            <input {...register('lastName')} />
          </label>
        </div>
        <div className="field-grid two-cols">
          <label>
            <span>Телефон</span>
            <input {...register('phone')} />
          </label>
          <label>
            <span>Отдел</span>
            <input {...register('department')} />
          </label>
        </div>
        <div className="field-grid two-cols">
          <label>
            <span>Роль</span>
            <select {...register('role')}>
              {roles.map((role) => (
                <option key={role.value} value={role.value}>
                  {roleLabels[role.value] ?? role.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Статус</span>
            <select {...register('status')}>
              <option value="active">активен</option>
              <option value="inactive">неактивен</option>
              <option value="blocked">заблокирован</option>
            </select>
          </label>
        </div>
        {isCreate ? (
          <label>
            <span>Пароль</span>
            <input {...register('password')} type="password" />
          </label>
        ) : null}
        <label>
          <span>Заметки</span>
          <textarea {...register('notes')} rows="4" />
        </label>
      </form>
    </Modal>
  );
}
