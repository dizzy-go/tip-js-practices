import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import { selectTasks, getTaskStats, addTask, updateTask, toggleTask, removeTask } from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');
  const editingTask = tasks.find(task => task.id === editingId) ?? null;

  function save(value) {
    if (editingId !== null) {
      if (!editingTask) return false;
      setTasks(previous => updateTask(previous, editingId, value));
      setEditingId(null);
      setNotice('Изменения сохранены.');
    } else {
      setTasks(previous => {
        const id = previous.reduce((highest, task) => Math.max(highest, task.id), 0) + 1;
        return addTask(previous, value, id);
      });
      setNotice('Задача добавлена.');
    }
    return true;
  }

  function toggle(id) {
    setTasks(previous => toggleTask(previous, id));
    setNotice('Статус изменён.');
  }

  function remove(id) {
    if (!window.confirm('Удалить задачу?')) return;
    setTasks(previous => removeTask(previous, id));
    if (editingId === id) setEditingId(null);
    setNotice('Задача удалена.');
  }

  return <main>
    <h1>Задачи на React</h1>
    <p>Обновление страницы восстанавливает исходный набор.</p>
    <TaskStats stats={getTaskStats(tasks)} />
    <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
    <p role="status">{notice}</p>
    <TaskForm key={editingId ?? 'new'} categories={categories} initialTask={editingTask}
      onSave={save} onCancel={() => setEditingId(null)} />
    <TaskList tasks={selectTasks(tasks, filters)} categories={categories}
      onToggle={toggle} onEdit={setEditingId} onDelete={remove} />
  </main>;
}
