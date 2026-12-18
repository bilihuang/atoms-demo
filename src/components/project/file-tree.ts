export interface FileTreeFile {
  type: "file";
  name: string;
  path: string;
}

export interface FileTreeDirectory {
  type: "directory";
  name: string;
  path: string;
  children: FileTreeNode[];
}

export type FileTreeNode = FileTreeFile | FileTreeDirectory;

/** Build a sorted, directory-first tree from project-relative POSIX paths. */
export function buildFileTree(filePaths: string[]): FileTreeNode[] {
  const root: FileTreeNode[] = [];

  for (const path of filePaths) {
    const segments = path.split("/").filter(Boolean);
    if (segments.length === 0) continue;
    let current = root;

    segments.forEach((segment, index) => {
      const isFile = index === segments.length - 1;
      if (isFile) {
        if (!current.some((node) => node.type === "file" && node.name === segment)) {
          current.push({ type: "file", name: segment, path });
        }
        return;
      }

      let directory = current.find(
        (node): node is FileTreeDirectory => node.type === "directory" && node.name === segment,
      );
      if (!directory) {
        directory = {
          type: "directory",
          name: segment,
          path: segments.slice(0, index + 1).join("/"),
          children: [],
        };
        current.push(directory);
      }
      current = directory.children;
    });
  }

  sortTree(root);
  return root;
}

function sortTree(nodes: FileTreeNode[]): void {
  nodes.sort((left, right) => {
    if (left.type !== right.type) return left.type === "directory" ? -1 : 1;
    return left.name.localeCompare(right.name);
  });
  for (const node of nodes) {
    if (node.type === "directory") sortTree(node.children);
  }
}
