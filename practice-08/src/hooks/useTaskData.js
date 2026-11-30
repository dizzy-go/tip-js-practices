import { useEffect, useRef, useState } from 'react';

export function useTaskData({ api, filters }) {
  const [snapshot, setSnapshot] = useState({ tasks: [], categories: [], meta: { total: 0 } });
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  const read = useRef(null);
  const write = useRef(null);
  const { q, completed, priority, categoryId } = filters;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    read.current = controller;
    setStatus('loading');
    setError(null);

    async function load() {
      try {
        const data = await api.loadInitialData({ q, completed, priority, categoryId }, { signal });
        if (signal.aborted) return;
        setSnapshot(data);
        setStatus('ready');
      } catch (reason) {
        if (signal.aborted || reason?.kind === 'aborted') return;
        setError(reason);
        setStatus('error');
      }
    }

    void load();
    return () => controller.abort();
  }, [api, q, completed, priority, categoryId, revision]);

  useEffect(() => () => {
    write.current?.abort();
    write.current = null;
  }, []);

  function refresh() {
    read.current?.abort();
    setStatus('loading');
    setRevision(previous => previous + 1);
  }

  async function mutate(action) {
    if (write.current) return false;
    const controller = new AbortController();
    const { signal } = controller;
    write.current = controller;
    setPending(true);
    setMutationError(null);
    try {
      await action({ signal });
      if (signal.aborted) return false;
      refresh();
      return true;
    } catch (reason) {
      if (!signal.aborted && reason?.kind !== 'aborted') setMutationError(reason);
      return false;
    } finally {
      if (write.current === controller) {
        write.current = null;
        setPending(false);
      }
    }
  }

  return {
    snapshot, status, error, mutationError, pending, refresh,
    saveTask: (id, value) => mutate(options => id === null
      ? api.createTask(value, options)
      : api.updateTask(id, value, options)),
    toggleTask: task => mutate(options => api.setTaskCompleted(task.id, !task.completed, options)),
    deleteTask: id => mutate(options => api.deleteTask(id, options)),
    resetData: () => mutate(options => api.resetDemoData(options)),
  };
}
