import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/apiClient";

const KEYS = {
  groups: ["admin", "groups"],
  permissions: ["admin", "permissions"],
  matrix: ["admin", "matrix"],
  users: ["admin", "users"],
  // the Users page reads GET /admin/users/page (usePagedInfinite key prefix)
  usersPaged: ["paged", "/admin/users/page"],
};

/** All known groups + user-count per group. */
export function useGroups() {
  return useQuery({
    queryKey: KEYS.groups,
    queryFn: async ({ signal }) => (await api.get("/admin/groups", { signal })).data,
  });
}

/** Full catalog of permission keys, grouped by category. */
export function usePermissions() {
  return useQuery({
    queryKey: KEYS.permissions,
    queryFn: async ({ signal }) => (await api.get("/admin/permissions", { signal })).data,
  });
}

/** Sparse edge list [{group_id, permission_key}, ...]. Frontend reshapes. */
export function useMatrix() {
  return useQuery({
    queryKey: KEYS.matrix,
    queryFn: async ({ signal }) => (await api.get("/admin/matrix", { signal })).data,
  });
}

export function useUsers() {
  return useQuery({
    queryKey: KEYS.users,
    queryFn: async ({ signal }) => (await api.get("/admin/users", { signal })).data,
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ username, password, role, group_id }) =>
      (await api.post("/admin/users", { username, password, role, group_id })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.users });
      qc.invalidateQueries({ queryKey: KEYS.usersPaged });
      qc.invalidateQueries({ queryKey: KEYS.groups }); // user_count per group changes
    },
  });
}

export function useSetUserGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, groupId }) =>
      (await api.patch(`/admin/users/${userId}/group`, { group_id: groupId })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.users });
      qc.invalidateQueries({ queryKey: KEYS.usersPaged });
      qc.invalidateQueries({ queryKey: KEYS.groups });
    },
  });
}

/**
 * Replace a group's full permission set (PUT semantics).
 * Invalidates the matrix so every open admin page reloads.
 */
export function useSetGroupPermissions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ groupId, keys }) =>
      (await api.put(`/admin/groups/${groupId}/permissions`, { keys })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.matrix });
      qc.invalidateQueries({ queryKey: KEYS.groups });
    },
  });
}

export function useSetUserRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }) =>
      (await api.patch(`/admin/users/${userId}/role`, { role })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.users });
      qc.invalidateQueries({ queryKey: KEYS.usersPaged });
    },
  });
}

export function useSetUserPassword() {
  return useMutation({
    mutationFn: async ({ userId, password }) =>
      (await api.patch(`/admin/users/${userId}/password`, { password })).data,
  });
}

export function useSetUserDisabled() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, disabled }) =>
      (await api.patch(`/admin/users/${userId}/disabled`, { disabled })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.users });
      qc.invalidateQueries({ queryKey: KEYS.usersPaged });
    },
  });
}

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ name }) =>
      (await api.post("/admin/groups", { name })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.groups });
      qc.invalidateQueries({ queryKey: KEYS.matrix });
    },
  });
}

export function useUpdateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ groupId, name }) =>
      (await api.patch(`/admin/groups/${groupId}`, { name })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.groups }),
  });
}

export function useDeleteGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ groupId }) =>
      (await api.delete(`/admin/groups/${groupId}`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.groups });
      qc.invalidateQueries({ queryKey: KEYS.matrix });
      qc.invalidateQueries({ queryKey: KEYS.users });
      qc.invalidateQueries({ queryKey: KEYS.usersPaged });
    },
  });
}

export function useForceLogout() {
  return useMutation({
    mutationFn: async ({ userId }) =>
      (await api.post(`/admin/users/${userId}/force-logout`)).data,
  });
}

export function usePasswordPolicy() {
  return useQuery({
    queryKey: ["admin", "password-policy"],
    queryFn: async ({ signal }) => (await api.get("/admin/password-policy", { signal })).data,
    staleTime: 60 * 60 * 1000,
  });
}

export function useAudit(params) {
  return useQuery({
    queryKey: ["admin", "audit", params],
    queryFn: async ({ signal }) =>
      (await api.get("/admin/audit", { params, signal })).data,
    placeholderData: keepPreviousData,   // v5 form (v4 `keepPreviousData: true` is ignored)
  });
}
