import type { WorkspaceFile } from "./workspaceTypes";

type FileTreeProps = {
  files: WorkspaceFile[];
};

export function FileTree({ files }: FileTreeProps) {
  return (
    <div className="file-tree" aria-label="Workspace files">
      {files.map((file) => (
        <button
          className={`file-tree__item file-tree__item--${file.kind}`}
          key={file.id}
          style={{ paddingLeft: 12 + file.depth * 16 }}
          type="button"
        >
          <span className="file-tree__marker" aria-hidden="true">
            {file.kind === "folder" ? (file.isOpen ? "v" : ">") : "-"}
          </span>
          <span className="file-tree__name">{file.name}</span>
        </button>
      ))}
    </div>
  );
}
