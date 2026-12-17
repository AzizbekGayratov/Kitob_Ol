import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  Book,
  BookDetail,
  Category,
  Loan,
  LoanAction,
  LoanDetail,
  Page,
  Place,
  Stats,
  UserProfile,
} from "./types";

const get = <T,>(url: string, params?: object) => api.get<T>(url, { params }).then((r) => r.data);

export const useCategories = () =>
  useQuery({ queryKey: ["categories"], queryFn: () => get<Category[]>("/categories"), staleTime: Infinity });

export const useCities = () =>
  useQuery({ queryKey: ["cities"], queryFn: () => get<Place[]>("/cities"), staleTime: Infinity });

export const useDistricts = (cityId?: number | null) =>
  useQuery({
    queryKey: ["districts", cityId],
    queryFn: () => get<Place[]>(`/cities/${cityId}/districts`),
    enabled: !!cityId,
    staleTime: Infinity,
  });

export const useStats = () => useQuery({ queryKey: ["stats"], queryFn: () => get<Stats>("/stats") });

export type BookFilters = {
  q?: string;
  category?: number;
  language?: string;
  city?: number;
  district?: number;
  mode?: string;
  owner?: string;
  all?: string;
  sort?: string;
  limit?: number;
  offset?: number;
};

export const useBooks = (filters: BookFilters) =>
  useQuery({
    queryKey: ["books", filters],
    queryFn: () => get<Page<Book>>("/books", filters),
    placeholderData: (prev) => prev,
  });

export const useBook = (id?: string) =>
  useQuery({ queryKey: ["book", id], queryFn: () => get<BookDetail>(`/books/${id}`), enabled: !!id });

export const useFavourites = (enabled = true) =>
  useQuery({ queryKey: ["favourites"], queryFn: () => get<Book[]>("/me/favourites"), enabled });

export function useToggleFavourite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) =>
      on ? api.put(`/me/favourites/${id}`) : api.delete(`/me/favourites/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["favourites"] });
      qc.invalidateQueries({ queryKey: ["books"] });
      qc.invalidateQueries({ queryKey: ["book"] });
    },
  });
}

export const useLoans = (role: "owner" | "borrower", enabled = true) =>
  useQuery({ queryKey: ["loans", role], queryFn: () => get<Loan[]>("/loans", { role }), enabled });

export const usePendingCount = (enabled: boolean) =>
  useQuery({
    queryKey: ["loans", "pending"],
    queryFn: () => get<{ count: number }>("/loans/pending-count"),
    enabled,
    refetchInterval: 30_000,
  });

export const useLoan = (id?: string) =>
  useQuery({ queryKey: ["loan", id], queryFn: () => get<LoanDetail>(`/loans/${id}`), enabled: !!id });

export function useLoanAction(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ action, note, claimAmount }: { action: LoanAction; note?: string; claimAmount?: number }) =>
      api.post<Loan>(`/loans/${id}/actions/${action}`, { note, claimAmount }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loan", id] });
      qc.invalidateQueries({ queryKey: ["loans"] });
      qc.invalidateQueries({ queryKey: ["books"] });
      qc.invalidateQueries({ queryKey: ["book"] });
      qc.invalidateQueries({ queryKey: ["stats"] });
    },
  });
}

export const useUser = (id?: string) =>
  useQuery({ queryKey: ["user", id], queryFn: () => get<UserProfile>(`/users/${id}`), enabled: !!id });

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("image", file);
  const r = await api.post<{ url: string }>("/uploads/images", form);
  return r.data.url;
}
