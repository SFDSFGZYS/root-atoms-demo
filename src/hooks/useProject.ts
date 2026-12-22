"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/client/api";
import type {
  Project,
  ProjectDetail,
  ProjectSummary,
} from "@/lib/contracts/project";
import type { Version } from "@/lib/contracts/version";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "操作失败，请重试";
}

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

  const loadProjects = useCallback(async () => {
    try {
      const data = await apiRequest<{ projects: ProjectSummary[] }>(
        "/api/projects"
      );
      setProjects(data.projects);
      return data.projects;
    } catch (loadError) {
      setError(errorMessage(loadError));
      throw loadError;
    }
  }, []);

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
          setError(errorMessage(loadError));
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
  }, []);

  const selectProject = useCallback(async (projectId: string) => {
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

      setError(errorMessage(loadError));
      setDetail(null);
      setSelectedVersionId(null);
    } finally {
      if (requestRef.current === requestId) {
        setDetailLoading(false);
      }
    }
  }, []);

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
        setError(errorMessage(loadError));
      }
    }
  }, [selectedProjectId]);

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
        setError(errorMessage(createError));
        throw createError;
      }
    },
    []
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
        setError(errorMessage(renameError));
        throw renameError;
      }
    },
    [loadProjects, refreshDetail, selectedProjectId]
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
        setError(errorMessage(deleteError));
        throw deleteError;
      }
    },
    [loadProjects, selectedProjectId]
  );

  const restoreVersion = useCallback(
    async (versionId: string) => {
      if (!selectedProjectId) {
        throw new Error("未选择项目");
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
        setError(errorMessage(restoreError));
        throw restoreError;
      }
    },
    [refreshDetail, selectedProjectId]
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













