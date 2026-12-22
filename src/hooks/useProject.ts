"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { apiRequest } from "@/lib/client/api";
import { localizeError } from "@/lib/i18n/error-message";
import type {
  Project,
  ProjectDetail,
  ProjectSummary,
} from "@/lib/contracts/project";
import type { Version } from "@/lib/contracts/version";

let initialProjectsPromise: Promise<ProjectSummary[]> | null = null;

function loadInitialProjects(): Promise<ProjectSummary[]> {
  if (!initialProjectsPromise) {
    initialProjectsPromise = apiRequest<{ projects: ProjectSummary[] }>(
      "/api/projects"
    )
      .then((data) => data.projects)
      .catch((error) => {
        initialProjectsPromise = null;
        throw error;
      });
  }

  return initialProjectsPromise;
}
export function useProject() {
  const { messages } = usePreferences();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null
  );
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);
  const describeError = useCallback(
    (error: unknown) => localizeError(error, messages),
    [messages]
  );

  const loadProjects = useCallback(async () => {
    try {
      const data = await apiRequest<{ projects: ProjectSummary[] }>(
        "/api/projects"
      );
      setProjects(data.projects);
      return data.projects;
    } catch (loadError) {
      setError(describeError(loadError));
      throw loadError;
    }
  }, [describeError]);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const nextProjects = await loadInitialProjects();

        if (active) {
          setProjects(nextProjects);
        }
      } catch (loadError) {
        if (active) {
          setError(describeError(loadError));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [describeError]);

  const selectProject = useCallback(
    async (projectId: string) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      setSelectedProjectId(projectId);
      window.localStorage.setItem("mica:selectedProjectId", projectId);
      setDetail(null);
      setSelectedVersionId(null);
      setDetailLoading(true);
      setError(null);

      try {
        const nextDetail = await apiRequest<ProjectDetail>(
          `/api/projects/${projectId}`
        );

        if (requestRef.current !== requestId) {
          return;
        }

        setDetail(nextDetail);
        setSelectedVersionId(nextDetail.versions[0]?.id ?? null);
      } catch (loadError) {
        if (requestRef.current !== requestId) {
          return;
        }

        setError(describeError(loadError));
        setDetail(null);
        setSelectedVersionId(null);
      } finally {
        if (requestRef.current === requestId) {
          setDetailLoading(false);
        }
      }
    },
    [describeError]
  );

  useEffect(() => {
    if (loading || selectedProjectId || projects.length === 0) {
      return;
    }

    const storedProjectId = window.localStorage.getItem(`mica:selectedProjectId`);

    if (!storedProjectId) {
      return;
    }

    if (projects.some((project) => project.id === storedProjectId)) {
      queueMicrotask(() => {
        void selectProject(storedProjectId);
      });
    } else {
      window.localStorage.removeItem("mica:selectedProjectId");
    }
  }, [loading, projects, selectedProjectId, selectProject]);

  const refreshDetail = useCallback(async () => {
    if (!selectedProjectId) {
      return;
    }

    const requestId = requestRef.current;

    try {
      const nextDetail = await apiRequest<ProjectDetail>(
        `/api/projects/${selectedProjectId}`
      );

      if (requestRef.current !== requestId) {
        return;
      }

      setDetail(nextDetail);
      setSelectedVersionId((current) =>
        current && nextDetail.versions.some((version) => version.id === current)
          ? current
          : nextDetail.versions[0]?.id ?? null
      );
    } catch (loadError) {
      if (requestRef.current === requestId) {
        setError(describeError(loadError));
      }
    }
  }, [describeError, selectedProjectId]);

  const createProject = useCallback(
    async (prompt: string, name?: string | null) => {
      try {
        const data = await apiRequest<{ project: Project }>(
          "/api/projects",
          {
            method: "POST",
            body: JSON.stringify({ prompt, name: name ?? null }),
          }
        );
        const created = data.project;
        requestRef.current += 1;
        setProjects((current) => [
          {
            ...created,
            latestVersion: null,
            latestRunStatus: "running",
          },
          ...current.filter((project) => project.id !== created.id),
        ]);
        setSelectedProjectId(created.id);
        window.localStorage.setItem("mica:selectedProjectId", created.id);
        setDetail({ project: created, versions: [], runs: [] });
        setSelectedVersionId(null);
        setDetailLoading(false);
        setError(null);
        return created;
      } catch (createError) {
        setError(describeError(createError));
        throw createError;
      }
    },
    [describeError]
  );

  const renameProject = useCallback(
    async (projectId: string, name: string) => {
      try {
        await apiRequest(`/api/projects/${projectId}`, {
          method: "PATCH",
          body: JSON.stringify({ name }),
        });
        await loadProjects();

        if (projectId === selectedProjectId) {
          await refreshDetail();
        }
      } catch (renameError) {
        setError(describeError(renameError));
        throw renameError;
      }
    },
    [describeError, loadProjects, refreshDetail, selectedProjectId]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      try {
        await apiRequest(`/api/projects/${projectId}`, { method: "DELETE" });
        await loadProjects();

        if (projectId === selectedProjectId) {
          window.localStorage.removeItem("mica:selectedProjectId");
          setSelectedProjectId(null);
          setDetail(null);
          setSelectedVersionId(null);
          setDetailLoading(false);
        }
      } catch (deleteError) {
        setError(describeError(deleteError));
        throw deleteError;
      }
    },
    [describeError, loadProjects, selectedProjectId]
  );

  const restoreVersion = useCallback(
    async (versionId: string) => {
      if (!selectedProjectId) {
        throw new Error(messages.errors.noProject);
      }

      try {
        const data = await apiRequest<{ version: Version }>(
          `/api/projects/${selectedProjectId}/versions/${versionId}/restore`,
          { method: "POST" }
        );
        await refreshDetail();
        setSelectedVersionId(data.version.id);
        return data.version;
      } catch (restoreError) {
        setError(describeError(restoreError));
        throw restoreError;
      }
    },
    [describeError, messages, refreshDetail, selectedProjectId]
  );

  const selectVersion = useCallback((versionId: string) => {
    setSelectedVersionId(versionId);
  }, []);

  const clearSelection = useCallback(() => {
    requestRef.current += 1;
    window.localStorage.removeItem("mica:selectedProjectId");
    setSelectedProjectId(null);
    setDetail(null);
    setSelectedVersionId(null);
    setDetailLoading(false);
    setError(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    projects,
    selectedProjectId,
    detail,
    selectedVersionId,
    loading,
    detailLoading,
    error,
    selectProject,
    refreshProjects: loadProjects,
    refreshDetail,
    createProject,
    renameProject,
    deleteProject,
    restoreVersion,
    selectVersion,
    clearSelection,
    clearError,
  };
}













