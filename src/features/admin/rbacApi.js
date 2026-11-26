import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/apiClient";

/**
 * Hooks for the RBAC API (backend app/routers/auth_admin.py, auth_roles.py,
 * auth_permissions.py). Every call is authorised server-side; the UI only
 * hides what the user cannot use.
 */
export const USERS_URL = "/auth/admin/users";

const KEYS = {
  usersPaged: ["paged", USERS_URL],          // usePagedInfinite key prefix
  roles: ["rbac", "roles"],
  permissions: ["rbac", "permissions"],
  modules: ["rbac", "modules"],
  legacy: ["admin"],                         // matrix / groups pages
};

export function useRoles(enabled = true) {
  return useQuery({
    queryKey: KEYS.roles,
    queryFn: async ({ signal }) => (await api.get("/auth/role/", { signal })).data.roles,
    enabled,
  });
}

export function useRbacPermissions(enabled = true) {
  return useQuery({
    queryKey: KEYS.permissions,
    queryFn: async ({ signal }) => (await api.get("/auth/permission/", { signal })).data.permissions,
    enabled,
  });
}

export function useModuleCatalogue(enabled = true) {
  return useQuery({
    queryKey: KEYS.modules,
    queryFn: async ({ signal }) => (await api.get("/auth/admin/modules", { signal })).data,
    enabled,
    staleTime: 10 * 60_000,
  });
}

function useInvalidating(mutationFn, keys) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => keys.forEach((k) => qc.invalidateQueries({ queryKey: k })),
  });
}

const USER_KEYS = [KEYS.usersPaged, KEYS.roles, KEYS.legacy];

export const useCreateUser = () =>
  useInvalidating(async (body) => (await api.post("/auth/admin/create-user", body)).data, USER_KEYS);

export const useUpdateUser = () =>
  useInvalidating(async ({ id, ...body }) => (await api.put(`${USERS_URL}/${id}`, body)).data, USER_KEYS);

export const useForceLogout = () =>
  useInvalidating(async (id) => (await api.post(`${USERS_URL}/${id}/force-logout`)).data, USER_KEYS);

export const useSendResetLink = () =>
  useInvalidating(async (id) => (await api.post(`${USERS_URL}/${id}/reset-password`)).data, []);

export const useSetModules = () =>
  useInvalidating(
    async ({ id, modules }) => (await api.put(`${USERS_URL}/${id}/modules`, { modules })).data,
    USER_KEYS,
  );

export const useAssignRoles = () =>
  useInvalidating(
    async ({ userId, roleIds }) => (await api.post("/auth/role/assign", { userId, roleIds })).data,
    USER_KEYS,
  );

const ROLE_KEYS = [KEYS.roles, KEYS.usersPaged, KEYS.legacy];

export const useCreateRole = () =>
  useInvalidating(async (body) => (await api.post("/auth/role/create", body)).data, ROLE_KEYS);

export const useUpdateRole = () =>
  useInvalidating(async ({ id, ...body }) => (await api.put(`/auth/role/update/${id}`, body)).data, ROLE_KEYS);

export const useDeleteRole = () =>
  useInvalidating(async (id) => (await api.delete(`/auth/role/delete/${id}`)).data, ROLE_KEYS);
