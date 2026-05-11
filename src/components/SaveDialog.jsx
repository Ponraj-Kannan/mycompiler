import { useState, useEffect, useRef } from "react";

export default function SaveDialog({ defaultName, onConfirm, onCancel, existingNames }) {
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    // Select filename without extension
    if (inputRef.current) {
      inputRef.current.focus();
      const dotIndex = defaultName.lastIndexOf(".");
      inputRef.current.setSelectionRange(0, dotIndex > 0 ? dotIndex : defaultName.length);
    }
  }, []);

  const validate = (val) => {
    if (!val.trim()) return "File name cannot be empty.";
    if (/[/\\:*?"<>|]/.test(val)) return 'Name cannot contain: / \\ : * ? " < > |';
    const base = val.includes(".") ? val : val + defaultName.slice(defaultName.lastIndexOf("."));
    if (existingNames.includes(base)) return `"${base}" already exists. Choose a different name.`;
    return "";
  };

  const handleChange = (e) => {
    const val = e.target.value;
    setName(val);
    setError(validate(val));
  };

  const handleConfirm = () => {
    const err = validate(name);
    if (err) { setError(err); return; }
    onConfirm(name.trim());
  };

  const handleKey = (e) => {
    if (e.key === "Enter") handleConfirm();
    if (e.key === "Escape") onCancel();
  };

  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <div className="dialog-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
              <polyline points="17,21 17,13 7,13 7,21"/>
              <polyline points="7,3 7,8 15,8"/>
            </svg>
          </div>
          <div>
            <div className="dialog-title">Save File</div>
            <div className="dialog-subtitle">Enter a name for your file</div>
          </div>
          <button className="dialog-close" onClick={onCancel}>×</button>
        </div>

        <div className="dialog-body">
          <input
            ref={inputRef}
            className={`dialog-input ${error ? "dialog-input-error" : ""}`}
            value={name}
            onChange={handleChange}
            onKeyDown={handleKey}
            placeholder="filename"
            spellCheck={false}
          />
          {error && <div className="dialog-error">{error}</div>}
          {!error && name && (
            <div className="dialog-hint">
              Will be saved as <code>{name.includes(".") ? name : name + defaultName.slice(defaultName.lastIndexOf("."))}</code>
            </div>
          )}
        </div>

        <div className="dialog-footer">
          <button className="btn btn-cancel" onClick={onCancel}>Cancel</button>
          <button className="btn btn-run" onClick={handleConfirm} disabled={!!error || !name.trim()}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
              <polyline points="17,21 17,13 7,13 7,21"/>
              <polyline points="7,3 7,8 15,8"/>
            </svg>
            Save File
          </button>
        </div>
      </div>
    </div>
  );
}
