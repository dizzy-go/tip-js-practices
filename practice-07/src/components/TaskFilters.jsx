export default function TaskFilters({ filters, categories, onChange }) {
  const field = name => ({
    id: 'filter-' + name,
    value: filters[name],
    onChange: event => onChange({ ...filters, [name]: event.target.value }),
  });
  return <section aria-label="Фильтры">
    <h2>Фильтры</h2>
    <label htmlFor="filter-q">Поиск по названию</label>
    <input type="search" {...field('q')} />
    <label htmlFor="filter-completed">Статус</label>
    <select {...field('completed')}>
      <option value="">Все</option><option value="false">В работе</option>
      <option value="true">Выполнена</option>
    </select>
    <label htmlFor="filter-priority">Приоритет</label>
    <select {...field('priority')}>
      <option value="">Все</option><option value="low">Низкий</option>
      <option value="medium">Средний</option><option value="high">Высокий</option>
    </select>
    <label htmlFor="filter-categoryId">Категория</label>
    <select {...field('categoryId')}>
      <option value="">Все</option>
      {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
    </select>
    <div><button type="button" onClick={() => onChange({ q: '', completed: '', priority: '', categoryId: '' })}>Сбросить фильтры</button></div>
  </section>;
}
