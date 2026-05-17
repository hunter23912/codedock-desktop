export type WorkspaceFile = {
  id: string;
  name: string;
  kind: "file" | "folder";
  depth: number;
  isOpen?: boolean;
};
