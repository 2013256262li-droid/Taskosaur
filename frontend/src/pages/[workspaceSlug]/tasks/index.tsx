import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/router";
import { useTranslation } from "react-i18next";
import { NewTaskModal } from "@/components/tasks/NewTaskModal";
import { CsvImportModal } from "@/components/tasks/CsvImportModal";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import { useTask } from "@/contexts/task-context";
import { useAuth } from "@/contexts/auth-context";
import TaskListView from "@/components/tasks/views/TaskListView";
import TaskGanttView from "@/components/tasks/views/TaskGanttView";
import { HiXMark } from "react-icons/hi2";
import { Input } from "@/components/ui/input";
import { ColumnConfig, Project, ViewMode, Workspace } from "@/types";
import ErrorState from "@/components/common/ErrorState";
import EmptyState from "@/components/common/EmptyState";
import ActiveFilterBadges from "@/components/common/ActiveFilterBadges";
import { PageHeader } from "@/components/common/PageHeader";
import { HiSearch } from "react-icons/hi";
import ActionButton from "@/components/common/ActionButton";
import TabView from "@/components/tasks/TabView";
import Pagination from "@/components/common/Pagination";
import { ColumnManager } from "@/components/tasks/ColumnManager";
import SortingManager, { SortOrder, SortField } from "@/components/tasks/SortIngManager";
import { FilterDropdown, useGenericFilters } from "@/components/common/FilterDropdown";
import { CheckSquare, Flame, Folder, User, Users, Download, Upload, Shapes } from "lucide-react";
import { TaskPriorities, TaskTypeIcon } from "@/utils/data/taskData";
import Tooltip from "@/components/common/ToolTip";
import TaskTableSkeleton from "@/components/skeletons/TaskTableSkeleton";
import { exportTasksToCSV, exportTasksToPDF, exportTasksToXLSX, exportTasksToJSON } from "@/utils/exportUtils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { useSlugRedirect, cacheSlugId } from "@/hooks/useSlugRedirect";
import { useTaskFilters, getActiveFiltersList, ActiveFilter, FilterConfig } from "@/hooks/useTaskFilters";

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debounced;
}

function isValidInternalPath(path: string): boolean {
  if (!path || typeof path !== 'string') return false;
  if (!path.startsWith('/')) return false;
  if (path.includes('://') || path.startsWith('//')) return false;
  return true;
}

function sanitizeSlug(slug: string | string[] | undefined): string {
  if (!slug || typeof slug !== 'string') return '';
  if (!/^[a-zA-Z0-9._-]+$/.test(slug)) return '';
  return slug;
}

const COLUMNS_KEY = "tasks_columns";

function WorkspaceTasksContent() {
  const { t } = useTranslation("tasks");
  const [addTaskStatuses, setAddTaskStatuses] = useState<any[]>([]);
  const router = useRouter();
  const { workspaceSlug } = router.query;
  const { getWorkspaceBySlug, getWorkspaceMembers } = useWorkspace();
  const { getProjectsByWorkspace, getTaskStatusByProject } = useProject();

  const {
    getAllTasks,
    getCalendarTask,
    getAllTaskStatuses,
    tasks,
    isLoading,
    error: contextError,
    taskResponse,
    updateTask,
  } = useTask();

  const { isAuthenticated, getUserAccess } = useAuth();
  const isAuth = !!isAuthenticated();

  const [hasAccess, setHasAccess] = useState(false);
  const [userAccess, setUserAccess] = useState(null);

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<"list" | "kanban" | "gantt">(() => {
    const type =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("type")
        : null;
    return type === "list" || type === "gantt" || type === "kanban" ? type : "list";
  });
  const [ganttViewMode, setGanttViewMode] = useState<ViewMode>("days");
  const [isNewTaskModalOpen, setNewTaskModalOpen] = useState(false);
  const [isCsvImportOpen, setCsvImportOpen] = useState(false);
  const [availableStatuses, setAvailableStatuses] = useState<any[]>([]);
  const [availablePriorities] = useState(TaskPriorities);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [workspaceMembers, setWorkspaceMembers] = useState<any[]>([]);
  const [ganttTasks, setGanttTasks] = useState<any[]>([]);
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  const taskFilters = useTaskFilters();
  const {
    filters,
    isInitialized,
    setSearch,
    setSortField: setSortFieldFromHook,
    toggleSortOrder,
    setPage,
    setPageSize: setPageSizeFromHook,
    toggleStatus,
    togglePriority,
    toggleType,
    toggleProject,
    toggleAssignee,
    toggleReporter,
    clearAll: clearAllFilters,
    hasActiveFilters,
    activeFiltersCount,
    apiParams,
  } = taskFilters;

  const [columns, setColumns] = useState<ColumnConfig[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const stored = localStorage.getItem(COLUMNS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const handleTaskSelect = (taskId: string) => {
    setSelectedTasks((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const error = contextError || localError;

  useEffect(() => {
    localStorage.setItem(COLUMNS_KEY, JSON.stringify(columns));
  }, [columns]);

  const pagination = useMemo(() => {
    if (!taskResponse) {
      return {
        currentPage: 1,
        totalPages: 0,
        totalCount: 0,
        hasNextPage: false,
        hasPrevPage: false,
      };
    }

    return {
      currentPage: taskResponse.page,
      totalPages: taskResponse.totalPages,
      totalCount: taskResponse.total,
      hasNextPage: taskResponse.page < taskResponse.totalPages,
      hasPrevPage: taskResponse.page > 1,
    };
  }, [taskResponse]);

  const routeRef = useRef<string>("");
  const firstRenderRef = useRef(true);
  const debouncedSearchQuery = useDebounce(filters.search, 500);
  const hasValidAuth = !!isAuth && !!workspaceSlug;
  const { createSection } = useGenericFilters();

  const validateRequiredData = useCallback(() => {
    const issues = [];
    if (!workspace?.id) issues.push("Missing workspace ID");
    if (!workspace?.organizationId) issues.push("Missing organization ID");
    if (issues.length > 0) {
      console.error("Validation failed:", issues);
      setLocalError(`Missing required data: ${issues.join(", ")}`);
      return false;
    }
    return true;
  }, [workspace?.id, workspace?.organizationId]);

  useEffect(() => {
    if (workspace) {
      getUserAccess({ name: "workspace", id: workspace.id })
        .then((data) => {
          setHasAccess(data?.canChange);
          setUserAccess(data);
        })
        .catch((error) => {
          console.error("Error fetching user access:", error);
        });
    }
  }, [workspace]);

  const loadWorkspaceMembers = useCallback(async () => {
    if (!workspace?.id) return;
    try {
      const members = await getWorkspaceMembers(workspace.id);
      setWorkspaceMembers(members.data || []);
    } catch (error) {
      console.error("Failed to fetch workspace members:", error);
      setWorkspaceMembers([]);
    }
  }, [workspace?.id]);

  useEffect(() => {
    if (workspace?.id) {
      loadWorkspaceMembers();
    }
  }, [workspace?.id]);

  const { handleSlugNotFound } = useSlugRedirect();

  const loadInitialData = useCallback(async () => {
    if (!hasValidAuth) return;
    try {
      setLocalError(null);

      if (!isAuthenticated()) {
        router.push("/auth/login");
        return;
      }

      const ws = await getWorkspaceBySlug(workspaceSlug as string);
      if (!ws) {
        throw new Error(`Workspace "${workspaceSlug}" not found`);
      }
      cacheSlugId("workspace", workspaceSlug as string, ws.id);
      setWorkspace(ws);
      return { ws };
    } catch (error) {
      console.error("LoadInitialData error:", error);
      const redirected = await handleSlugNotFound(
        error,
        workspaceSlug as string,
        undefined,
        workspace?.id
      );
      if (!redirected) {
        setLocalError(error instanceof Error ? error.message : "Failed to load initial data");
      }
    }
  }, [isAuthenticated, workspaceSlug, router, handleSlugNotFound, workspace?.id]);

  const loadFilterData = useCallback(async () => {
    if (!workspace?.id) return;
    if (projectsLoaded) return;
    try {
      if (!projectsLoaded) {
        const projects = await getProjectsByWorkspace(workspace.id);
        setProjects(projects || []);
        setProjectsLoaded(true);
      }
    } catch (error) {
      console.error("Failed to load filter data:", error);
    }
  }, [workspace?.id, projectsLoaded, getProjectsByWorkspace]);

  const loadTasks = useCallback(async () => {
    if (!workspace?.organizationId) {
      return;
    }

    if (!validateRequiredData()) {
      return;
    }

    try {
      setLocalError(null);

      let statusFilter: { statuses?: string } = {};
      if (filters.statuses.length > 0) {
        statusFilter = { statuses: filters.statuses.join(",") };
      } else if (currentView === "list" && availableStatuses.length > 0) {
        const maxPosition = Math.max(...availableStatuses.map((s) => s.position ?? 0));
        const activeStatusIds = availableStatuses
          .filter((s) => s.position !== maxPosition)
          .flatMap((s) => s.allIds || [s.id]);
        if (activeStatusIds.length > 0) {
          statusFilter = { statuses: activeStatusIds.join(",") };
        }
      }

      const params = {
        workspaceId: workspace.id,
        ...statusFilter,
        ...apiParams,
      };

      await getAllTasks(workspace.organizationId, params);
    } catch (error) {
      console.error("Failed to load tasks:", error);
      setLocalError(error instanceof Error ? error.message : "Failed to load tasks");
    } finally {
      setIsInitialLoad(false);
    }
  }, [
    workspace?.organizationId,
    workspace?.id,
    filters.statuses,
    availableStatuses,
    currentView,
    validateRequiredData,
    getAllTasks,
    apiParams,
  ]);

  const loadGanttData = useCallback(async () => {
    if (!workspace?.id) return;
    try {
      const data = await getCalendarTask(workspace.organizationId, {
        workspaceId: workspace.id,
        includeSubtasks: true,
      });
      setGanttTasks(data || []);
      setIsInitialLoad(false);
    } catch (error) {
      console.error("Failed to load Gantt data:", error);
      setGanttTasks([]);
      setIsInitialLoad(false);
    }
  }, [workspace?.id, workspace?.organizationId, getCalendarTask]);

  const handleTaskUpdate = useCallback(
    async (taskId: string, updates: any) => {
      try {
        await updateTask(taskId, updates);
        loadGanttData();
      } catch (error) {
        console.error("Failed to update task:", error);
      }
    },
    [updateTask, loadGanttData]
  );

  useEffect(() => {
    if (currentView === "gantt" && workspace?.id) {
      loadGanttData();
    }
  }, [currentView, workspace?.id]);

  useEffect(() => {
    if (!router.isReady) return;
    const currentRoute = `${workspaceSlug}`;
    if (routeRef.current !== currentRoute) {
      routeRef.current = currentRoute;
      loadInitialData();
    }
  }, [router.isReady, workspaceSlug]);

  useEffect(() => {
    if (workspace?.organizationId && workspace?.id && (currentView !== "list" || availableStatuses.length > 0)) {
      loadTasks();
    }
  }, [workspace?.organizationId, workspace?.id, filters.assignees, filters.reporters, availableStatuses, currentView]);

  const previousFiltersRef = useRef({
    page: filters.page,
    pageSize: filters.pageSize,
    search: debouncedSearchQuery,
    projects: filters.projects.join(","),
    statuses: filters.statuses.join(","),
    priorities: filters.priorities.join(","),
    types: filters.types.join(","),
    assignees: filters.assignees.join(","),
    reporters: filters.reporters.join(","),
    sortField: filters.sortField,
    sortOrder: filters.sortOrder,
  });

  useEffect(() => {
    if (!workspace?.organizationId || !workspace?.id) return;
    const currentFilters = {
      page: filters.page,
      pageSize: filters.pageSize,
      search: debouncedSearchQuery,
      projects: filters.projects.join(","),
      statuses: filters.statuses.join(","),
      priorities: filters.priorities.join(","),
      types: filters.types.join(","),
      assignees: filters.assignees.join(","),
      reporters: filters.reporters.join(","),
      sortField: filters.sortField,
      sortOrder: filters.sortOrder,
    };
    const filtersChanged =
      JSON.stringify(currentFilters) !== JSON.stringify(previousFiltersRef.current);
    previousFiltersRef.current = currentFilters;
    if (!firstRenderRef.current && filtersChanged && validateRequiredData()) {
      loadTasks();
    }
    firstRenderRef.current = false;
  }, [
    workspace?.organizationId,
    workspace?.id,
    filters.page,
    filters.pageSize,
    debouncedSearchQuery,
    filters.projects,
    filters.statuses,
    filters.priorities,
    filters.types,
    filters.assignees,
    filters.reporters,
    filters.sortField,
    filters.sortOrder,
    validateRequiredData,
    loadTasks,
  ]);

  const projectFilters = useMemo(
    () =>
      projects.map((project) => ({
        id: project.id,
        name: project.name,
        value: project.id,
        selected: filters.projects.includes(project.id),
        count: tasks.filter((task) => task.projectId === project.id).length,
      })),
    [projects, filters.projects, tasks]
  );

  const statusFilters = useMemo(
    () =>
      availableStatuses.map((status) => {
        const allIds = status.allIds || [status.id];
        return {
          id: status.id,
          name: status.name,
          value: status.id,
          selected: allIds.some((id: string) => filters.statuses.includes(id)),
          count: tasks.filter((task) => {
            const taskStatusId =
              task.statusId || (typeof task.status === "object" ? task.status?.id : task.status);
            return allIds.includes(taskStatusId);
          }).length,
          color: status.color || "#6b7280",
        };
      }),
    [availableStatuses, filters.statuses, tasks]
  );

  const priorityFilters = useMemo(
    () =>
      availablePriorities.map((priority) => ({
        id: priority.id,
        name: priority.name,
        value: priority.value,
        selected: filters.priorities.includes(priority.value),
        count: tasks.filter((task) => task.priority === priority.value).length,
        color: priority.color,
      })),
    [availablePriorities, filters.priorities, tasks]
  );

  const taskTypeFilters = useMemo(
    () =>
      Object.keys(TaskTypeIcon).map((type) => {
        const typeKey = type as keyof typeof TaskTypeIcon;
        const iconData = TaskTypeIcon[typeKey];
        return {
          id: type,
          name: type.charAt(0) + type.slice(1).toLowerCase(),
          value: type,
          selected: filters.types.includes(type),
          count: tasks.filter((task) => task.type === type).length,
          color: iconData?.color || "text-gray-500",
        };
      }),
    [filters.types, tasks]
  );

  const assigneeFilters = useMemo(() => {
    return workspaceMembers.map((member) => ({
      id: member.user.id,
      name: member?.user?.firstName + " " + member.user.lastName,
      value: member?.user.id,
      selected: filters.assignees.includes(member.user.id),
      count: Array.isArray(tasks)
        ? tasks.filter((task) =>
          Array.isArray(task.assignees)
            ? task.assignees.some((assignee) => assignee.id === member.user.id)
            : false
        ).length
        : 0,
      email: member?.user?.email,
    }));
  }, [workspaceMembers, filters.assignees, tasks]);

  const reporterFilters = useMemo(() => {
    return workspaceMembers.map((member) => ({
      id: member.user.id,
      name: member?.user?.firstName + " " + member.user.lastName,
      value: member?.user.id,
      selected: filters.reporters.includes(member.user.id),
      count: Array.isArray(tasks)
        ? tasks.filter((task) =>
          Array.isArray(task.reporters)
            ? task.reporters.some((reporter) => reporter.id === member.user.id)
            : false
        ).length
        : 0,
      email: member?.user?.email,
    }));
  }, [workspaceMembers, filters.reporters, tasks]);

  const filterConfigs: {
    projects?: FilterConfig[];
    statuses?: FilterConfig[];
    priorities?: FilterConfig[];
    types?: FilterConfig[];
    assignees?: FilterConfig[];
    reporters?: FilterConfig[];
  } = useMemo(() => {
    return {
      projects: projectFilters.map(p => ({ id: p.id, label: p.name, value: p.value })),
      statuses: statusFilters.map(s => ({ id: s.id, label: s.name, value: s.value, color: s.color })),
      priorities: priorityFilters.map(p => ({ id: p.id, label: p.name, value: p.value, color: p.color })),
      types: taskTypeFilters.map(t => ({ id: t.id, label: t.name, value: t.value, color: t.color })),
      assignees: assigneeFilters.map(a => ({ id: a.id, label: a.name, value: a.value })),
      reporters: reporterFilters.map(r => ({ id: r.id, label: r.name, value: r.value })),
    };
  }, [projectFilters, statusFilters, priorityFilters, taskTypeFilters, assigneeFilters, reporterFilters]);

  const activeFiltersList = useMemo(() => {
    return getActiveFiltersList(filters, filterConfigs);
  }, [filters, filterConfigs]);

  const handleRemoveFilter = useCallback((filter: ActiveFilter) => {
    if (filter.category === "search") {
      setSearch("");
    } else if (filter.category === "projects") {
      toggleProject(filter.value);
    } else if (filter.category === "statuses") {
      toggleStatus(filter.value);
    } else if (filter.category === "priorities") {
      togglePriority(filter.value);
    } else if (filter.category === "types") {
      toggleType(filter.value);
    } else if (filter.category === "assignees") {
      toggleAssignee(filter.value);
    } else if (filter.category === "reporters") {
      toggleReporter(filter.value);
    }
  }, [setSearch, toggleProject, toggleStatus, togglePriority, toggleType, toggleAssignee, toggleReporter]);

  const handleSortFieldChange = useCallback((field: string) => {
    setSortFieldFromHook(field);
  }, [setSortFieldFromHook]);

  const handleSortOrderChange = useCallback((order: SortOrder) => {
    if (order !== filters.sortOrder) {
      toggleSortOrder();
    }
  }, [filters.sortOrder, toggleSortOrder]);

  const filterSections = useMemo(
    () => [
      createSection({
        id: "project",
        title: t("filters.project"),
        icon: Folder,
        data: projectFilters,
        selectedIds: filters.projects,
        searchable: true,
        multiSelect: false,
        onToggle: toggleProject,
        onSelectAll: undefined,
        onClearAll: () => {
          filters.projects.forEach((id) => toggleProject(id));
        },
      }),
      createSection({
        id: "status",
        title: t("filters.status"),
        icon: CheckSquare,
        data: statusFilters,
        selectedIds: filters.statuses,
        searchable: false,
        onToggle: toggleStatus,
        onSelectAll: () => {
          availableStatuses.forEach((s) => {
            if (!filters.statuses.includes(s.id)) {
              toggleStatus(s.id);
            }
          });
        },
        onClearAll: () => {
          filters.statuses.forEach((id) => toggleStatus(id));
        },
      }),
      createSection({
        id: "priority",
        title: t("filters.priority"),
        icon: Flame,
        data: priorityFilters,
        selectedIds: filters.priorities,
        searchable: false,
        onToggle: togglePriority,
        onSelectAll: () => {
          availablePriorities.forEach((p) => {
            if (!filters.priorities.includes(p.value)) {
              togglePriority(p.value);
            }
          });
        },
        onClearAll: () => {
          filters.priorities.forEach((id) => togglePriority(id));
        },
      }),
      createSection({
        id: "type",
        title: t("filters.type"),
        icon: Shapes,
        data: taskTypeFilters,
        selectedIds: filters.types,
        searchable: false,
        onToggle: toggleType,
        onSelectAll: () => {
          Object.keys(TaskTypeIcon).forEach((t) => {
            if (!filters.types.includes(t)) {
              toggleType(t);
            }
          });
        },
        onClearAll: () => {
          filters.types.forEach((id) => toggleType(id));
        },
      }),
      createSection({
        id: "assignee",
        title: t("filters.assignee"),
        icon: User,
        data: assigneeFilters,
        selectedIds: filters.assignees,
        searchable: true,
        onToggle: toggleAssignee,
        onSelectAll: () => {
          workspaceMembers.forEach((m) => {
            if (!filters.assignees.includes(m.user.id)) {
              toggleAssignee(m.user.id);
            }
          });
        },
        onClearAll: () => {
          filters.assignees.forEach((id) => toggleAssignee(id));
        },
      }),
      createSection({
        id: "reporter",
        title: t("filters.reporter"),
        icon: Users,
        data: reporterFilters,
        selectedIds: filters.reporters,
        searchable: true,
        onToggle: toggleReporter,
        onSelectAll: () => {
          workspaceMembers.forEach((m) => {
            if (!filters.reporters.includes(m.user.id)) {
              toggleReporter(m.user.id);
            }
          });
        },
        onClearAll: () => {
          filters.reporters.forEach((id) => toggleReporter(id));
        },
      }),
    ],
    [
      projectFilters,
      statusFilters,
      priorityFilters,
      taskTypeFilters,
      assigneeFilters,
      reporterFilters,
      filters.projects,
      filters.statuses,
      filters.priorities,
      filters.types,
      filters.assignees,
      filters.reporters,
      toggleProject,
      toggleStatus,
      togglePriority,
      toggleType,
      toggleAssignee,
      toggleReporter,
      createSection,
      availableStatuses,
      availablePriorities,
      workspaceMembers,
      t,
    ]
  );

  const totalActiveFilters = activeFiltersCount;

  const handleAddColumn = (columnId: string) => {
    const columnConfigs: Record<string, { label: string; type: ColumnConfig["type"] }> = {
      description: { label: t("columns.description"), type: "text" },
      taskNumber: { label: t("columns.taskNumber"), type: "number" },
      timeline: { label: t("columns.timeline"), type: "dateRange" },
      completedAt: { label: t("columns.completedAt"), type: "date" },
      storyPoints: { label: t("columns.storyPoints"), type: "number" },
      originalEstimate: { label: t("columns.originalEstimate"), type: "number" },
      remainingEstimate: { label: t("columns.remainingEstimate"), type: "number" },
      reporter: { label: t("columns.reporter"), type: "user" },
      updatedBy: { label: t("columns.updatedBy"), type: "user" },
      createdAt: { label: t("columns.createdAt"), type: "date" },
      updatedAt: { label: t("columns.updatedAt"), type: "date" },
      sprint: { label: t("columns.sprint"), type: "text" },
      parentTask: { label: t("columns.parentTask"), type: "text" },
      childTasksCount: { label: t("columns.childTasksCount"), type: "number" },
      commentsCount: { label: t("columns.commentsCount"), type: "number" },
      attachmentsCount: { label: t("columns.attachmentsCount"), type: "number" },
      timeEntries: { label: t("columns.timeEntries"), type: "number" },
    };
    const config = columnConfigs[columnId];
    if (!config) {
      console.warn(`Unknown column ID: ${columnId}`);
      return;
    }
    const newColumn: ColumnConfig = {
      id: columnId,
      label: config.label,
      type: config.type,
      visible: true,
    };
    setColumns((prev) => [...prev, newColumn]);
  };

  const handleRemoveColumn = (columnId: string) => {
    setColumns((prev) => prev.filter((col) => col.id !== columnId));
  };

  const handleTaskCreated = useCallback(async () => {
    try {
      await loadTasks();
    } catch (error) {
      console.error("Error refreshing tasks:", error);
      throw error;
    }
  }, [loadTasks]);

  const handleTaskRefetch = useCallback(async () => {
    await loadTasks();
  }, [loadTasks]);

  const memoizedTaskRefetch = useCallback(() => {
    handleTaskRefetch();
  }, [handleTaskRefetch]);

  const handleRetry = useCallback(() => {
    setLocalError(null);
    loadInitialData();
    if (workspace?.organizationId && workspace?.id) {
      loadTasks();
    }
  }, [loadInitialData, loadTasks, workspace?.organizationId, workspace?.id]);

  const handlePageChange = useCallback((page: number) => {
    setPage(page);
  }, [setPage]);

  const handlePageSizeChange = useCallback((size: number) => {
    setPageSizeFromHook(size);
  }, [setPageSizeFromHook]);

  const clearSearch = useCallback(() => {
    setSearch("");
  }, [setSearch]);

  const handleCreateTaskClick = useCallback(() => {
    const safeSlug = sanitizeSlug(workspaceSlug);
    if (!safeSlug) {
      console.error('Invalid workspace slug');
      router.push('/');
      return;
    }
    const path = `/${safeSlug}/tasks/new`;
    if (isValidInternalPath(path)) {
      router.push(path);
    } else {
      router.push('/');
    }
  }, [router, workspaceSlug]);

  const handleExport = useCallback((format: "csv" | "pdf" | "xlsx" | "json" = "csv") => {
    const dateStr = new Date().toISOString().split("T")[0];
    if (format === "csv") {
      exportTasksToCSV(tasks, columns, `tasks_export_${dateStr}.csv`, {
        showProject: true,
      });
    } else if (format === "xlsx") {
      exportTasksToXLSX(tasks, columns, `tasks_export_${dateStr}.xlsx`, {
        showProject: true,
      });
    } else if (format === "json") {
      exportTasksToJSON(tasks, columns, `tasks_export_${dateStr}.json`, {
        showProject: true,
      });
    } else {
      exportTasksToPDF(tasks, columns, `tasks_export_${dateStr}.pdf`, {
        showProject: true,
      });
    }
  }, [columns, tasks]);

  const renderContent = () => {
    if (isInitialLoad || isLoading) return <TaskTableSkeleton />;

    if (!tasks.length && currentView !== "gantt") {
      return (
        <EmptyState
          filters={filters}
          activeFilters={activeFiltersList}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearAllFilters}
          canCreateTask={hasAccess && isAuth}
          onCreateTask={handleCreateTaskClick}
        />
      );
    }
    switch (currentView) {
      case "kanban":
        return (
          <div className="text-center py-12">
            <p className="text-[var(--muted-foreground)]">
              {t("kanbanRestriction")}
            </p>
          </div>
        );
      case "gantt":
        return (
          <TaskGanttView
            tasks={ganttTasks}
            workspaceSlug={workspaceSlug as string}
            projectSlug="default-project"
            viewMode={ganttViewMode}
            onViewModeChange={setGanttViewMode}
            onTaskUpdate={handleTaskUpdate}
          />
        );
      default:
        return (
          <TaskListView
            tasks={tasks}
            workspaceSlug={workspaceSlug as string}
            projects={projects}
            projectsOfCurrentWorkspace={projects}
            columns={columns}
            onTaskRefetch={memoizedTaskRefetch}
            addTaskStatuses={addTaskStatuses}
            workspaceMembers={workspaceMembers}
            showAddTaskRow={userAccess?.role !== "VIEWER"}
            selectedTasks={selectedTasks}
            onTaskSelect={handleTaskSelect}
            showBulkActionBar={
              hasAccess || userAccess?.role === "OWNER" || userAccess?.role === "MANAGER"
            }
          />
        );
    }
  };

  const showPagination = currentView === "list" && tasks.length > 0 && pagination.totalPages >= 1;

  if (error) return <ErrorState error={error} onRetry={handleRetry} />;

  return (
    <div className="dashboard-container flex flex-col">
      <div className="sticky top-0 z-50 bg-[var(--background)]/95 backdrop-blur supports-[backdrop-filter]:bg-[var(--background)]/80 border-b border-[var(--border)]/10 -mx-4 px-4 pb-0 pt-4">
        <div className="pb-2">
          <PageHeader
            title={workspace ? t("workspaceTasks", { name: workspace.name }) : t("defaultWorkspaceTasks")}
            description={t("workspaceTasksDescription")}
            actions={
              <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3 gap-2">
                <div className="flex items-center gap-2">
                  {isAuth && (
                    <div className="relative w-full sm:max-w-xs">
                      <HiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--muted-foreground)]" />
                      <Input
                        type="text"
                        placeholder={t("searchPlaceholder")}
                        value={filters.search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-10 rounded-md border border-[var(--border)]"
                      />
                      {filters.search && (
                        <button
                          onClick={clearSearch}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                        >
                          <HiXMark size={16} />
                        </button>
                      )}
                    </div>
                  )}
                  {isAuth && currentView === "list" && (
                    <FilterDropdown
                      sections={filterSections}
                      title={t("advancedFilters")}
                      activeFiltersCount={totalActiveFilters}
                      onClearAllFilters={clearAllFilters}
                      placeholder={t("filterResults")}
                      dropdownWidth="w-56"
                      showApplyButton={false}
                      onOpen={loadFilterData}
                    />
                  )}
                </div>
                {userAccess?.role !== "VIEWER" && (
                  <ActionButton
                    primary
                    showPlusIcon
                    onClick={handleCreateTaskClick}
                    disabled={!workspace?.id}
                  >
                    {t("createTask")}
                  </ActionButton>
                )}
                <NewTaskModal
                  isOpen={isNewTaskModalOpen}
                  onClose={() => {
                    setNewTaskModalOpen(false);
                    setLocalError(null);
                  }}
                  onTaskCreated={async () => {
                    try {
                      await handleTaskCreated();
                    } catch (error) {
                      const errorMessage =
                        error instanceof Error ? error.message : "Failed to refresh tasks";
                      console.error("Error creating task:", errorMessage);
                      await loadTasks();
                    }
                  }}
                  workspaceSlug={workspaceSlug as string}
                />
                <CsvImportModal
                  isOpen={isCsvImportOpen}
                  onClose={() => setCsvImportOpen(false)}
                  onImportComplete={loadTasks}
                  workspaceId={workspace?.id}
                  workspaceName={workspace?.name}
                />
              </div>
            }
          />
        </div>

        {hasActiveFilters && isAuth && (
          <div className="py-2 px-1 border-t border-[var(--border)]/50">
            <ActiveFilterBadges
              filters={filters}
              activeFilters={activeFiltersList}
              onRemoveFilter={handleRemoveFilter}
              onClearAll={clearAllFilters}
            />
          </div>
        )}

        <div className="py-3 border-t border-[var(--border)]/50">
          <TabView
            currentView={currentView}
            onViewChange={(v) => {
              if (!isAuth && v !== "list") {
                return;
              }
              setCurrentView(v);
              const safeSlug = sanitizeSlug(workspaceSlug);
              if (!safeSlug) {
                console.error('Invalid workspace slug');
                router.push('/');
                return;
              }
              const basePath = `/${safeSlug}/tasks`;
              if (isValidInternalPath(basePath)) {
                const params = new URLSearchParams(window.location.search);
                params.set("type", v);
                const newUrl = `${basePath}?${params.toString()}`;
                router.push(newUrl, undefined, {
                  shallow: true,
                });
              } else {
                router.push('/');
              }
            }}
            viewKanban={false}
            viewGantt={isAuth}
            rightContent={
              <>
                {isAuth && currentView === "gantt" && (
                  <div className="flex items-center bg-[var(--odd-row)] rounded-lg p-1 shadow-sm">
                    {(["days", "weeks", "months"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setGanttViewMode(mode)}
                        className={`px-3 py-1 text-sm font-medium rounded-md transition-colors capitalize cursor-pointer ${ganttViewMode === mode
                          ? "bg-blue-500 text-white"
                          : "text-slate-600 dark:text-slate-400 hover:bg-[var(--accent)]/50"
                          }`}
                      >
                        {t(`views.${mode}`)}
                      </button>
                    ))}
                  </div>
                )}
                {currentView === "list" && (
                  <div className="flex items-center gap-2">
                    <SortingManager
                      sortField={filters.sortField}
                      sortOrder={filters.sortOrder}
                      onSortFieldChange={handleSortFieldChange}
                      onSortOrderChange={handleSortOrderChange}
                    />

                    <ColumnManager
                      currentView={currentView}
                      availableColumns={columns}
                      onAddColumn={handleAddColumn}
                      onRemoveColumn={handleRemoveColumn}
                    />

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <ActionButton
                          leftIcon={<Download className="w-4 h-4" />}
                          variant="outline"
                        >
                          {t("export")}
                        </ActionButton>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-[var(--popover)] border-[var(--border)]">
                        <DropdownMenuItem onClick={() => handleExport("csv")}>
                          Export as CSV
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleExport("xlsx")}>
                          Export as Excel (.xlsx)
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleExport("json")}>
                          Export as JSON
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleExport("pdf")}>
                          Export as PDF
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <ActionButton
                      leftIcon={<Upload className="w-4 h-4" />}
                      variant="outline"
                      onClick={() => setCsvImportOpen(true)}
                    >
                      Import
                    </ActionButton>                  </div>
                )}
              </>
            }
          />
        </div>
      </div>
      <div className="rounded-md">
        {error ? <ErrorState error={error} onRetry={handleRetry} /> : renderContent()}
      </div>
      {showPagination && (
        <div className="mt-4 border-t border-[var(--border)]/50 py-4 -mx-4 px-4">
          <Pagination
            pagination={pagination}
            pageSize={filters.pageSize}
            onPageSizeChange={handlePageSizeChange}
            onPageChange={handlePageChange}
            itemType="tasks"
          />
        </div>
      )}
    </div>
  );
}

export default function WorkspaceTasksPage() {
  return <WorkspaceTasksContent />;
}
