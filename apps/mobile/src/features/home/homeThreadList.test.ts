import type {
  EnvironmentProject,
  EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/shell";
import { EnvironmentId, ProjectId, ProviderInstanceId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  buildBoringProjectFolderScopes,
  toProjectFolderGroups,
} from "@t3tools/client-runtime/state/home-project-scopes";

import { buildHomeProjectScopes } from "./homeThreadList";
import { makeThreadShellFixture } from "../../test-fixtures";
import { buildThreadListItems } from "../threads/threadList";

function makeProject(
  input: Partial<EnvironmentProject> & Pick<EnvironmentProject, "environmentId" | "id" | "title">,
): EnvironmentProject {
  return {
    workspaceRoot: `/workspaces/${input.id}`,
    repositoryIdentity: null,
    defaultModelSelection: null,
    scripts: [],
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
    ...input,
  };
}

function makeThread(
  input: Partial<EnvironmentThreadShell> &
    Pick<EnvironmentThreadShell, "environmentId" | "id" | "projectId" | "title">,
): EnvironmentThreadShell {
  return makeThreadShellFixture({
    modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt-5.4" },
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
    archivedAt: null,
    latestUserMessageAt: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    hasActionableProposedPlan: false,
    ...input,
  });
}

describe("home project scopes", () => {
  it("filters threads across both scratch hosts while retaining the selected environment boundary", () => {
    const localEnvironmentId = EnvironmentId.make("local");
    const remoteEnvironmentId = EnvironmentId.make("remote");
    const projects = [
      makeProject({
        environmentId: localEnvironmentId,
        id: ProjectId.make("scratch-local"),
        title: "No project",
        workspaceRoot: "/local/scratch",
        isScratch: true,
      }),
      makeProject({
        environmentId: remoteEnvironmentId,
        id: ProjectId.make("scratch-remote"),
        title: "No project",
        workspaceRoot: "/remote/scratch",
        isScratch: true,
      }),
      makeProject({
        environmentId: remoteEnvironmentId,
        id: ProjectId.make("ordinary"),
        title: "No project",
      }),
    ];
    const threads = projects.map((project) =>
      makeThread({
        environmentId: project.environmentId,
        projectId: project.id,
        id: ThreadId.make(`thread-${project.id}`),
        title: project.id,
      }),
    );
    const scopes = buildHomeProjectScopes({
      projects,
      environmentId: null,
      projectGroupingMode: "separate",
    });
    expect(scopes).toHaveLength(2);
    const scratchScope = scopes.find((scope) => scope.representative.isScratch)!;
    const filtered = buildThreadListItems({
      threads,
      environmentId: null,
      projectRefs: scratchScope.projectRefs,
      searchQuery: "",
      now: "2026-06-01T00:00:00.000Z",
    });
    expect(filtered.items.map((item) => item.thread.id).sort()).toEqual(
      threads
        .slice(0, 2)
        .map((thread) => thread.id)
        .sort(),
    );
    const remoteScopes = buildHomeProjectScopes({
      projects,
      environmentId: remoteEnvironmentId,
      projectGroupingMode: "separate",
    });
    const remoteScratch = remoteScopes.find((scope) => scope.representative.isScratch)!;
    expect(remoteScratch.key).toBe(scratchScope.key);
    expect(remoteScratch.projectRefs).toEqual([
      { environmentId: remoteEnvironmentId, projectId: projects[1]!.id },
    ]);
    expect(
      buildThreadListItems({
        threads,
        environmentId: remoteEnvironmentId,
        projectRefs: remoteScratch.projectRefs,
        searchQuery: "",
        now: "2026-06-01T00:00:00.000Z",
      }).items.map((item) => item.thread.id),
    ).toEqual([threads[1]!.id]);
  });

  it("does not merge unrelated repositories that share a title", () => {
    const environmentId = EnvironmentId.make("environment-1");
    const projects = ["one", "two"].map((name) =>
      makeProject({
        environmentId,
        id: ProjectId.make(`project-${name}`),
        title: "app",
        repositoryIdentity: {
          canonicalKey: `github.com/example/${name}`,
          locator: {
            source: "git-remote" as const,
            remoteName: "origin",
            remoteUrl: `git@github.com:example/${name}.git`,
          },
        },
      }),
    );

    expect(
      buildHomeProjectScopes({
        projects,
        environmentId: null,
        projectGroupingMode: "repository",
      }),
    ).toHaveLength(2);
  });
});

describe("home project sections", () => {
  const environmentId = EnvironmentId.make("environment-1");
  const now = "2026-06-02T00:00:00.000Z";
  const projects = ["alpha", "beta"].map((name) =>
    makeProject({ environmentId, id: ProjectId.make(name), title: name }),
  );
  const threads = [
    makeThread({
      environmentId,
      projectId: projects[0]!.id,
      id: ThreadId.make("alpha-old"),
      title: "alpha old",
      updatedAt: "2026-06-01T01:00:00.000Z",
    }),
    makeThread({
      environmentId,
      projectId: projects[1]!.id,
      id: ThreadId.make("beta-new"),
      title: "beta new",
      updatedAt: "2026-06-01T05:00:00.000Z",
    }),
    makeThread({
      environmentId,
      projectId: projects[0]!.id,
      id: ThreadId.make("alpha-new"),
      title: "alpha new",
      updatedAt: "2026-06-01T03:00:00.000Z",
    }),
    makeThread({
      environmentId,
      projectId: projects[1]!.id,
      id: ThreadId.make("beta-pinned"),
      title: "beta pinned",
      pinnedAt: "2026-06-01T00:00:00.000Z",
    }),
  ];

  function layout(collapsedKeys: ReadonlySet<string> = new Set()) {
    const scopes = buildHomeProjectScopes({
      projects,
      environmentId: null,
      projectGroupingMode: "separate",
    });
    const folderScopes = buildBoringProjectFolderScopes({
      projectScopes: scopes,
      threads,
      filterScope: null,
    });
    return {
      folderScopes,
      layout: buildThreadListItems({
        threads,
        environmentId: null,
        searchQuery: "",
        now,
        projectFolders: {
          groups: toProjectFolderGroups(folderScopes, false),
          collapsedKeys,
          showAllKeys: new Set(),
        },
      }),
    };
  }

  it("lists one section per project with its threads beneath and a thread count", () => {
    const { folderScopes, layout: result } = layout();
    const folders = result.projectFolders ?? [];
    expect(folders.map((folder) => folder.key)).toEqual(folderScopes.map((scope) => scope.key));
    expect(folders.map((folder) => folder.threadCount)).toEqual(
      folderScopes.map((scope) => (scope.title === "alpha" ? 2 : 1)),
    );
    for (const folder of folders) {
      const scope = folderScopes.find((candidate) => candidate.key === folder.key)!;
      const rows = result.items.slice(folder.startIndex, folder.startIndex + folder.rowCount);
      expect(rows.every((row) => row.thread.projectId === scope.representative.id)).toBe(true);
    }
  });

  it("keeps the newest-first order inside a section and pinned threads above the sections", () => {
    const { layout: result } = layout();
    expect(result.items[0]!.thread.id).toBe("beta-pinned");
    const alphaRows = result.items
      .filter((item) => item.thread.projectId === projects[0]!.id)
      .map((item) => item.thread.id);
    expect(alphaRows).toEqual(["alpha-new", "alpha-old"]);
  });

  it("hides a collapsed section's threads but still counts them", () => {
    const alphaKey = layout().folderScopes.find((scope) => scope.title === "alpha")!.key;
    const { layout: result } = layout(new Set([alphaKey]));
    const alpha = result.projectFolders!.find((folder) => folder.key === alphaKey)!;
    expect(alpha).toMatchObject({ collapsed: true, rowCount: 0, threadCount: 2 });
    expect(result.items.some((item) => item.thread.projectId === projects[0]!.id)).toBe(false);
  });

  it("lists every thread flat when sections are off", () => {
    const result = buildThreadListItems({ threads, environmentId: null, searchQuery: "", now });
    expect(result.projectFolders ?? null).toBeNull();
    expect(result.items).toHaveLength(threads.length);
  });
});
