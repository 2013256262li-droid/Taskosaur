import React from "react";
import { X, Filter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/common/ToolTip";
import { ActiveFilter, TaskFilterState } from "@/hooks/useTaskFilters";

interface ActiveFilterBadgesProps {
  filters: TaskFilterState;
  activeFilters: ActiveFilter[];
  onRemoveFilter: (filter: ActiveFilter) => void;
  onClearAll: () => void;
  className?: string;
}

export function ActiveFilterBadges({
  filters,
  activeFilters,
  onRemoveFilter,
  onClearAll,
  className = "",
}: ActiveFilterBadgesProps) {
  if (activeFilters.length === 0) {
    return null;
  }

  const getFilterColor = (category: string, color?: string): string => {
    if (color) return color;
    const categoryColors: Record<string, string> = {
      search: "#3B82F6",
      status: "#8B5CF6",
      priority: "#F59E0B",
      type: "#10B981",
      project: "#6366F1",
      assignee: "#EC4899",
      reporter: "#F97316",
    };
    return categoryColors[category] || "#6B7280";
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <div className="flex items-center gap-1 text-[var(--muted-foreground)]">
        <Filter className="w-4 h-4" />
        <span className="text-xs font-medium">Filters:</span>
      </div>
      
      <div className="flex flex-wrap items-center gap-1.5">
        {activeFilters.map((filter) => (
          <Badge
            key={filter.id}
            variant="secondary"
            className="group flex items-center gap-1.5 px-2 py-1 h-6 text-xs bg-[var(--accent)] hover:bg-[var(--accent)]/80 border border-[var(--border)]"
          >
            <span
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: getFilterColor(filter.category, filter.color) }}
            />
            <span className="text-[var(--muted-foreground)] font-medium">{filter.categoryLabel}:</span>
            <span className="text-[var(--foreground)] truncate max-w-[120px]" title={filter.label}>
              {filter.label}
            </span>
            <Tooltip content={`Remove ${filter.label}`} position="top" color="primary">
              <button
                onClick={() => onRemoveFilter(filter)}
                className="ml-0.5 p-0.5 rounded-sm hover:bg-[var(--destructive)]/10 text-[var(--muted-foreground)] hover:text-[var(--destructive)] transition-colors"
                aria-label={`Remove ${filter.label} filter`}
              >
                <X className="w-3 h-3" />
              </button>
            </Tooltip>
          </Badge>
        ))}
        
        {activeFilters.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearAll}
            className="h-6 px-2 text-xs text-[var(--muted-foreground)] hover:text-[var(--destructive)] hover:bg-[var(--destructive)]/5"
          >
            Clear all
          </Button>
        )}
      </div>
    </div>
  );
}

export default ActiveFilterBadges;
