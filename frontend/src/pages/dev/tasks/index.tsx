import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/router";
import { useTranslation } from "react-i18next";
import { HiXMark } from "react-icons/hi2";
import { HiSearch } from "react-icons/hi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/common/EmptyState";
import ActiveFilterBadges from "@/components/common/ActiveFilterBadges";
import { PageHeader } from "@/components/common/PageHeader";
import ActionButton from "@/components/common/ActionButton";
import TabView from "@/components/tasks/TabView";
import Pagination from "@/components/common/Pagination";
import { FilterDropdown, useGenericFilters } from "@/components/common/FilterDropdown";
import SortingManager, { SortOrder } from "@/components/tasks/SortIngManager";
import {
  CheckSquare,
  Flame,
  User,
  Users,
  Download,
  Upload,
  Shapes,
  Folder,
  Plus,
} from "lucide-react";
import {
  TaskPriorities,
  TaskTypeIcon,
} from "@/utils/data/taskData";
import { useTaskFilters, getActiveFiltersList, FilterConfig, TaskFilterState } from "@/hooks/useTaskFilters";

const MOCK_USERS = [
  { id: "user-1", firstName: "John", lastName: "Doe", email: "john@example.com" },
  { id: "user-2", firstName: "Jane", lastName: "Smith", email: "jane@example.com" },
  { id: "user-3", firstName: "Bob", lastName: "Wilson", email: "bob@example.com" },
];

const MOCK_STATUSES = [
  { id: "status-1", name: "To Do", position: 0, color: "#6b7280" },
  { id: "status-2", name: "In Progress", position: 1, color: "#2563eb" },
  { id: "status-3", name: "In Review", position: 2, color: "#9333ea" },
  { id: "status-4", name: "Done", position: 3, color: "#16a34a" },
  { id: "status-5", name: "Cancelled", position: 4, color: "#dc2626" },
];

const MOCK_PROJECTS = [
  { id: "project-1", name: "Website Redesign", slug: "website-redesign" },
  { id: "project-2", name: "Mobile App", slug: "mobile-app" },
  { id: "project-3", name: "API Development", slug: "api-development" },
];

const generateMockTasks = () => {
  const taskTypes = ["TASK", "BUG", "STORY", "EPIC"];
  const priorities = ["LOW", "MEDIUM", "HIGH", "HIGHEST"];
  const titles = [
    "Fix login page bug",
    "Add dark mode support",
    "Implement user profile page",
    "Update API documentation",
    "Refactor authentication flow",
    "Add email notifications",
    "Fix responsive layout issues",
    "Implement search functionality",
    "Add pagination to task list",
    "Update dependencies",
    "Write unit tests for auth module",
    "Fix memory leak in dashboard",
    "Add export to CSV feature",
    "Implement drag and drop for kanban",
    "Update UI components to latest version",
  ];

  return titles.map((title, index) => {
    const type = taskTypes[index % taskTypes.length];
    const priority = priorities[index % priorities.length];
    const statusIndex = index % MOCK_STATUSES.length;
    const projectIndex = index % MOCK_PROJECTS.length;
    const assigneeIndex = index % MOCK_USERS.length;
    const reporterIndex = (index + 1) % MOCK_USERS.length;

    return {
      id: `task-${index + 1}`,
      title,
      type,
      priority,
      taskNumber: index + 1,
      statusId: MOCK_STATUSES[statusIndex].id,
      status: MOCK_STATUSES[statusIndex],
      projectId: MOCK_PROJECTS[projectIndex].id,
      project: MOCK_PROJECTS[projectIndex],
      assignees: [MOCK_USERS[assigneeIndex]],
      reporters: [MOCK_USERS[reporterIndex]],
      description: `Description for ${title}`,
      dueDate: new Date(Date.now() + index * 86400000).toISOString(),
      createdAt: new Date(Date.now() - index * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - index * 43200000).toISOString(),
      storyPoints: (index % 13) + 1,
      commentsCount: index % 10,
      attachmentsCount: index % 5,
    };
  });
};

const MOCK_TASKS = generateMockTasks();

function isValidInternalPath(path: string): boolean {
  if (!path || typeof path !== 'string') return false;
  if (!path.startsWith('/')) return false;
  if (path.includes('://') || path.startsWith('//')) return false;
  return true;
}

export default function DevTasksPage() {
  const { t } = useTranslation("tasks");
  const router = useRouter();

  const taskFilters = useTaskFilters();
  const {
    filters,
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
  } = taskFilters;

  const [currentView, setCurrentView] = useState<"list" | "kanban" | "gantt">(() => {
    const type =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("type")
        : null;
    return type === "list" || type === "gantt" || type === "kanban" ? type : "list";
  });

  const { createSection } = useGenericFilters();

  const filteredTasks = useMemo(() => {
    let result = [...MOCK_TASKS];

    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      result = result.filter(
        (task) =>
          task.title.toLowerCase().includes(searchLower) ||
          task.description?.toLowerCase().includes(searchLower)
      );
    }

    if (filters.statuses.length > 0) {
      result = result.filter((task) => filters.statuses.includes(task.statusId));
    }

    if (filters.priorities.length > 0) {
      result = result.filter((task) => filters.priorities.includes(task.priority));
    }

    if (filters.types.length > 0) {
      result = result.filter((task) => filters.types.includes(task.type));
    }

    if (filters.projects.length > 0) {
      result = result.filter((task) => filters.projects.includes(task.projectId));
    }

    if (filters.assignees.length > 0) {
      result = result.filter((task) =>
        task.assignees?.some((a) => filters.assignees.includes(a.id))
      );
    }

    if (filters.reporters.length > 0) {
      result = result.filter((task) =>
        task.reporters?.some((r) => filters.reporters.includes(r.id))
      );
    }

    result.sort((a, b) => {
      let comparison = 0;
      switch (filters.sortField) {
        case "createdAt":
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        case "updatedAt":
          comparison = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
          break;
        case "dueDate":
          if (!a.dueDate && !b.dueDate) comparison = 0;
          else if (!a.dueDate) comparison = 1;
          else if (!b.dueDate) comparison = -1;
          else comparison = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
          break;
        case "title":
          comparison = a.title.localeCompare(b.title);
          break;
        case "priority":
          const priorityOrder = { LOW: 0, MEDIUM: 1, HIGH: 2, HIGHEST: 3, URGENT: 4 };
          comparison = (priorityOrder[a.priority as keyof typeof priorityOrder] || 0) - (priorityOrder[b.priority as keyof typeof priorityOrder] || 0);
          break;
        case "taskNumber":
          comparison = (a.taskNumber || 0) - (b.taskNumber || 0);
          break;
        default:
          comparison = 0;
      }
      return filters.sortOrder === "asc" ? comparison : -comparison;
    });

    return result;
  }, [filters]);

  const paginatedTasks = useMemo(() => {
    const start = (filters.page - 1) * filters.pageSize;
    return filteredTasks.slice(start, start + filters.pageSize);
  }, [filteredTasks, filters.page, filters.pageSize]);

  const pagination = useMemo(() => {
    const totalPages = Math.ceil(filteredTasks.length / filters.pageSize);
    return {
      currentPage: filters.page,
      totalPages: totalPages || 0,
      totalCount: filteredTasks.length,
      hasNextPage: filters.page < totalPages,
      hasPrevPage: filters.page > 1,
    };
  }, [filteredTasks.length, filters.page, filters.pageSize]);

  const filterConfigs: {
    projects?: FilterConfig[];
    statuses?: FilterConfig[];
    priorities?: FilterConfig[];
    types?: FilterConfig[];
    assignees?: FilterConfig[];
    reporters?: FilterConfig[];
  } = useMemo(() => {
    return {
      projects: MOCK_PROJECTS.map(p => ({ id: p.id, label: p.name, value: p.id })),
      statuses: MOCK_STATUSES.map(s => ({ id: s.id, label: s.name, value: s.id, color: s.color })),
      priorities: TaskPriorities.map(p => ({ id: p.id, label: p.name, value: p.value, color: p.color })),
      types: Object.keys(TaskTypeIcon).map(t => ({ id: t, label: t.charAt(0) + t.slice(1).toLowerCase(), value: t })),
      assignees: MOCK_USERS.map(u => ({ id: u.id, label: `${u.firstName} ${u.lastName}`, value: u.id })),
      reporters: MOCK_USERS.map(u => ({ id: u.id, label: `${u.firstName} ${u.lastName}`, value: u.id })),
    };
  }, []);

  const activeFiltersList = useMemo(() => {
    return getActiveFiltersList(filters, filterConfigs);
  }, [filters, filterConfigs]);

  const handleRemoveFilter = useCallback((filter: any) => {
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

  const handleViewChange = useCallback((v: "list" | "kanban" | "gantt") => {
    setCurrentView(v);
    const basePath = "/dev/tasks";
    if (isValidInternalPath(basePath)) {
      const params = new URLSearchParams(window.location.search);
      params.set("type", v);
      const newUrl = `${basePath}?${params.toString()}`;
      router.push(newUrl, undefined, {
        shallow: true,
      });
    }
  }, [router]);

  const clearSearch = useCallback(() => {
    setSearch("");
  }, [setSearch]);

  const handleSortFieldChange = useCallback((field: string) => {
    setSortFieldFromHook(field);
  }, [setSortFieldFromHook]);

  const handleSortOrderChange = useCallback((order: SortOrder) => {
    if (order !== filters.sortOrder) {
      toggleSortOrder();
    }
  }, [filters.sortOrder, toggleSortOrder]);

  const handlePageChange = useCallback((page: number) => {
    setPage(page);
  }, [setPage]);

  const handlePageSizeChange = useCallback((size: number) => {
    setPageSizeFromHook(size);
  }, [setPageSizeFromHook]);

  const statusFilters = useMemo(
    () =>
      MOCK_STATUSES.map((status) => ({
        id: status.id,
        name: status.name,
        value: status.id,
        selected: filters.statuses.includes(status.id),
        count: MOCK_TASKS.filter((t) => t.statusId === status.id).length,
        color: status.color,
      })),
    [filters.statuses]
  );

  const priorityFilters = useMemo(
    () =>
      TaskPriorities.map((priority) => ({
        id: priority.id,
        name: priority.name,
        value: priority.value,
        selected: filters.priorities.includes(priority.value),
        count: MOCK_TASKS.filter((t) => t.priority === priority.value).length,
        color: priority.color,
      })),
    [filters.priorities]
  );

  const taskTypeFilters = useMemo(
    () =>
      Object.keys(TaskTypeIcon).map((type) => {
        const typeKey = type as keyof typeof TaskTypeIcon;
        return {
          id: type,
          name: type.charAt(0) + type.slice(1).toLowerCase(),
          value: type,
          selected: filters.types.includes(type),
          count: MOCK_TASKS.filter((t) => t.type === type).length,
        };
      }),
    [filters.types]
  );

  const projectFilters = useMemo(
    () =>
      MOCK_PROJECTS.map((project) => ({
        id: project.id,
        name: project.name,
        value: project.id,
        selected: filters.projects.includes(project.id),
        count: MOCK_TASKS.filter((t) => t.projectId === project.id).length,
      })),
    [filters.projects]
  );

  const assigneeFilters = useMemo(
    () =>
      MOCK_USERS.map((user) => ({
        id: user.id,
        name: `${user.firstName} ${user.lastName}`,
        value: user.id,
        selected: filters.assignees.includes(user.id),
        count: MOCK_TASKS.filter((t) =>
          t.assignees?.some((a) => a.id === user.id)
        ).length,
        email: user.email,
      })),
    [filters.assignees]
  );

  const reporterFilters = useMemo(
    () =>
      MOCK_USERS.map((user) => ({
        id: user.id,
        name: `${user.firstName} ${user.lastName}`,
        value: user.id,
        selected: filters.reporters.includes(user.id),
        count: MOCK_TASKS.filter((t) =>
          t.reporters?.some((r) => r.id === user.id)
        ).length,
        email: user.email,
      })),
    [filters.reporters]
  );

  const filterSections = useMemo(
    () => [
      createSection({
        id: "project",
        title: "Project",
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
        title: "Status",
        icon: CheckSquare,
        data: statusFilters,
        selectedIds: filters.statuses,
        searchable: false,
        onToggle: toggleStatus,
        onSelectAll: () => {
          MOCK_STATUSES.forEach((s) => {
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
        title: "Priority",
        icon: Flame,
        data: priorityFilters,
        selectedIds: filters.priorities,
        searchable: false,
        onToggle: togglePriority,
        onSelectAll: () => {
          TaskPriorities.forEach((p) => {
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
        title: "Type",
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
        title: "Assignee",
        icon: User,
        data: assigneeFilters,
        selectedIds: filters.assignees,
        searchable: true,
        onToggle: toggleAssignee,
        onSelectAll: () => {
          MOCK_USERS.forEach((u) => {
            if (!filters.assignees.includes(u.id)) {
              toggleAssignee(u.id);
            }
          });
        },
        onClearAll: () => {
          filters.assignees.forEach((id) => toggleAssignee(id));
        },
      }),
      createSection({
        id: "reporter",
        title: "Reporter",
        icon: Users,
        data: reporterFilters,
        selectedIds: filters.reporters,
        searchable: true,
        onToggle: toggleReporter,
        onSelectAll: () => {
          MOCK_USERS.forEach((u) => {
            if (!filters.reporters.includes(u.id)) {
              toggleReporter(u.id);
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
    ]
  );

  const renderTaskList = () => {
    if (paginatedTasks.length === 0) {
      return (
        <EmptyState
          filters={filters}
          activeFilters={activeFiltersList}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearAllFilters}
          canCreateTask={true}
          onCreateTask={() => {}}
        />
      );
    }

    return (
      <div className="border border-[var(--border)] rounded-lg overflow-hidden">
        <table className="w-full">
          <thead className="bg-[var(--muted)]/50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                #
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                Task
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                Priority
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                Type
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                Project
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                Assignee
              </th>
            </tr>
          </thead>
          <tbody className="bg-[var(--background)] divide-y divide-[var(--border)]">
            {paginatedTasks.map((task) => (
              <tr key={task.id} className="hover:bg-[var(--accent)]/30 transition-colors">
                <td className="px-4 py-3 whitespace-nowrap text-sm text-[var(--muted-foreground)]">
                  {task.taskNumber}
                </td>
                <td className="px-4 py-3">
                  <div className="text-sm font-medium text-[var(--foreground)]">{task.title}</div>
                  <div className="text-xs text-[var(--muted-foreground)] mt-1">{task.description?.slice(0, 50)}...</div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                    style={{
                      backgroundColor: `${task.status?.color}20`,
                      color: task.status?.color,
                    }}
                  >
                    {task.status?.name}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                    style={{
                      backgroundColor: `${TaskPriorities.find((p) => p.value === task.priority)?.color}20`,
                      color: TaskPriorities.find((p) => p.value === task.priority)?.color,
                    }}
                  >
                    {task.priority}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="text-xs text-[var(--muted-foreground)]">{task.type}</span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="text-xs text-[var(--foreground)]">{task.project?.name}</span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="text-xs text-[var(--foreground)]">
                    {task.assignees?.map((a) => `${a.firstName} ${a.lastName}`).join(", ")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderGanttView = () => (
    <div className="text-center py-12 border border-[var(--border)] rounded-lg">
      <div className="text-[var(--muted-foreground)]">
        <p className="text-lg font-medium mb-2">Gantt View</p>
        <p className="text-sm">This is a placeholder for the Gantt chart view.</p>
        <p className="text-xs mt-2">
          Filter conditions preserved: {hasActiveFilters ? `${activeFiltersCount} active filters` : "No filters"}
        </p>
      </div>
    </div>
  );

  const renderKanbanView = () => (
    <div className="text-center py-12 border border-[var(--border)] rounded-lg">
      <div className="text-[var(--muted-foreground)]">
        <p className="text-lg font-medium mb-2">Kanban View</p>
        <p className="text-sm">Kanban view is only available in project context.</p>
        <p className="text-xs mt-2">
          Filter conditions preserved: {hasActiveFilters ? `${activeFiltersCount} active filters` : "No filters"}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
              Development Mode
            </span>
            <span className="text-xs text-[var(--muted-foreground)]">
              Mock data enabled - no backend required
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">
            Task Management - Development Preview
          </h1>
          <p className="text-[var(--muted-foreground)] mt-1">
            Test the filter, sort, search, and view switching functionality with mock data.
          </p>
        </div>

        <div className="sticky top-0 z-40 bg-[var(--background)]/95 backdrop-blur pb-2 border-b border-[var(--border)]/10">
          <PageHeader
            title="Tasks"
            description="Manage and filter your tasks"
            actions={
              <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3 gap-2">
                <div className="flex items-center gap-2">
                  <div className="relative w-full sm:max-w-xs">
                    <HiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--muted-foreground)]" />
                    <Input
                      type="text"
                      placeholder="Search tasks..."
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
                  {currentView === "list" && (
                    <FilterDropdown
                      sections={filterSections}
                      title="Filters"
                      activeFiltersCount={activeFiltersCount}
                      onClearAllFilters={clearAllFilters}
                      placeholder="Filter results"
                      dropdownWidth="w-56"
                      showApplyButton={false}
                    />
                  )}
                </div>
                <ActionButton
                  primary
                  showPlusIcon
                  onClick={() => {}}
                >
                  Create Task
                </ActionButton>
              </div>
            }
          />

          {hasActiveFilters && (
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
              onViewChange={handleViewChange}
              viewKanban={true}
              viewGantt={true}
              rightContent={
                currentView === "list" && (
                  <div className="flex items-center gap-2">
                    <SortingManager
                      sortField={filters.sortField}
                      sortOrder={filters.sortOrder}
                      onSortFieldChange={handleSortFieldChange}
                      onSortOrderChange={handleSortOrderChange}
                    />
                  </div>
                )
              }
            />
          </div>
        </div>

        <div className="mt-4">
          {currentView === "list" && renderTaskList()}
          {currentView === "gantt" && renderGanttView()}
          {currentView === "kanban" && renderKanbanView()}
        </div>

        {currentView === "list" && paginatedTasks.length > 0 && (
          <div className="mt-4 border-t border-[var(--border)]/50 py-4">
            <Pagination
              pagination={pagination}
              pageSize={filters.pageSize}
              onPageSizeChange={handlePageSizeChange}
              onPageChange={handlePageChange}
              itemType="tasks"
            />
          </div>
        )}

        <div className="mt-8 p-4 bg-[var(--muted)]/20 rounded-lg border border-[var(--border)]">
          <h3 className="text-sm font-medium text-[var(--foreground)] mb-2">
            How to test:
          </h3>
          <ul className="text-xs text-[var(--muted-foreground)] space-y-1">
            <li>1. Enter a search keyword (e.g., "fix", "add")</li>
            <li>2. Click the filter dropdown and select some conditions</li>
            <li>3. Check the ActiveFilterBadges below the search bar</li>
            <li>4. Try sorting by different fields and orders</li>
            <li>5. Switch between List, Kanban, and Gantt views</li>
            <li>6. Refresh the page - all filters should be preserved in the URL</li>
            <li>7. Click "Clear all" or individual badges to remove filters</li>
            <li>8. Try filtering to get no results - check the EmptyState component</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
