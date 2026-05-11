import { useState, useEffect, useRef } from "react";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Editor from "./components/Editor";
import SaveDialog from "./components/SaveDialog";
import "./App.css";

const DEFAULT_CODE = {
  c: `#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}\n`,
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n`,
  python: `print("Hello, World!")\n`,
};

const LANG_EXT = { c: ".c", cpp: ".cpp", java: ".java", python: ".py" };
const MAX_FILES_PER_LANG = 10;

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("oc-theme") || "dark");
  const [language, setLanguage] = useState(() => localStorage.getItem("oc-lang") || "c");
  const [code, setCode] = useState(() => {
    const lang = localStorage.getItem("oc-lang") || "c";
    return localStorage.getItem(`oc-code-${lang}`) || DEFAULT_CODE[lang];
  });
  const [output, setOutput] = useState("");
  const [running, setRunning] = useState(false);
  const [files, setFiles] = useState([]);
  const [activeFile, setActiveFile] = useState(null);
  const [versions, setVersions] = useState({});
  const [outputError, setOutputError] = useState(false);
  const [input, setInput] = useState("");
  const [saveDialog, setSaveDialog] = useState(null); // { defaultName, onConfirm }

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("oc-theme", theme);
  }, [theme]);

  useEffect(() => {
    fetch("http://localhost:4000/api/versions")
      .then((r) => r.json())
      .then(setVersions)
      .catch(() => { });
    loadFiles();
  }, []);

  const loadFiles = () => {
    fetch("http://localhost:4000/api/files")
      .then((r) => r.json())
      .then(setFiles)
      .catch(() => setFiles([]));
  };

  const getLangFiles = (allFiles, lang) => {
    const ext = LANG_EXT[lang];
    return allFiles.filter((f) => f.name.endsWith(ext));
  };

  const handleLanguageChange = (lang) => {
    setLanguage(lang);
    localStorage.setItem("oc-lang", lang);
    const saved = localStorage.getItem(`oc-code-${lang}`);
    setCode(saved || DEFAULT_CODE[lang]);
    setActiveFile(null);
    setOutput("");
  };

  const handleCodeChange = (val) => {
    setCode(val);
    localStorage.setItem(`oc-code-${language}`, val);
  };

  // Core save — writes to server with given name
  const doSave = async (name) => {
    try {
      await fetch("http://localhost:4000/api/files/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, content: code }),
      });
      setActiveFile(name);
      await loadFiles();
    } catch (e) {
      alert("Server not running. Start it with:\n  cd server\n  node index.js");
    }
  };

  const handleSave = async () => {
    // If already has a name → just save (Ctrl+S behaviour)
    if (activeFile) {
      await doSave(activeFile);
      return;
    }

    // Check 10-file limit
    const langFiles = getLangFiles(files, language);
    if (langFiles.length >= MAX_FILES_PER_LANG) {
      alert(`You can only have ${MAX_FILES_PER_LANG} ${language.toUpperCase()} files at a time.\nDelete an existing file before saving a new one.`);
      return;
    }

    // Suggest a default name
    const ext = LANG_EXT[language];
    let suggested;
    if (language === "java") {
      const match = code.match(/public\s+class\s+(\w+)/);
      suggested = match ? `${match[1]}.java` : `Main.java`;
    } else {
      // Find next available untitled_N name
      const existingNames = new Set(langFiles.map((f) => f.name));
      suggested = `untitled${ext}`;
      let counter = 1;
      while (existingNames.has(suggested)) {
        suggested = `untitled${counter}${ext}`;
        counter++;
      }
    }

    // Show dialog
    setSaveDialog({
      defaultName: suggested,
      onConfirm: async (name) => {
        setSaveDialog(null);
        // Ensure extension
        if (!name.endsWith(ext)) name = name + ext;
        await doSave(name);
      },
      onCancel: () => setSaveDialog(null),
    });
  };

  const handleRun = async () => {
    setRunning(true);
    setOutput("▶  Executing...");
    setOutputError(false);
    try {
      const res = await fetch("http://localhost:4000/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, code, input }),
      });
      const data = await res.json();
      setOutput(data.output || "(no output)");
      setOutputError(data.error || false);
    } catch (e) {
      setOutput(
        "❌  Cannot connect to the backend server.\n\nTo fix this, open a terminal and run:\n\n  cd server\n  node index.js\n\nThen try running your code again."
      );
      setOutputError(true);
    }
    setRunning(false);
  };

  const handleFileOpen = (file) => {
    setCode(file.content);
    setActiveFile(file.name);
    localStorage.setItem(`oc-code-${language}`, file.content);
  };

  const handleFileDelete = async (name) => {
    await fetch(`http://localhost:4000/api/files/${encodeURIComponent(name)}`, {
      method: "DELETE",
    });
    if (activeFile === name) {
      setActiveFile(null);
      setCode(DEFAULT_CODE[language]);
    }
    loadFiles();
  };

  const handleNewFile = () => {
    const langFiles = getLangFiles(files, language);
    if (langFiles.length >= MAX_FILES_PER_LANG) {
      alert(`You already have ${MAX_FILES_PER_LANG} ${language.toUpperCase()} files.\nDelete one before creating a new file.`);
      return;
    }
    setCode(DEFAULT_CODE[language]);
    setActiveFile(null);
    localStorage.removeItem(`oc-code-${language}`);
  };

  const handleRename = async (oldName, newName) => {
    const ext = LANG_EXT[language];
    if (!newName.endsWith(ext)) newName = newName + ext;
    // Save with new name, delete old
    try {
      await fetch("http://localhost:4000/api/files/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, content: code }),
      });
      if (oldName !== newName) {
        await fetch(`http://localhost:4000/api/files/${encodeURIComponent(oldName)}`, { method: "DELETE" });
      }
      setActiveFile(newName);
      loadFiles();
    } catch (e) { }
  };

  const langFiles = getLangFiles(files, language);

  return (
    <div className="app">
      <Header
        theme={theme}
        setTheme={setTheme}
        language={language}
        setLanguage={handleLanguageChange}
        onSave={handleSave}
        onRun={handleRun}
        running={running}
        versions={versions}
        activeFile={activeFile}
      />
      <div className="workspace">
        <Sidebar
          language={language}
          files={files}
          activeFile={activeFile}
          onFileOpen={handleFileOpen}
          onFileDelete={handleFileDelete}
          onNewFile={handleNewFile}
          onRename={handleRename}
          maxFiles={MAX_FILES_PER_LANG}
        />

        <Editor
          language={language}
          code={code}
          onChange={handleCodeChange}
          output={output}
          outputError={outputError}
          running={running}
          theme={theme}
          input={input}
          onInputChange={setInput}
        />
      </div>
      {saveDialog && (
        <SaveDialog
          defaultName={saveDialog.defaultName}
          onConfirm={saveDialog.onConfirm}
          onCancel={saveDialog.onCancel}
          existingNames={langFiles.map((f) => f.name)}
        />
      )}
    </div>
  );
}
