import { useRef, useState, useCallback, useEffect } from "react";
import MonacoEditor from "@monaco-editor/react";

const MONACO_LANG = { c: "c", cpp: "cpp", java: "java", python: "python" };

export default function Editor({ language, code, onChange, output, outputError, running, theme, input, onInputChange }) {
  const editorRef = useRef(null);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const startInputW = useRef(0);

  const [inputWidth, setInputWidth] = useState(() => {
    const saved = localStorage.getItem("oc-input-width");
    return saved ? parseInt(saved, 10) : 220;
  });
  const [inputVisible, setInputVisible] = useState(true);

  const monacoTheme = theme === "dark" ? "vs-dark" : "vs";

  const handleMount = (editor) => {
    editorRef.current = editor;
    editor.focus();
  };

  useEffect(() => {
    localStorage.setItem("oc-input-width", inputWidth);
  }, [inputWidth]);

  const onMouseDown = useCallback((e) => {
    e.preventDefault();
    isDragging.current = true;
    startX.current = e.clientX;
    startInputW.current = inputWidth;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, [inputWidth]);

  useEffect(() => {
    const onMove = (e) => {
      if (!isDragging.current) return;
      const delta = startX.current - e.clientX;
      const newW = Math.min(500, Math.max(140, startInputW.current + delta));
      setInputWidth(newW);
    };
    const onUp = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  return (
    <div className="editor-area">
      <div className="editor-pane">
        <div className="pane-header">
          <div className="pane-title">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="16,18 22,12 16,6" /><polyline points="8,6 2,12 8,18" />
            </svg>
            Editor
          </div>
        </div>
        <div className="monaco-wrapper">
          <MonacoEditor
            height="100%"
            language={MONACO_LANG[language]}
            value={code}
            theme={monacoTheme}
            onChange={onChange}
            onMount={handleMount}
            options={{
              fontSize: 14,
              fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
              fontLigatures: true,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              wordWrap: "on",
              lineNumbers: "on",
              renderLineHighlight: "line",
              tabSize: 4,
              insertSpaces: true,
              automaticLayout: true,
              padding: { top: 12, bottom: 12 },
              smoothScrolling: true,
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
              bracketPairColorization: { enabled: true },
              quickSuggestions: true,
            }}
          />
        </div>
      </div>

      {/* ── Bottom: Output + resizable Input ── */}
      <div className="bottom-bar">

        {/* Output */}
        <div className="output-pane">
          <div className="pane-header">
            <div className="pane-title">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
              Output
            </div>
            <div className="pane-header-right">
              {running && (
                <div className="running-indicator">
                  <span className="running-dot" />
                  Running...
                </div>
              )}
              {!running && output && (
                <div className={`output-status ${outputError ? "error" : "success"}`}>
                  {outputError ? "● Error" : "● Success"}
                </div>
              )}
            </div>
          </div>
          <div className={`output-content ${outputError ? "output-error" : ""}`}>
            {output ? (
              <pre className="output-text">{output}</pre>
            ) : (
              <div className="output-empty">
                <div className="output-empty-icon">▶</div>
                <div>Click <strong>Run</strong> to execute your code</div>
                <div className="output-empty-hint">Output will appear here</div>
              </div>
            )}
          </div>
        </div>

        {/* Drag divider — only visible when input panel is open */}
        {inputVisible && (
          <div className="panel-divider" onMouseDown={onMouseDown} title="Drag to resize">
            <div className="divider-handle" />
          </div>
        )}

        {/* Input panel */}
        <div
          className={`input-pane ${inputVisible ? "visible" : "hidden"}`}
          style={inputVisible ? { width: inputWidth } : {}}
        >
          <div className="pane-header">
            <div className="pane-title">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9,10 4,15 9,20" />
                <path d="M20 4v7a4 4 0 0 1-4 4H4" />
              </svg>
              Stdin&nbsp;
              <span className="stdin-hint">/ Input</span>
            </div>
            <div className="pane-header-right">
              {input && (
                <button className="input-clear-btn" onClick={() => onInputChange("")} title="Clear input">
                  Clear
                </button>
              )}
              <button
                className="input-toggle-btn"
                onClick={() => setInputVisible((v) => !v)}
                title={inputVisible ? "Collapse input panel" : "Expand input panel"}
              >
                {inputVisible ? (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="9,18 15,12 9,6" />
                  </svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="15,18 9,12 15,6" />
                  </svg>
                )}
              </button>
            </div>
          </div>
          <div className="input-content">
            <textarea
              className="input-textarea"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder={"stdin input...\n\nEach line = one input\n\nExample:\n5\nhello\n42"}
              spellCheck={false}
            />
          </div>
        </div>

        {/* Slim tab to re-open when hidden */}
        {!inputVisible && (
          <button className="input-show-tab" onClick={() => setInputVisible(true)} title="Show stdin input">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="15,18 9,12 15,6" />
            </svg>
            <span>Stdin</span>
          </button>
        )}
      </div>
    </div>
  );
}
