-- Демонстрация отката второй операции в pgAdmin.
CREATE TEMP TABLE IF NOT EXISTS rollback_result (
  before_status boolean, during_status boolean, error_code text, after_status boolean
);
TRUNCATE rollback_result;

DO $$
DECLARE
  before_value boolean;
  during_value boolean;
  state_code text;
BEGIN
  SELECT completed INTO STRICT before_value FROM public.tasks WHERE id = 4;
  BEGIN
    UPDATE public.tasks SET completed = NOT completed WHERE id = 4
    RETURNING completed INTO during_value;
    UPDATE public.tasks SET priority = 'invalid' WHERE id = 4;
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS state_code = RETURNED_SQLSTATE;
  END;
  INSERT INTO rollback_result
  SELECT before_value, during_value, state_code, completed FROM public.tasks WHERE id = 4;
END $$;

SELECT before_status, during_status, error_code, after_status FROM rollback_result;
