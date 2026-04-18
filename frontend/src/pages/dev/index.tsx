import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect } from "react";

export default function DevIndexPage() {
  const router = useRouter();
  const isDevMode = process.env.NODE_ENV === "development";

  useEffect(() => {
    if (!isDevMode) {
      router.replace("/404");
    }
  }, [router, isDevMode]);

  if (!isDevMode) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold text-[var(--foreground)] mb-4">
            Taskosaur Development Mode
          </h1>
          <p className="text-[var(--muted-foreground)]">
            Access development pages with mock data - no backend required
          </p>
        </div>

        <div className="grid gap-6">
          <div className="border border-[var(--border)] rounded-lg p-6 bg-[var(--card)] hover:border-[var(--primary)]/50 transition-colors">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-semibold text-[var(--foreground)] mb-2">
                  Task Management Page
                </h2>
                <p className="text-[var(--muted-foreground)] mb-4">
                  Test the complete task management interface with mock data.
                  Includes:
                </p>
                <ul className="text-sm text-[var(--muted-foreground)] space-y-1 mb-4">
                  <li>✓ Search functionality</li>
                  <li>✓ Filter dropdown (status, priority, type, project, assignee, reporter)</li>
                  <li>✓ Active filter badges with quick removal</li>
                  <li>✓ Sorting (by date, title, priority, etc.)</li>
                  <li>✓ View switching (List, Kanban, Gantt)</li>
                  <li>✓ URL parameter persistence (filters preserved on refresh)</li>
                  <li>✓ Empty state component</li>
                  <li>✓ Pagination</li>
                </ul>
              </div>
              <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
                Mock Data
              </div>
            </div>
            <Link
              href="/dev/tasks"
              className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-lg hover:opacity-90 transition-opacity"
            >
              Open Task Management Page
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          <div className="border border-[var(--border)] rounded-lg p-6 bg-[var(--muted)]/30">
            <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">
              How to Test
            </h3>
            <ol className="text-sm text-[var(--muted-foreground)] space-y-2">
              <li>1. Click the button above to open the task management page</li>
              <li>2. Try searching for tasks (e.g., "bug", "fix", "add")</li>
              <li>3. Use the filter dropdown to select conditions</li>
              <li>4. Check the URL - all filters are synced</li>
              <li>5. Refresh the page - filters should be preserved</li>
              <li>6. Switch between different views</li>
              <li>7. Try filtering to get no results (e.g., search for "xyz123")</li>
            </ol>
          </div>

          <div className="border border-[var(--border)] rounded-lg p-6 bg-[var(--muted)]/30">
            <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">
              Technical Details
            </h3>
            <ul className="text-sm text-[var(--muted-foreground)] space-y-1">
              <li><strong>useTaskFilters Hook:</strong> Unified filter state management with URL persistence</li>
              <li><strong>ActiveFilterBadges Component:</strong> Displays and manages active filter conditions</li>
              <li><strong>EmptyState Component:</strong> Intelligent empty state with filter context</li>
              <li><strong>SetupChecker / ProtectedRoute:</strong> Modified to bypass checks for /dev/* routes</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
