-- Q1. Все задачи и их категории.
SELECT t.id, t.title, t.completed, t.priority, c.name AS category_name
FROM public.tasks t JOIN public.categories c ON c.id = t.category_id
ORDER BY t.id;

-- Q2. Невыполненные задачи высокого приоритета в категории 2.
SELECT id, title, priority, category_id FROM public.tasks
WHERE completed = false AND priority = 'high' AND category_id = 2
ORDER BY id;

-- Q3. Регистронезависимый поиск.
SELECT id, title FROM public.tasks WHERE title ILIKE '%ПРОВЕР%' ORDER BY id;

-- Q4. Число задач каждой категории, включая пустые.
SELECT c.id, c.name, count(t.id) AS total
FROM public.categories c LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name ORDER BY c.id;

-- Q5. Разбивка по статусам.
SELECT c.id, c.name, count(t.id) FILTER (WHERE t.completed) AS completed,
       count(t.id) FILTER (WHERE NOT t.completed) AS pending
FROM public.categories c LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name ORDER BY c.id;

-- Q6. Категории с четырьмя и более задачами.
SELECT c.id, c.name, count(t.id) AS total
FROM public.categories c JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name HAVING count(t.id) >= 4 ORDER BY c.id;

-- Q7. Имена полей HTTP API.
SELECT id, title, completed, priority, category_id AS "categoryId"
FROM public.tasks WHERE id = 4;

-- КР4. Все невыполненные задачи высокого приоритета по времени создания.
SELECT id, title, completed, priority, created_at
FROM public.tasks
WHERE completed = false AND priority = 'high'
ORDER BY created_at, id;
