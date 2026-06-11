import { useState, useCallback, useEffect } from 'react';
import { HubFilters, PostStatus } from '../types';

export const useHubFilters = () => {
  const [filters, setFilters] = useState<HubFilters>({
    searchTerm: '',
    techDomain: null,
    status: PostStatus.ACTIVE,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const domain = params.get('domain');
    const status = params.get('status') as PostStatus;
    const search = params.get('search');

    if (domain || status || search) {
      setFilters(prev => ({
        ...prev,
        techDomain: domain || prev.techDomain,
        status: Object.values(PostStatus).includes(status) ? status : prev.status,
        searchTerm: search || prev.searchTerm,
      }));
    }
  }, []);

  const updateFilters = useCallback((newFilters: Partial<HubFilters>) => {
    setFilters(prev => {
      const updated = { ...prev, ...newFilters };
      return updated;
    });
  }, []);

  // Sync URL when filters change
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    
    if (filters.techDomain) params.set('domain', filters.techDomain);
    else params.delete('domain');
    
    if (filters.status && filters.status !== PostStatus.ACTIVE) params.set('status', filters.status);
    else params.delete('status');
    
    if (filters.searchTerm) params.set('search', filters.searchTerm);
    else params.delete('search');

    const newUrl = `${window.location.pathname}?${params.toString()}`;
    // Only replace state if the URL actually changed to prevent infinite loops
    if (window.location.search !== `?${params.toString()}` && params.toString() !== '') {
       window.history.replaceState({}, '', newUrl);
    } else if (params.toString() === '' && window.location.search !== '') {
       window.history.replaceState({}, '', window.location.pathname);
    }
  }, [filters]);

  return { filters, updateFilters };
};
