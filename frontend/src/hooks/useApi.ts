import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useState } from 'react';

export function usePaginatedQuery<T>(key: string[], url: string, params?: Record<string, any>) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const queryParams = new URLSearchParams({ page: String(page), page_size: '20', ...(search ? { search } : {}), ...params });

  const query = useQuery<{ items: T[]; total: number; pages: number }>({
    queryKey: [...key, page, search, params],
    queryFn: async () => {
      const res = await api.get(`${url}?${queryParams}`);
      return res.data;
    },
  });

  return { ...query, page, setPage, search, setSearch };
}

export function useDelete(queryKey: string[], url: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`${url}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey }),
  });
}
