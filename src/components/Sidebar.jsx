import { useState, useRef, useEffect } from "react";
import filec from "./assets/File-c.png";
import filecpp from "./assets/File-cpp.png";
import filejava from "./assets/File-java.png";
import filepy from "./assets/File-py.png";

const LANG_EXT = { c: ".c", cpp: ".cpp", java: ".java", python: ".py" };
const LANG_LABELS = { c: "C", cpp: "C++", java: "Java", python: "Python" };

function FileIcon({ name }) {
  if (name.endsWith(".c")) return <span className="file-type-icon c"><img src={filec} alt="C" /></span>;
  if (name.endsWith(".cpp")) return <span className="file-type-icon cpp"><img src={filecpp} alt="C++" /></span>;
  if (name.endsWith(".java")) return <span className="file-type-icon java"><img src={filejava} alt="Java" /></span>;
  if (name.endsWith(".py")) return <span className="file-type-icon py"><img src={filepy} alt="Python" /></span>;
  return <span className="file-type-icon">?</span>;
}

function RenameInput({ name, ext, existingNames, onConfirm, onCancel }) {
  const base = name.slice(0, name.lastIndexOf("."));
  const [value, setValue] = useState(base);
  const [error, setError] = useState("");
  const ref = useRef(null);

  useEffect(() => { ref.current?.select(); }, []);

  const validate = (v) => {
    if (!v.trim()) return "Cannot be empty";
    if (/[/\\:*?"<>|]/.test(v)) return "Invalid characters";
    const full = v.trim() + ext;
    if (full !== name && existingNames.includes(full)) return "Name already exists";
    return "";
  };

  const handleKey = (e) => {
    if (e.key === "Enter") {
      const err = validate(value);
      if (err) { setError(err); return; }
      onConfirm(value.trim() + ext);
    }
    if (e.key === "Escape") onCancel();
    e.stopPropagation();
  };

  return (
    <div className="rename-wrap">
      <input
        ref={ref}
        className={`rename-input ${error ? "rename-error" : ""}`}
        value={value}
        onChange={(e) => { setValue(e.target.value); setError(validate(e.target.value)); }}
        onKeyDown={handleKey}
        onBlur={onCancel}
        onClick={(e) => e.stopPropagation()}
        title={error || "Press Enter to confirm, Escape to cancel"}
      />
      {error && <div className="rename-error-msg">{error}</div>}
    </div>
  );
}

export default function Sidebar({ language, files, activeFile, onFileOpen, onFileDelete, onNewFile, onRename, maxFiles }) {
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [renamingFile, setRenamingFile] = useState(null);
  const ext = LANG_EXT[language];
  const langFiles = files.filter((f) => f.name.endsWith(ext));
  const atLimit = langFiles.length >= maxFiles;

  const handleDelete = (e, name) => {
    e.stopPropagation();
    if (confirmDelete === name) {
      onFileDelete(name);
      setConfirmDelete(null);
    } else {
      setConfirmDelete(name);
      setTimeout(() => setConfirmDelete(null), 2500);
    }
  };

  const handleRenameStart = (e, name) => {
    e.stopPropagation();
    setRenamingFile(name);
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-title">
          <span>Files</span>
        </div>
        <button
          className={`sidebar-new-btn ${atLimit ? "disabled" : ""}`}
          onClick={onNewFile}
          title={atLimit ? `Max ${maxFiles} files reached` : "New file"}
          disabled={atLimit}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
      </div>

      {/* File count bar */}
      <div className="file-count-bar">
        <div className="file-count-track">
          <div
            className={`file-count-fill ${atLimit ? "at-limit" : ""}`}
            style={{ width: `${(langFiles.length / maxFiles) * 100}%` }}
          />
        </div>
        <span className={`file-count-label ${atLimit ? "at-limit" : ""}`}>
          {langFiles.length} / {maxFiles}
        </span>
      </div>

      <div className="file-list">
        {langFiles.length === 0 ? (
          <div className="no-files">
            <div className="no-files-icon">📄</div>
            <div>No {LANG_LABELS[language]} files yet</div>
            <div className="no-files-hint">Save a file to see it here</div>
          </div>
        ) : (
          langFiles.map((file) => (
            <div
              key={file.name}
              className={`file-item ${activeFile === file.name ? "active" : ""}`}
              onClick={() => renamingFile !== file.name && onFileOpen(file)}
            >
              <FileIcon name={file.name} />

              {renamingFile === file.name ? (
                <RenameInput
                  name={file.name}
                  ext={ext}
                  existingNames={langFiles.map((f) => f.name)}
                  onConfirm={(newName) => {
                    setRenamingFile(null);
                    onRename(file.name, newName);
                  }}
                  onCancel={() => setRenamingFile(null)}
                />
              ) : (
                <span className="file-name" title={`${file.name}\nDouble-click to rename`}>
                  {file.name}
                </span>
              )}

              {renamingFile !== file.name && (
                <div className="file-actions">
                  <button
                    className="file-action-btn rename-btn"
                    onClick={(e) => handleRenameStart(e, file.name)}
                    title="Rename"
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </button>
                  <button
                    className={`file-action-btn file-delete ${confirmDelete === file.name ? "confirm" : ""}`}
                    onClick={(e) => handleDelete(e, file.name)}
                    title={confirmDelete === file.name ? "Click again to confirm delete" : "Delete"}
                  >
                    {confirmDelete === file.name ? "!" : "×"}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className="sidebar-footer">
        <div className="sidebar-footer-text">
          {atLimit
            ? <span className="limit-warning">⚠ Limit reached</span>
            : `${maxFiles - langFiles.length} slot${maxFiles - langFiles.length !== 1 ? "s" : ""} free`
          }
        </div>
        <div className="sidebar-footer-hint">Only {LANG_LABELS[language]} shown</div>
      </div>
    </aside>
  );
}
