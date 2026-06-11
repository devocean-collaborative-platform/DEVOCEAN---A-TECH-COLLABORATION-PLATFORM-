import { useInfiniteQuery } from '@tanstack/react-query';
import { hubPostService } from '../services/hubPostService';
import { HubFilters } from '../types';
import { POSTS_PER_PAGE } from '../constants';

export const useHubPosts = (filters: HubFilters) => {
  return useInfiniteQuery({
    queryKey: ['hub-posts', filters],
    queryFn: async ({ pageParam }) => {
      return hubPostService.getHubPosts(filters, pageParam as string | undefined, POSTS_PER_PAGE);
    },
    getNextPageParam: (lastPage, allPages) => {
      // The service returns the raw posts array. If we got a full page, use the
      // last item's created_at as the cursor; otherwise no more pages.
      if (!lastPage || lastPage.length < POSTS_PER_PAGE) return undefined;
      return lastPage[lastPage.length - 1]?.created_at;
    },
    initialPageParam: undefined as string | undefined,
  });
};
