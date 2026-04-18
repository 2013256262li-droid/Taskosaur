import { useState, useMemo, useCallback, useEffect } from "react";
import { useRouter } from "next/router";
import { HiXMark } from "react-icons/hi2";
import { HiSearch } from "react-icons/hi";
import { Input } from "@/components/ui/input";
import {
  CheckSquare,
  Flame,
  User,
  Users,
  Shapes,
  Folder,
  X,
} from "lucide-react";
import {
  TaskPriorities,
  TaskTypeIcon,
} from "@/utils/data/taskData";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Filter,
  SlidersHorizontal,
  ArrowUpDown,
} from "lucide-react";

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

interface FilterState {
  search: string;
  statuses: string[];
  priorities: string[];
  types: string[];
  projects: string[];
  assignees: string[];
  reporters: string[];
  sortField: string;
  sortOrder: "asc" | "desc";
  page: number;
  pageSize: number;
}

const DEFAULT_FILTERS: FilterState = {
  search: "",
  statuses: [],
  priorities: [],
  types: [],
  projects: [],
  assignees: [],
  reporters: [],
  sortField: "createdAt",
  sortOrder: "desc",
  page: 1,
  pageSize: 10,
};

function getFiltersFromUrl(): Partial<FilterState> {
  if (typeof window === "undefined") return {};

  const params = new URLSearchParams(window.location.search);
  const filters: Partial<FilterState> = {};

  if (params.get("search")) filters.search = params.get("search") || "";
  if (params.get("sortBy")) filters.sortField = params.get("sortBy") || "createdAt";
  if (params.get("sortOrder")) filters.sortOrder = (params.get("sortOrder") as "asc" | "desc") || "desc";
  if (params.get("page")) filters.page = parseInt(params.get("page") || "1", 10);
  if (params.get("pageSize")) filters.pageSize = parseInt(params.get("pageSize") || "10", 10);

  if (params.get("projects")) filters.projects = (params.get("projects") || "").split(",").filter(Boolean);
  if (params.get("statuses")) filters.statuses = (params.get("statuses") || "").split(",").filter(Boolean);
  if (params.get("priorities")) filters.priorities = (params.get("priorities") || "").split(",").filter(Boolean);
  if (params.get("types")) filters.types = (params.get("types") || "").split(",").filter(Boolean);
  if (params.get("assignees")) filters.assignees = (params.get("assignees") || "").split(",").filter(Boolean);
  if (params.get("reporters")) filters.reporters = (params.get("reporters") || "").split(",").filter(Boolean);

  return filters;
}

function syncToUrl(filters: FilterState) {
  if (typeof window === "undefined") return;

  const params = new URLSearchParams(window.location.search);

  if (filters.search) {
    params.set("search", filters.search);
  } else {
    params.delete("search");
  }

  if (filters.sortField !== "createdAt") {
    params.set("sortBy", filters.sortField);
  } else {
    params.delete("sortBy");
  }

  if (filters.sortOrder !== "desc") {
    params.set("sortOrder", filters.sortOrder);
  } else {
    params.delete("sortOrder");
  }

  if (filters.page > 1) {
    params.set("page", String(filters.page));
  } else {
    params.delete("page");
  }

  if (filters.pageSize !== 10) {
    params.set("pageSize", String(filters.pageSize));
  } else {
    params.delete("pageSize");
  }

  if (filters.projects.length > 0) {
    params.set("projects", filters.projects.join(","));
  } else {
    params.delete("projects");
  }

  if (filters.statuses.length > 0) {
    params.set("statuses", filters.statuses.join(","));
  } else {
    params.delete("statuses");
  }

  if (filters.priorities.length > 0) {
    params.set("priorities", filters.priorities.join(","));
  } else {
    params.delete("priorities");
  }

  if (filters.types.length > 0) {
    params.set("types", filters.types.join(","));
  } else {
    params.delete("types");
  }

  if (filters.assignees.length > 0) {
    params.set("assignees", filters.assignees.join(","));
  } else {
    params.delete("assignees");
  }

  if (filters.reporters.length > 0) {
    params.set("reporters", filters.reporters.join(","));
  } else {
    params.delete("reporters");
  }

  const queryString = params.toString();
  const url = queryString ? `${window.location.pathname}?${queryString}` : window.location.pathname;
  window.history.replaceState({}, "", url);
}

export default function DevTasksPage() {
  const router = useRouter();

  const isDevMode = process.env.NODE_ENV === "development";

  useEffect(() => {
    if (!isDevMode) {
      router.replace("/404");
    }
  }, [router, isDevMode]);

  const [filters, setFilters] = useState<FilterState>(() => {
    const urlFilters = getFiltersFromUrl();
    return { ...DEFAULT_FILTERS, ...urlFilters };
  });

  const [currentView, setCurrentView] = useState<"list" | "kanban" | "gantt">(() => {
    if (typeof window === "undefined") return "list";
    const type = new URLSearchParams(window.location.search).get("type");
    return type === "list" || type === "gantt" || type === "kanban" ? type : "list";
  });

  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const updateFilters = useCallback((updates: Partial<FilterState>) => {
    setFilters((prev) => {
      const newFilters = { ...prev, ...updates, page: updates.page ?? prev.page };
      if (updates.page === undefined) {
        newFilters.page = 1;
      }
      syncToUrl(newFilters);
      return newFilters;
    });
  }, []);

  const toggleArrayValue = useCallback((array: keyof FilterState, value: string) => {
    setFilters((prev) => {
      const currentArray = prev[array] as string[];
      const newArray = currentArray.includes(value)
        ? currentArray.filter((v) => v !== value)
        : [...currentArray, value];
      const newFilters = { ...prev, [array]: newArray, page: 1 };
      syncToUrl(newFilters);
      return newFilters;
    });
  }, []);

  const clearAllFilters = useCallback(() => {
    const newFilters = { ...DEFAULT_FILTERS };
    syncToUrl(newFilters);
    setFilters(newFilters);
  }, []);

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
          const priorityOrder: Record<string, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, HIGHEST: 3, URGENT: 4 };
          comparison = (priorityOrder[a.priority] || 0) - (priorityOrder[b.priority] || 0);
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

  const hasActiveFilters = 
    filters.search ||
    filters.statuses.length > 0 ||
    filters.priorities.length > 0 ||
    filters.types.length > 0 ||
    filters.projects.length > 0 ||
    filters.assignees.length > 0 ||
    filters.reporters.length > 0;

  const handleViewChange = useCallback((v: "list" | "kanban" | "gantt") => {
    setCurrentView(v);
    const params = new URLSearchParams(window.location.search);
    params.set("type", v);
    const newUrl = `/dev/tasks?${params.toString()}`;
    router.push(newUrl, undefined, { shallow: true });
  }, [router]);

  const renderEmptyState = () => {
    return (
      <div className="text-center py-16 border border-[var(--border)] rounded-lg">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--muted)]/30 mb-4">
          <Filter className="w-8 h-8 text-[var(--muted-foreground)]" />
        </div>
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
          {hasActiveFilters ? "No tasks found" : "No tasks yet"}
        </h3>
        <p className="text-[var(--muted-foreground)] mb-6 max-w-md mx-auto">
          {hasActiveFilters
            ? "No tasks match your current filters. Try adjusting your search or filter criteria."
            : "There are no tasks yet. Create your first task to get started."}
        </p>
        {hasActiveFilters && (
          <Button
            onClick={clearAllFilters}
            variant="outline"
            className="mr-2"
          >
            <X className="w-4 h-4 mr-2" />
            Clear Filters
          </Button>
        )}
      </div>
    );
  };

  const renderTaskList = () => {
    if (paginatedTasks.length === 0) {
      return renderEmptyState();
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
          Filter conditions preserved: {hasActiveFilters ? "Active filters in URL" : "No filters"}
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
          Filter conditions preserved: {hasActiveFilters ? "Active filters in URL" : "No filters"}
        </p>
      </div>
    </div>
  );

  const activeFilterCount = 
    (filters.search ? 1 : 0) +
    filters.statuses.length +
    filters.priorities.length +
    filters.types.length +
    filters.projects.length +
    filters.assignees.length +
    filters.reporters.length;

  if (!isDevMode) {
    return null;
  }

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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[var(--foreground)]">Tasks</h2>
              <p className="text-sm text-[var(--muted-foreground)]">Manage and filter your tasks</p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3 gap-2">
              <div className="flex items-center gap-2">
                <div className="relative w-full sm:max-w-xs">
                  <HiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--muted-foreground)]" />
                  <Input
                    type="text"
                    placeholder="Search tasks..."
                    value={filters.search}
                    onChange={(e) => updateFilters({ search: e.target.value })}
                    className="pl-10 rounded-md border border-[var(--border)]"
                  />
                  {filters.search && (
                    <button
                      onClick={() => updateFilters({ search: "" })}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      <HiXMark size={16} />
                    </button>
                  )}
                </div>
                {currentView === "list" && (
                  <DropdownMenu open={isFilterOpen} onOpenChange={setIsFilterOpen}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="relative"
                      >
                        <SlidersHorizontal className="h-5 w-5" />
                        {activeFilterCount > 0 && (
                          <Badge
                            variant="secondary"
                            className="absolute -top-2 -right-2 h-5 min-w-[1.25rem] px-1.5 flex items-center justify-center bg-[var(--primary)] text-[var(--primary-foreground)] text-[10px] font-bold border-2 border-[var(--background)] rounded-full"
                          >
                            {activeFilterCount}
                          </Badge>
                        )}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="w-56 p-0 bg-[var(--card)] border border-[var(--border)]"
                    >
                      <div className="bg-gradient-to-r from-[var(--accent)] to-[var(--muted)] p-2.5 border-b border-[var(--border)]">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Filter className="h-4 w-4 text-[var(--primary)]" />
                            <h3 className="font-medium text-sm text-[var(--card-foreground)]">Filters</h3>
                          </div>
                          {hasActiveFilters && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={clearAllFilters}
                              className="h-5 px-1.5 text-xs hover:bg-[var(--accent)] text-[var(--muted-foreground)]"
                            >
                              Clear all
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="max-h-80 overflow-y-auto">
                        <div className="p-2 border-b border-[var(--border)]">
                          <div className="text-xs font-medium text-[var(--foreground)] mb-2">Status</div>
                          <div className="space-y-1">
                            {MOCK_STATUSES.map((status) => (
                              <label
                                key={status.id}
                                className="flex items-center gap-2 p-1.5 rounded hover:bg-[var(--accent)] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.statuses.includes(status.id)}
                                  onChange={() => toggleArrayValue("statuses", status.id)}
                                  className="rounded"
                                />
                                <div
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: status.color }}
                                />
                                <span className="text-sm text-[var(--foreground)]">{status.name}</span>
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="p-2 border-b border-[var(--border)]">
                          <div className="text-xs font-medium text-[var(--foreground)] mb-2">Priority</div>
                          <div className="space-y-1">
                            {TaskPriorities.map((priority) => (
                              <label
                                key={priority.id}
                                className="flex items-center gap-2 p-1.5 rounded hover:bg-[var(--accent)] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.priorities.includes(priority.value)}
                                  onChange={() => toggleArrayValue("priorities", priority.value)}
                                  className="rounded"
                                />
                                <div
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: priority.color }}
                                />
                                <span className="text-sm text-[var(--foreground)]">{priority.name}</span>
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="p-2 border-b border-[var(--border)]">
                          <div className="text-xs font-medium text-[var(--foreground)] mb-2">Type</div>
                          <div className="space-y-1">
                            {Object.entries(TaskTypeIcon).map(([type]) => (
                              <label
                                key={type}
                                className="flex items-center gap-2 p-1.5 rounded hover:bg-[var(--accent)] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.types.includes(type)}
                                  onChange={() => toggleArrayValue("types", type)}
                                  className="rounded"
                                />
                                <span className="text-sm text-[var(--foreground)]">{type}</span>
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="p-2">
                          <div className="text-xs font-medium text-[var(--foreground)] mb-2">Project</div>
                          <div className="space-y-1">
                            {MOCK_PROJECTS.map((project) => (
                              <label
                                key={project.id}
                                className="flex items-center gap-2 p-1.5 rounded hover:bg-[var(--accent)] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.projects.includes(project.id)}
                                  onChange={() => toggleArrayValue("projects", project.id)}
                                  className="rounded"
                                />
                                <span className="text-sm text-[var(--foreground)]">{project.name}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              <Button>
                <span className="mr-2">+</span>
                Create Task
              </Button>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 py-2 px-1 border-t border-[var(--border)]/50">
              <span className="text-xs text-[var(--muted-foreground)]">Active filters:</span>
              
              {filters.search && (
                <Badge
                  variant="secondary"
                  className="cursor-pointer hover:bg-[var(--accent)]"
                  onClick={() => updateFilters({ search: "" })}
                >
                  Search: {filters.search}
                  <X className="w-3 h-3 ml-1" />
                </Badge>
              )}

              {filters.statuses.map((statusId) => {
                const status = MOCK_STATUSES.find(s => s.id === statusId);
                return status ? (
                  <Badge
                    key={statusId}
                    variant="secondary"
                    className="cursor-pointer hover:bg-[var(--accent)]"
                    onClick={() => toggleArrayValue("statuses", statusId)}
                  >
                    Status: {status.name}
                    <X className="w-3 h-3 ml-1" />
                  </Badge>
                ) : null;
              })}

              {filters.priorities.map((priorityValue) => {
                const priority = TaskPriorities.find(p => p.value === priorityValue);
                return priority ? (
                  <Badge
                    key={priorityValue}
                    variant="secondary"
                    className="cursor-pointer hover:bg-[var(--accent)]"
                    onClick={() => toggleArrayValue("priorities", priorityValue)}
                  >
                    Priority: {priority.name}
                    <X className="w-3 h-3 ml-1" />
                  </Badge>
                ) : null;
              })}

              {filters.types.map((type) => (
                <Badge
                  key={type}
                  variant="secondary"
                  className="cursor-pointer hover:bg-[var(--accent)]"
                  onClick={() => toggleArrayValue("types", type)}
                >
                  Type: {type}
                  <X className="w-3 h-3 ml-1" />
                </Badge>
              ))}

              {filters.projects.map((projectId) => {
                const project = MOCK_PROJECTS.find(p => p.id === projectId);
                return project ? (
                  <Badge
                    key={projectId}
                    variant="secondary"
                    className="cursor-pointer hover:bg-[var(--accent)]"
                    onClick={() => toggleArrayValue("projects", projectId)}
                  >
                    Project: {project.name}
                    <X className="w-3 h-3 ml-1" />
                  </Badge>
                ) : null;
              })}

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFilters}
                  className="text-xs h-6 px-2"
                >
                  Clear all
                </Button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between py-3 border-t border-[var(--border)]/50">
            <div className="flex space-x-6" aria-label="Tabs">
              {(["list", "kanban", "gantt"] as const).map((view) => (
                <button
                  key={view}
                  onClick={() => handleViewChange(view)}
                  className={`flex items-center gap-2 px-1 py-2 text-sm font-medium relative transition-colors cursor-pointer ${
                    currentView === view
                      ? "text-[var(--foreground)]"
                      : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {view.charAt(0).toUpperCase() + view.slice(1)}
                  {currentView === view && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--primary)]" />
                  )}
                </button>
              ))}
            </div>

            {currentView === "list" && (
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <ArrowUpDown className="w-4 h-4 mr-2" />
                      Sort
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-[var(--card)] border-[var(--border)]">
                    {[
                      { label: "Created Date", value: "createdAt" },
                      { label: "Updated Date", value: "updatedAt" },
                      { label: "Due Date", value: "dueDate" },
                      { label: "Title", value: "title" },
                      { label: "Priority", value: "priority" },
                      { label: "Task Number", value: "taskNumber" },
                    ].map((option) => (
                      <DropdownMenuItem
                        key={option.value}
                        onClick={() => {
                          if (filters.sortField === option.value) {
                            updateFilters({ sortOrder: filters.sortOrder === "asc" ? "desc" : "asc" });
                          } else {
                            updateFilters({ sortField: option.value, sortOrder: "desc" });
                          }
                        }}
                      >
                        {option.label}
                        {filters.sortField === option.value && (
                          <span className="ml-2 text-xs text-[var(--muted-foreground)]">
                            ({filters.sortOrder === "asc" ? "asc" : "desc"})
                          </span>
                        )}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4">
          {currentView === "list" && renderTaskList()}
          {currentView === "gantt" && renderGanttView()}
          {currentView === "kanban" && renderKanbanView()}
        </div>

        {currentView === "list" && paginatedTasks.length > 0 && (
          <div className="mt-4 flex items-center justify-between border-t border-[var(--border)]/50 py-4">
            <div className="text-sm text-[var(--muted-foreground)]">
              Showing {(filters.page - 1) * filters.pageSize + 1} to {Math.min(filters.page * filters.pageSize, filteredTasks.length)} of {filteredTasks.length} tasks
            </div>
            <div className="flex items-center gap-2">
              <select
                value={filters.pageSize}
                onChange={(e) => updateFilters({ pageSize: parseInt(e.target.value, 10) })}
                className="text-sm border border-[var(--border)] rounded px-2 py-1 bg-[var(--background)]"
              >
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </select>
              
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => updateFilters({ page: filters.page - 1 })}
                  disabled={filters.page <= 1}
                >
                  Prev
                </Button>
                <span className="text-sm text-[var(--muted-foreground)] px-2">
                  Page {filters.page} of {Math.ceil(filteredTasks.length / filters.pageSize) || 1}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => updateFilters({ page: filters.page + 1 })}
                  disabled={filters.page >= Math.ceil(filteredTasks.length / filters.pageSize)}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 p-4 bg-[var(--muted)]/20 rounded-lg border border-[var(--border)]">
          <h3 className="text-sm font-medium text-[var(--foreground)] mb-2">
            How to test:
          </h3>
          <ul className="text-xs text-[var(--muted-foreground)] space-y-1">
            <li>1. Enter a search keyword (e.g., "fix", "add", "bug")</li>
            <li>2. Click the filter dropdown and select some conditions</li>
            <li>3. Check the active filter badges below the search bar</li>
            <li>4. Try sorting by different fields (click "Sort" dropdown)</li>
            <li>5. Switch between List, Kanban, and Gantt views</li>
            <li>6. Refresh the page - all filters should be preserved in the URL</li>
            <li>7. Click "Clear all" or individual badges to remove filters</li>
            <li>8. Try filtering to get no results (e.g., search for "xyz123") - check the EmptyState</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
