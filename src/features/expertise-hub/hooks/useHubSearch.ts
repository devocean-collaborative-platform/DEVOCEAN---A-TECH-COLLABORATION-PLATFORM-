import { useState, useEffect, useMemo } from 'react';
import { DEBOUNCE_DELAY } from '../constants';

export const useHubSearch = <T>(items: T[], searchKey: keyof T, searchFn?: (term: string) => Promise<T[]>) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [serverResults, setServerResults] = useState<T[] | null>(null);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedTerm(searchTerm);
    }, DEBOUNCE_DELAY);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  useEffect(() => {
    if (debouncedTerm && items.length > 100 && searchFn) {
      searchFn(debouncedTerm).then(setServerResults);
    } else {
      setServerResults(null);
    }
  }, [debouncedTerm, items.length, searchFn]);

  const results = useMemo(() => {
    if (!debouncedTerm) return items;
    if (serverResults) return serverResults;

    return items.filter((item) => {
      const val = item[searchKey];
      return String(val).toLowerCase().includes(debouncedTerm.toLowerCase());
    });
  }, [debouncedTerm, items, searchKey, serverResults]);

  return { searchTerm, setSearchTerm, results };
};
