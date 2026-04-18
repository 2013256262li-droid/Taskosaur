import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/router";

export type SortOrder = "asc" | "desc";

export interface TaskFilterState {
  search: string;
  sortField: string;
  sortOrder: SortOrder;
  page: number;
  pageSize: number;
  projects: string[];
  statuses: string[];
  priorities: string[];
  types: string[];
  assignees: string[];
  reporters: string[];
}

export interface FilterConfig {
  id: string;
  label: string;
  value: string;
  color?: string;
}

export interface ActiveFilter extends FilterConfig {
  category: string;
  categoryLabel: string;
}

const DEFAULT_STATE: TaskFilterState = {
  search: "",
  sortField: "createdAt",
  sortOrder: "desc",
  page: 1,
  pageSize: 10,
  projects: [],
  statuses: [],
  priorities: [],
  types: [],
  assignees: [],
  reporters: [],
};

const SORT_FIELD_KEY = "tasks_sort_field";
const SORT_ORDER_KEY = "tasks_sort_order";

function parseArrayParam(value: string | string[] | undefined): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  return value.split(",").filter(Boolean);
}

export function useTaskFilters(options?: {
  defaultSortField?: string;
  defaultSortOrder?: SortOrder;
  defaultPageSize?: number;
}) {
  const router = useRouter();

  const getInitialState = useCallback((): TaskFilterState => {
    const { query } = router;

    const state: TaskFilterState = {
      ...DEFAULT_STATE,
      sortField: options?.defaultSortField || DEFAULT_STATE.sortField,
      sortOrder: options?.defaultSortOrder || DEFAULT_STATE.sortOrder,
      pageSize: options?.defaultPageSize || DEFAULT_STATE.pageSize,
    };

    if (query.search && typeof query.search === "string") {
      state.search = query.search;
    }

    if (query.sortBy && typeof query.sortBy === "string") {
      state.sortField = query.sortBy;
    } else if (typeof window !== "undefined") {
      const storedSortField = localStorage.getItem(SORT_FIELD_KEY);
      if (storedSortField) {
        state.sortField = storedSortField;
      }
    }

    if (query.sortOrder && (query.sortOrder === "asc" || query.sortOrder === "desc")) {
      state.sortOrder = query.sortOrder;
    } else if (typeof window !== "undefined") {
      const storedSortOrder = localStorage.getItem(SORT_ORDER_KEY);
      if (storedSortOrder === "asc" || storedSortOrder === "desc") {
        state.sortOrder = storedSortOrder;
      }
    }

    if (query.page && typeof query.page === "string") {
      const page = parseInt(query.page, 10);
      if (!isNaN(page) && page > 0) {
        state.page = page;
      }
    }

    if (query.pageSize && typeof query.pageSize === "string") {
      const pageSize = parseInt(query.pageSize, 10);
      if (!isNaN(pageSize) && pageSize > 0) {
        state.pageSize = pageSize;
      }
    }

    state.projects = parseArrayParam(query.projects);
    state.statuses = parseArrayParam(query.statuses);
    state.priorities = parseArrayParam(query.priorities);
    state.types = parseArrayParam(query.types);
    state.assignees = parseArrayParam(query.assignees);
    state.reporters = parseArrayParam(query.reporters);

    return state;
  }, [router.query, options]);

  const [filters, setFilters] = useState<TaskFilterState>(DEFAULT_STATE);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    if (router.isReady && !isInitialized) {
      setFilters(getInitialState());
      setIsInitialized(true);
    }
  }, [router.isReady, isInitialized, getInitialState]);

  useEffect(() => {
    if (!isInitialized) return;

    if (typeof window !== "undefined") {
      localStorage.setItem(SORT_FIELD_KEY, filters.sortField);
      localStorage.setItem(SORT_ORDER_KEY, filters.sortOrder);
    }
  }, [filters.sortField, filters.sortOrder, isInitialized]);

  const syncToUrl = useCallback(
    (newFilters: TaskFilterState) => {
      if (!router.isReady) return;

      const params = new URLSearchParams(window.location.search);

      const arrayParams: Array<keyof TaskFilterState> = [
        "projects",
        "statuses",
        "priorities",
        "types",
        "assignees",
        "reporters",
      ];

      arrayParams.forEach((key) => {
        const value = newFilters[key] as string[];
        if (value.length > 0) {
          params.set(key, value.join(","));
        } else {
          params.delete(key);
        }
      });

      if (newFilters.search.trim()) {
        params.set("search", newFilters.search.trim());
      } else {
        params.delete("search");
      }

      if (newFilters.sortField !== DEFAULT_STATE.sortField) {
        params.set("sortBy", newFilters.sortField);
      } else {
        params.delete("sortBy");
      }

      if (newFilters.sortOrder !== DEFAULT_STATE.sortOrder) {
        params.set("sortOrder", newFilters.sortOrder);
      } else {
        params.delete("sortOrder");
      }

      if (newFilters.page !== 1) {
        params.set("page", newFilters.page.toString());
      } else {
        params.delete("page");
      }

      if (newFilters.pageSize !== DEFAULT_STATE.pageSize) {
        params.set("pageSize", newFilters.pageSize.toString());
      } else {
        params.delete("pageSize");
      }

      const type = params.get("type");
      params.delete("type");

      let newUrl = window.location.pathname;
      const paramString = params.toString();
      if (type) {
        newUrl += `?type=${type}${paramString ? `&${paramString}` : ""}`;
      } else if (paramString) {
        newUrl += `?${paramString}`;
      }

      window.history.replaceState({}, "", newUrl);
    },
    [router.isReady]
  );

  const updateFilters = useCallback(
    (updates: Partial<TaskFilterState>) => {
      setFilters((prev) => {
        const newFilters = { ...prev, ...updates };
        syncToUrl(newFilters);
        return newFilters;
      });
    },
    [syncToUrl]
  );

  const toggleArrayItem = useCallback(
    (key: "projects" | "statuses" | "priorities" | "types" | "assignees" | "reporters", id: string) => {
      setFilters((prev) => {
        const currentArray = prev[key];
        const newArray = currentArray.includes(id)
          ? currentArray.filter((x) => x !== id)
          : [...currentArray, id];

        const newFilters = { ...prev, [key]: newArray, page: 1 };
        syncToUrl(newFilters);
        return newFilters;
      });
    },
    [syncToUrl]
  );

  const setSearch = useCallback(
    (search: string) => {
      updateFilters({ search, page: 1 });
    },
    [updateFilters]
  );

  const setSortField = useCallback(
    (sortField: string) => {
      updateFilters({ sortField });
    },
    [updateFilters]
  );

  const toggleSortOrder = useCallback(() => {
    setFilters((prev) => {
      const newOrder: SortOrder = prev.sortOrder === "asc" ? "desc" : "asc";
      const newFilters = { ...prev, sortOrder: newOrder };
      syncToUrl(newFilters);
      return newFilters;
    });
  }, [syncToUrl]);

  const setPage = useCallback(
    (page: number) => {
      updateFilters({ page });
    },
    [updateFilters]
  );

  const setPageSize = useCallback(
    (pageSize: number) => {
      updateFilters({ pageSize, page: 1 });
    },
    [updateFilters]
  );

  const toggleStatus = useCallback(
    (id: string) => toggleArrayItem("statuses", id),
    [toggleArrayItem]
  );

  const togglePriority = useCallback(
    (id: string) => toggleArrayItem("priorities", id),
    [toggleArrayItem]
  );

  const toggleType = useCallback(
    (id: string) => toggleArrayItem("types", id),
    [toggleArrayItem]
  );

  const toggleProject = useCallback(
    (id: string) => toggleArrayItem("projects", id),
    [toggleArrayItem]
  );

  const toggleAssignee = useCallback(
    (id: string) => toggleArrayItem("assignees", id),
    [toggleArrayItem]
  );

  const toggleReporter = useCallback(
    (id: string) => toggleArrayItem("reporters", id),
    [toggleArrayItem]
  );

  const clearAll = useCallback(() => {
    const newFilters: TaskFilterState = {
      ...DEFAULT_STATE,
      sortField: filters.sortField,
      sortOrder: filters.sortOrder,
      pageSize: filters.pageSize,
    };
    setFilters(newFilters);
    syncToUrl(newFilters);
  }, [filters.sortField, filters.sortOrder, filters.pageSize, syncToUrl]);

  const clearCategory = useCallback(
    (category: "projects" | "statuses" | "priorities" | "types" | "assignees" | "reporters" | "search") => {
      if (category === "search") {
        updateFilters({ search: "", page: 1 });
      } else {
        setFilters((prev) => {
          const newFilters = { ...prev, [category]: [], page: 1 };
          syncToUrl(newFilters);
          return newFilters;
        });
      }
    },
    [updateFilters, syncToUrl]
  );

  const hasActiveFilters = useMemo(() => {
    return (
      filters.search.trim() !== "" ||
      filters.projects.length > 0 ||
      filters.statuses.length > 0 ||
      filters.priorities.length > 0 ||
      filters.types.length > 0 ||
      filters.assignees.length > 0 ||
      filters.reporters.length > 0
    );
  }, [filters]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.search.trim()) count++;
    count += filters.projects.length;
    count += filters.statuses.length;
    count += filters.priorities.length;
    count += filters.types.length;
    count += filters.assignees.length;
    count += filters.reporters.length;
    return count;
  }, [filters]);

  const apiParams = useMemo(() => {
    return {
      ...(filters.search.trim() && { search: filters.search.trim() }),
      sortBy: filters.sortField,
      sortOrder: filters.sortOrder,
      page: filters.page,
      limit: filters.pageSize,
      ...(filters.projects.length > 0 && { projectId: filters.projects.join(",") }),
      ...(filters.statuses.length > 0 && { statuses: filters.statuses.join(",") }),
      ...(filters.priorities.length > 0 && { priorities: filters.priorities.join(",") }),
      ...(filters.types.length > 0 && { types: filters.types.join(",") }),
      ...(filters.assignees.length > 0 && { assignees: filters.assignees.join(",") }),
      ...(filters.reporters.length > 0 && { reporters: filters.reporters.join(",") }),
    };
  }, [filters]);

  return {
    filters,
    isInitialized,
    updateFilters,
    setSearch,
    setSortField,
    toggleSortOrder,
    setPage,
    setPageSize,
    toggleStatus,
    togglePriority,
    toggleType,
    toggleProject,
    toggleAssignee,
    toggleReporter,
    clearAll,
    clearCategory,
    hasActiveFilters,
    activeFiltersCount,
    apiParams,
  };
}

export function getActiveFiltersList(
  filters: TaskFilterState,
  configs: {
    projects?: FilterConfig[];
    statuses?: FilterConfig[];
    priorities?: FilterConfig[];
    types?: FilterConfig[];
    assignees?: FilterConfig[];
    reporters?: FilterConfig[];
  } = {}
): ActiveFilter[] {
  const activeFilters: ActiveFilter[] = [];

  if (filters.search.trim()) {
    activeFilters.push({
      id: "search",
      label: filters.search,
      value: filters.search,
      category: "search",
      categoryLabel: "Search",
    });
  }

  const categoryMap: Record<string, { items: string[]; configs?: FilterConfig[]; label: string }> = {
    projects: { items: filters.projects, configs: configs.projects, label: "Project" },
    statuses: { items: filters.statuses, configs: configs.statuses, label: "Status" },
    priorities: { items: filters.priorities, configs: configs.priorities, label: "Priority" },
    types: { items: filters.types, configs: configs.types, label: "Type" },
    assignees: { items: filters.assignees, configs: configs.assignees, label: "Assignee" },
    reporters: { items: filters.reporters, configs: configs.reporters, label: "Reporter" },
  };

  Object.entries(categoryMap).forEach(([category, { items, configs: itemConfigs, label }]) => {
    items.forEach((id) => {
      const config = itemConfigs?.find((c) => c.id === id || c.value === id);
      activeFilters.push({
        id: `${category}-${id}`,
        label: config?.label || id,
        value: id,
        color: config?.color,
        category,
        categoryLabel: label,
      });
    });
  });

  return activeFilters;
}
