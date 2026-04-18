import React from "react";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HiClipboardDocumentList, HiPlus, HiSearch, HiFilter } from "react-icons/hi2";
import { Filter, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ActiveFilter, TaskFilterState } from "@/hooks/useTaskFilters";

interface EmptyStateProps {
  searchQuery?: string;
  priorityFilter?: string;
  hasActiveFilters?: boolean;
  activeFilters?: ActiveFilter[];
  filters?: TaskFilterState;
  onClearFilters?: () => void;
  onCreateTask?: () => void;
  canCreateTask?: boolean;
  title?: string;
  description?: string;
  filteredDescription?: string;
  emptyDescription?: string;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  searchQuery = "",
  priorityFilter = "all",
  hasActiveFilters = false,
  activeFilters = [],
  filters,
  onClearFilters,
  onCreateTask,
  canCreateTask = false,
  title,
  description,
  filteredDescription,
  emptyDescription,
}) => {
  const isFiltered =
    hasActiveFilters ||
    activeFilters.length > 0 ||
    searchQuery !== "" ||
    priorityFilter !== "all" ||
    (filters &&
      (filters.search.trim() !== "" ||
        filters.statuses.length > 0 ||
        filters.priorities.length > 0 ||
        filters.types.length > 0 ||
        filters.projects.length > 0 ||
        filters.assignees.length > 0 ||
        filters.reporters.length > 0));

  const noTasksMessage = title || (isFiltered ? "No tasks found" : "No tasks yet");

  const getDescription = () => {
    if (description) return description;
    if (isFiltered) {
      return filteredDescription || "Try adjusting your filters or search query to see more results.";
    }
    return (
      emptyDescription ||
      (canCreateTask
        ? "Create your first task to get started with project management."
        : "No tasks are available in this view.")
    );
  };

  const getActiveFilterCount = () => {
    if (activeFilters.length > 0) return activeFilters.length;
    if (filters) {
      let count = 0;
      if (filters.search.trim()) count++;
      count += filters.statuses.length;
      count += filters.priorities.length;
      count += filters.types.length;
      count += filters.projects.length;
      count += filters.assignees.length;
      count += filters.reporters.length;
      return count;
    }
    return 0;
  };

  const filterCount = getActiveFilterCount();

  return (
    <Card className="border-none bg-[var(--card)]">
      <CardContent className="p-12 text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-[var(--muted)]/50 flex items-center justify-center mb-6">
          {isFiltered ? (
            <HiSearch className="w-8 h-8 text-[var(--muted-foreground)]" />
          ) : (
            <HiClipboardDocumentList className="w-8 h-8 text-[var(--muted-foreground)]" />
          )}
        </div>

        <CardTitle className="text-xl font-semibold mb-2 text-[var(--foreground)]">
          {noTasksMessage}
        </CardTitle>

        <CardDescription className="text-sm text-[var(--muted-foreground)] mb-6 max-w-md mx-auto">
          {getDescription()}
        </CardDescription>

        {isFiltered && filterCount > 0 && (
          <div className="mb-6">
            <div className="flex items-center justify-center gap-2 mb-3 text-[var(--muted-foreground)]">
              <Filter className="w-4 h-4" />
              <span className="text-sm font-medium">Active filters ({filterCount}):</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-lg mx-auto">
              {activeFilters.length > 0 ? (
                activeFilters.slice(0, 5).map((filter) => (
                  <Badge
                    key={filter.id}
                    variant="secondary"
                    className="text-xs bg-[var(--accent)] border border-[var(--border)]"
                  >
                    <span className="font-medium text-[var(--muted-foreground)]">
                      {filter.categoryLabel}:
                    </span>{" "}
                    {filter.label}
                  </Badge>
                ))
              ) : (
                <>
                  {filters?.search && (
                    <Badge
                      variant="secondary"
                      className="text-xs bg-[var(--accent)] border border-[var(--border)]"
                    >
                      Search: "{filters.search}"
                    </Badge>
                  )}
                  {filters?.statuses.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="text-xs bg-[var(--accent)] border border-[var(--border)]"
                    >
                      {filters.statuses.length} status{filters.statuses.length > 1 ? "es" : ""}
                    </Badge>
                  )}
                  {filters?.priorities.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="text-xs bg-[var(--accent)] border border-[var(--border)]"
                    >
                      {filters.priorities.length} priorit{filters.priorities.length > 1 ? "ies" : "y"}
                    </Badge>
                  )}
                  {filters?.types.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="text-xs bg-[var(--accent)] border border-[var(--border)]"
                    >
                      {filters.types.length} type{filters.types.length > 1 ? "s" : ""}
                    </Badge>
                  )}
                  {filters?.assignees.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="text-xs bg-[var(--accent)] border border-[var(--border)]"
                    >
                      {filters.assignees.length} assignee{filters.assignees.length > 1 ? "s" : ""}
                    </Badge>
                  )}
                </>
              )}
              {filterCount > 5 && (
                <Badge
                  variant="secondary"
                  className="text-xs bg-[var(--accent)] border border-[var(--border)]"
                >
                  +{filterCount - 5} more
                </Badge>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {isFiltered && onClearFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={onClearFilters}
              className="gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Clear Filters
            </Button>
          )}

          {canCreateTask && onCreateTask && (
            <Button
              size="sm"
              onClick={onCreateTask}
              className="gap-1.5 bg-[var(--primary)] hover:bg-[var(--primary)]/90"
            >
              <HiPlus className="w-4 h-4" />
              Create Task
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default EmptyState;
