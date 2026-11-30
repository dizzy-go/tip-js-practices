const priorities = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };

export default function TaskItem({ task, categoryName, onToggle, onEdit, onDelete }) {
  return <li data-task-id={task.id}>
    <strong>{task.title}</strong>
    <p>{task.completed ? 'Выполнена' : 'В работе'} · {priorities[task.priority]} · {categoryName}</p>
    <div className="actions">
      <button type="button" onClick={() => onToggle(task.id)}>{task.completed ? 'Вернуть в работу' : 'Выполнить'}</button>
      <button type="button" onClick={() => onEdit(task.id)}>Изменить</button>
      <button type="button" onClick={() => onDelete(task.id)}>Удалить</button>
    </div>
  </li>;
}
