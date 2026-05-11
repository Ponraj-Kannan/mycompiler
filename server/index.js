const express = require("express");
const cors = require("cors");
const { execSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const app = express();
app.use(cors());
app.use(express.json());

const isWin = process.platform === "win32";

// ─── Hardcoded tool paths for Windows ─────────────────────────────────────────
const WIN_PATHS = {
  gcc: "C:\\Program Files\\MinGW\\bin\\gcc.exe",
  gpp: "C:\\Program Files\\MinGW\\bin\\g++.exe",
  // FIX 1: Added both javac and java to WIN_PATHS explicitly
  javac: "C:\\Program Files\\Java\\jdk-18.0.2.1\\bin\\javac.exe",
  java: "C:\\Program Files\\Java\\jdk-18.0.2.1\\bin\\java.exe",
  python: "C:\\Program Files\\Python314\\python.exe",
};

// Extra PATH injected into every child process so MinGW DLLs + JVM DLLs resolve at runtime
const EXTRA_PATH = [
  "C:\\Program Files\\MinGW\\bin",
  // FIX 2: Added javapath so the JVM's dependent DLLs (jvm.dll etc.) are always found
  "C:\\Program Files\\Common Files\\Oracle\\Java\\javapath",
  "C:\\Program Files\\Java\\jdk-18.0.2.1\\bin",
  "C:\\Program Files\\Python314",
].join(";");

function toolPath(key) {
  if (isWin) return WIN_PATHS[key];
  // FIX 3: Handle all keys properly on non-Windows
  const linuxMap = { gpp: "g++", javac: "javac", java: "java", gcc: "gcc", python: "python3" };
  return linuxMap[key] || key;
}

function childEnv() {
  return { ...process.env, PATH: `${EXTRA_PATH};${process.env.PATH || ""}` };
}

// ─── Detect installed language versions ───────────────────────────────────────
// execSync returns stdout. For tools like `java -version` that write ONLY to
// stderr we must merge stderr into the result manually.
function getVersion(bin, args) {
  try {
    const stdout = execSync(`"${bin}" ${args} 2>&1`, {
      timeout: 5000,
      env: childEnv(),
      shell: true,           // shell:true lets 2>&1 work on Windows cmd
    });
    return stdout.toString().trim().split("\n")[0] || null;
  } catch (e) {
    const msg = [
      (e.stdout || "").toString(),
      (e.stderr || "").toString(),
      e.message || "",
    ].filter(Boolean).join("\n").trim();
    return msg.split("\n")[0] || null;
  }
}

app.get("/api/versions", (req, res) => {
  res.json({
    c: getVersion(toolPath("gcc"), "--version"),
    cpp: getVersion(toolPath("gpp"), "--version"),
    java: getVersion(toolPath("java"), "-version"),
    python: getVersion(toolPath("python"), "--version"),
  });
});

// ─── Debug endpoint — hit http://localhost:4000/api/debug-java to diagnose ───
app.get("/api/debug-java", (req, res) => {
  const javaExe = toolPath("java");
  const javacExe = toolPath("javac");
  const results = {};

  // 1. Does the file exist on disk?
  results.java_exe_exists = fs.existsSync(javaExe);
  results.javac_exe_exists = fs.existsSync(javacExe);
  results.java_exe_path = javaExe;
  results.javac_exe_path = javacExe;

  // 2. Try running java -version with 2>&1
  try {
    const out = execSync(`"${javaExe}" -version 2>&1`, {
      timeout: 5000, env: childEnv(), shell: true,
    });
    results.java_version_stdout = out.toString().trim();
    results.java_version_error = null;
  } catch (e) {
    results.java_version_stdout = ((e.stdout || "") + (e.stderr || "")).toString().trim();
    results.java_version_error = e.message;
  }

  // 3. Show the PATH being used
  results.injected_path = EXTRA_PATH;

  res.json(results);
});

// ─── File storage ─────────────────────────────────────────────────────────────
const FILES_DIR = path.join(os.homedir(), ".online-compiler-files");
if (!fs.existsSync(FILES_DIR)) fs.mkdirSync(FILES_DIR, { recursive: true });

app.get("/api/files", (req, res) => {
  try {
    const files = fs.readdirSync(FILES_DIR)
      .filter((f) => !f.startsWith("."))
      .map((name) => {
        const fp = path.join(FILES_DIR, name);
        const stat = fs.statSync(fp);
        return { name, size: stat.size, modified: stat.mtime, content: fs.readFileSync(fp, "utf8") };
      });
    res.json(files);
  } catch { res.json([]); }
});

app.post("/api/files/save", (req, res) => {
  const { name, content } = req.body;
  if (!name) return res.status(400).json({ error: "Name required" });
  const safe = path.basename(name);
  fs.writeFileSync(path.join(FILES_DIR, safe), content || "", "utf8");
  res.json({ success: true, name: safe });
});

app.delete("/api/files/:name", (req, res) => {
  const fp = path.join(FILES_DIR, path.basename(req.params.name));
  if (fs.existsSync(fp)) fs.unlinkSync(fp);
  res.json({ success: true });
});

// ─── Compile synchronously, return { ok, output } ────────────────────────────
function compileSync(bin, args) {
  try {
    execSync(`"${bin}" ${args}`, {
      timeout: 30000,
      stdio: ["pipe", "pipe", "pipe"],
      env: childEnv(),
      shell: false,
    });
    return { ok: true, output: "" };
  } catch (e) {
    const out = [
      (e.stdout || "").toString(),
      (e.stderr || "").toString(),
      e.message || "",
    ].filter(Boolean).join("\n").trim();
    return { ok: false, output: out || "Compilation failed (unknown error)" };
  }
}

// ─── Spawn binary, pipe stdin, collect output, respond ────────────────────────
function runAndRespond(res, executable, args, stdinData, cleanup) {
  let proc;
  try {
    proc = spawn(`"${executable}"`, args, {
      stdio: ["pipe", "pipe", "pipe"],
      env: childEnv(),
      shell: true,
    });
  } catch (e) {
    cleanup();
    return res.json({ error: true, output: `Could not start process: ${e.message}` });
  }

  let stdout = "";
  let stderr = "";
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    try { proc.kill(); } catch { }
  }, 15000);

  proc.stdout.on("data", (d) => { stdout += d.toString(); });
  proc.stderr.on("data", (d) => { stderr += d.toString(); });

  proc.on("close", (exitCode) => {
    clearTimeout(timer);
    cleanup();
    if (timedOut) return res.json({ error: true, output: "⏱ Execution timed out (15 second limit)." });
    const combined = (stdout + (stderr ? "\n" + stderr : "")).trim();
    res.json({ output: combined || "(no output)", error: exitCode !== 0 });
  });

  proc.on("error", (e) => {
    clearTimeout(timer);
    cleanup();
    res.json({ error: true, output: `Process error: ${e.message}` });
  });

  try {
    if (stdinData) proc.stdin.write(stdinData);
    proc.stdin.end();
  } catch { }
}

// ─── /api/run ─────────────────────────────────────────────────────────────────
app.post("/api/run", (req, res) => {
  const { language, code, input } = req.body;

  let tmpDir;
  try {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "oc-"));
  } catch (e) {
    return res.status(500).json({ error: true, output: "Cannot create temp directory: " + e.message });
  }

  const cleanup = () => {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { }
  };

  const stdinData = (input || "").replace(/\r\n/g, "\n");

  // ── C ────────────────────────────────────────────────────────────────────
  if (language === "c") {
    const srcFile = path.join(tmpDir, "main.c");
    const outFile = path.join(tmpDir, "main_c.exe");
    fs.writeFileSync(srcFile, code, "utf8");
    const { ok, output } = compileSync(toolPath("gcc"), `"${srcFile}" -o "${outFile}" -lm`);
    if (!ok) { cleanup(); return res.json({ error: true, output: `Compilation Error:\n${output}` }); }
    return runAndRespond(res, outFile, [], stdinData, cleanup);
  }

  // ── C++ ──────────────────────────────────────────────────────────────────
  if (language === "cpp") {
    const srcFile = path.join(tmpDir, "main.cpp");
    const outFile = path.join(tmpDir, "main_cpp.exe");
    fs.writeFileSync(srcFile, code, "utf8");
    const { ok, output } = compileSync(toolPath("gpp"), `"${srcFile}" -o "${outFile}" -std=c++17`);
    if (!ok) { cleanup(); return res.json({ error: true, output: `Compilation Error:\n${output}` }); }
    return runAndRespond(res, outFile, [], stdinData, cleanup);
  }

  // ── Java ─────────────────────────────────────────────────────────────────
  if (language === "java") {
    const match = code.match(/public\s+class\s+(\w+)/);
    const className = match ? match[1] : "Main";
    const srcFile = path.join(tmpDir, `${className}.java`);
    fs.writeFileSync(srcFile, code, "utf8");

    // FIX 6: Use full quoted paths for both javac and java; pass tmpDir with -d and -cp
    const { ok, output } = compileSync(toolPath("javac"), `"${srcFile}" -d "${tmpDir}"`);
    if (!ok) { cleanup(); return res.json({ error: true, output: `Compilation Error:\n${output}` }); }

    // FIX 7: Wrap tmpDir in quotes so spaces in the path don't break -cp on Windows
    return runAndRespond(res, toolPath("java"), ["-cp", `"${tmpDir}"`, className], stdinData, cleanup);
  }

  // ── Python ───────────────────────────────────────────────────────────────
  if (language === "python") {
    const srcFile = path.join(tmpDir, "main.py");
    fs.writeFileSync(srcFile, code, "utf8");
    return runAndRespond(res, toolPath("python"), [srcFile], stdinData, cleanup);
  }

  cleanup();
  res.status(400).json({ error: true, output: "Unsupported language: " + language });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`\nOnline Compiler backend running at http://localhost:${PORT}`);
  console.log(`    Platform : ${process.platform}`);
  console.log(`    GCC      : ${toolPath("gcc")}`);
  console.log(`    G++      : ${toolPath("gpp")}`);
  console.log(`    Javac    : ${toolPath("javac")}`);
  console.log(`    Java     : ${toolPath("java")}`);
  console.log(`    Python   : ${toolPath("python")}`);
  console.log(`    Files    : ${FILES_DIR}\n`);
});