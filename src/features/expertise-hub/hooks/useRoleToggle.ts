import { useMutation, useQueryClient } from '@tanstack/react-query';
import { hubRoleService } from '../services/hubRoleService';
import { RoleStatus } from '../types';

export const useRoleToggle = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ roleId, status }: { roleId: string, status: RoleStatus }) =>
      hubRoleService.toggleRoleStatus(roleId, status),
    onMutate: async ({ roleId, status }) => {
      await queryClient.cancelQueries({ queryKey: ['hub-posts'] });
      
      const previousPosts = queryClient.getQueryData(['hub-posts']);
      
      queryClient.setQueryData(['hub-posts'], (old: any) => {
        if (!old || !old.pages) return old;
        
        return {
          ...old,
          pages: old.pages.map((page: any) => 
            page.map((post: any) => {
              if (!post.roles) return post;
              return {
                ...post,
                roles: post.roles.map((role: any) => 
                  role.id === roleId ? { ...role, status } : role
                )
              };
            })
          )
        };
      });

      return { previousPosts };
    },
    onError: (err, newTodo, context) => {
      if (context?.previousPosts) {
        queryClient.setQueryData(['hub-posts'], context.previousPosts);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['hub-posts'] });
    },
  });
};
