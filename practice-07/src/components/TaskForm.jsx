import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

export default function TaskForm({ categories, initialTask, onSave, onCancel }) {
  const emptyDraft = { title: '', priority: 'medium', categoryId: String(categories[0]?.id ?? '') };
  const [draft, setDraft] = useState(initialTask ? {
    title: initialTask.title, priority: initialTask.priority, categoryId: String(initialTask.categoryId),
  } : emptyDraft);
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');

  function submit(event) {
    event.preventDefault();
    const result = validateTaskDraft(draft, categories);
    setErrors(result.errors);
    setSaveError('');
    if (!result.valid) return;
    if (onSave(result.value)) setDraft(emptyDraft);
    else setSaveError('Сохранить задачу не удалось.');
  }

  const field = name => ({
    id: 'task-' + name,
    value: draft[name],
    'aria-describedby': 'error-' + name,
    'aria-invalid': Boolean(errors[name]),
    onChange: event => setDraft({ ...draft, [name]: event.target.value }),
  });
  const error = name => <p className="error" id={'error-' + name}>{errors[name]}</p>;

  return <section aria-label="Форма задачи">
    <h2>{initialTask ? 'Редактирование задачи' : 'Добавление задачи'}</h2>
    <form noValidate onSubmit={submit}>
      <label htmlFor="task-title">Название</label>
      <input {...field('title')} />
      {error('title')}
      <label htmlFor="task-priority">Приоритет</label>
      <select {...field('priority')}>
        <option value="low">Низкий</option><option value="medium">Средний</option>
        <option value="high">Высокий</option>
      </select>
      {error('priority')}
      <label htmlFor="task-categoryId">Категория</label>
      <select {...field('categoryId')}>
        {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select>
      {error('categoryId')}
      <button type="submit">{initialTask ? 'Сохранить изменения' : 'Добавить задачу'}</button>
      {initialTask && <button type="button" onClick={onCancel}>Отмена</button>}
      {saveError && <p role="alert">{saveError}</p>}
    </form>
  </section>;
}
