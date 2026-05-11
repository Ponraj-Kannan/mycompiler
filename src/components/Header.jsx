import { useState } from "react";
import logo from "./assets/logo.png"

const LANGUAGES = [
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
  { id: "java", label: "Java" },
  { id: "python", label: "Python" },
];

export default function Header({
  theme, setTheme, language, setLanguage,
  onSave, onRun, running, versions, activeFile,
}) {

  const [langOpen, setLangOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.id === language);

  const versionText = versions[language]
    ? versions[language].replace(/\n.*/s, "").trim()
    : "not detected";

  return (
    <header className="header">
      <div className="header-left">
        <div className="logo">
          <span className="logo-icon"><img src={logo} /></span>
          <span className="logo-text">Compiler</span>
        </div>
        {activeFile && (
          <div className="active-file-badge">
            <span className="file-dot" />
            {activeFile}
          </div>
        )}
      </div>

      <div className="header-right">
        <button className="btn btn-save" onClick={onSave} title="Save file (Ctrl+S)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17,21 17,13 7,13 7,21" /><polyline points="7,3 7,8 15,8" />
          </svg>
          Save
        </button>

        <div className="lang-dropdown">
          <button className="btn btn-lang" onClick={() => setLangOpen(!langOpen)}>
            <span>{current.label}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="6,9 12,15 18,9" />
            </svg>
          </button>
          {langOpen && (
            <div className="dropdown-menu">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  className={`dropdown-item ${l.id === language ? "active" : ""}`}
                  onClick={() => { setLanguage(l.id); setLangOpen(false); }}
                >
                  <span>{l.label}</span>
                  {versions[l.id] && (
                    <span className="dropdown-version">
                      {versions[l.id].match(/[\d.]+/)?.[0] || "✓"}
                    </span>
                  )}
                  {!versions[l.id] && <span className="dropdown-version missing">Not-found</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <button className="btn btn-run" onClick={onRun} disabled={running}>
          {running ? (
            <>
              <span className="spinner" />
              Running...
            </>
          ) : (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5,3 19,12 5,21" />
              </svg>
              Run
            </>
          )}
        </button>

        <button className="btn btn-visualizer" title="Code Visualizer (coming soon)" onClick={() => alert("🚧 Code Visualizer — Coming Soon!\nThis feature is under development.")}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="22,12 18,12 15,21 9,3 6,12 2,12" />
          </svg>
          Visualizer
        </button>

        <button className="btn btn-theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} title="Toggle theme">
          {theme === "dark" ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>
      </div>

      {langOpen && <div className="dropdown-overlay" onClick={() => setLangOpen(false)} />}
    </header>
  );
}
