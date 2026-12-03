export function createsDependencyCycle(
  taskId: string,
  dependencyIds: string[],
  dependenciesByTask: ReadonlyMap<string, readonly string[]>,
): boolean {
  const visited = new Set<string>();

  function reachesTask(currentId: string): boolean {
    if (currentId === taskId) return true;
    if (visited.has(currentId)) return false;
    visited.add(currentId);
    return (dependenciesByTask.get(currentId) ?? []).some(reachesTask);
  }

  return dependencyIds.some(reachesTask);
}
