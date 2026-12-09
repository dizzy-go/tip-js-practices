-- Намеренная ошибка второй операции на отдельной учебной базе.
BEGIN;
SELECT id, completed FROM public.tasks WHERE id = 4;
UPDATE public.tasks SET completed = NOT completed WHERE id = 4 RETURNING id, completed;
UPDATE public.tasks SET priority = 'invalid' WHERE id = 4;
ROLLBACK;
SELECT id, completed, priority FROM public.tasks WHERE id = 4;
