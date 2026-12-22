"use client";

import { Boxes, Pencil, Plus, Trash2 } from "lucide-react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import type { ProjectSummary } from "@/lib/contracts/project";
import { statusLabel } from "@/lib/client/format";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";

export function ProjectSidebar({
  projects,
  selectedProjectId,
  loading,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: {
  projects: ProjectSummary[];
  selectedProjectId: string | null;
  loading: boolean;
  onSelect: (projectId: string) => void;
  onCreate: () => void;
  onRename: (projectId: string) => void;
  onDelete: (projectId: string) => void;
}) {
  const { locale, messages } = usePreferences();

  return (
    <aside className="flex min-h-0 flex-col border-r border-graphite-800 bg-graphite-950">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-ember-500 text-graphite-950">
          <Boxes size={16} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-cream-100">Mica</p>
          <p
            className="truncate text-[11px] text-graphite-300"
            title={messages.sidebar.subtitle}
          >
            {messages.sidebar.subtitle}
          </p>
        </div>
      </div>

      <div className="px-3">
        <Button variant="primary" className="w-full" onClick={onCreate}>
          <Plus size={15} />
          {messages.sidebar.newProject}
        </Button>
      </div>

      <div className="mt-4 flex min-h-0 flex-1 flex-col px-2">
        <p className="px-2 pb-2 text-[11px] font-medium uppercase tracking-wider text-graphite-300">
          {messages.sidebar.projects}
        </p>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pb-3">
          {loading ? (
            <p className="px-2 py-2 text-xs text-graphite-300">
              {messages.sidebar.loading}
            </p>
          ) : null}

          {!loading && projects.length === 0 ? (
            <p className="px-2 py-2 text-xs leading-5 text-graphite-300">
              {messages.sidebar.empty}
            </p>
          ) : null}

          {projects.map((project) => {
            const selected = project.id === selectedProjectId;
            const projectMeta = `${
              project.latestVersion
                ? messages.common.versionWithTitle(
                    project.latestVersion.number,
                    project.latestVersion.title
                  )
                : messages.common.noVersion
            }${
              project.latestRunStatus
                ? ` · ${statusLabel(project.latestRunStatus, locale)}`
                : ""
            }`;

            return (
              <div
                key={project.id}
                className={`group relative rounded-md border ${
                  selected
                    ? "border-graphite-600 bg-graphite-800"
                    : "border-transparent hover:bg-graphite-900"
                }`}
              >
                <button
                  type="button"
                  aria-current={selected ? "page" : undefined}
                  onClick={() => onSelect(project.id)}
                  className="w-full px-3 py-2 pr-16 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-500"
                >
                  <p
                    className="truncate text-sm text-cream-100"
                    title={project.name}
                  >
                    {project.name}
                  </p>
                  <p
                    className="mt-0.5 truncate text-[11px] text-graphite-300"
                    title={projectMeta}
                  >
                    {projectMeta}
                  </p>
                </button>
                <div className="absolute right-1 top-1 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                  <IconButton
                    label={messages.sidebar.rename}
                    onClick={(event) => {
                      event.stopPropagation();
                      onRename(project.id);
                    }}
                  >
                    <Pencil size={13} />
                  </IconButton>
                  <IconButton
                    label={messages.sidebar.delete}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDelete(project.id);
                    }}
                  >
                    <Trash2 size={13} />
                  </IconButton>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t border-graphite-800 px-4 py-3 text-[11px] text-graphite-300">
        {messages.sidebar.footer}
      </div>
    </aside>
  );
}
