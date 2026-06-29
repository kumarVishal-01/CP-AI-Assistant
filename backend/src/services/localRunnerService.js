const { exec, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

async function runLocalCPP(sourceCode, stdin) {
  const tempDir = path.resolve(__dirname, "../../temp");
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  const id = crypto.randomBytes(8).toString("hex");
  const cppFile = path.join(tempDir, `temp_${id}.cpp`);
  const isWindows = process.platform === "win32";
  const exeFile = path.join(tempDir, isWindows ? `temp_${id}.exe` : `temp_${id}`);

  try {
    fs.writeFileSync(cppFile, sourceCode);

    const compilePromise = new Promise((resolve) => {
      exec(`g++ -O3 "${cppFile}" -o "${exeFile}"`, (error, stdout, stderr) => {
        if (error) {
          resolve({ success: false, compile_output: stderr || error.message });
        } else {
          resolve({ success: true });
        }
      });
    });

    const compileResult = await compilePromise;
    if (!compileResult.success) {
      return {
        status: "Compilation Error",
        statusId: 6,
        stdout: "",
        stderr: compileResult.compile_output,
        compile_output: compileResult.compile_output,
        time: 0,
        memory: 0,
      };
    }


    const runPromise = new Promise((resolve) => {
      const startTime = process.hrtime();
      const child = spawn(exeFile);

      let stdoutData = "";
      let stderrData = "";
      let killedDueToTimeout = false;

      const timeoutTimer = setTimeout(() => {
        killedDueToTimeout = true;
        child.kill("SIGKILL");
      }, 3000);

      child.stdout.on("data", (data) => {
        stdoutData += data.toString();
      });

      child.stderr.on("data", (data) => {
        stderrData += data.toString();
      });

      child.on("close", (code) => {
        clearTimeout(timeoutTimer);
        const diffTime = process.hrtime(startTime);
        const durationMs = (diffTime[0] * 1e9 + diffTime[1]) / 1e6;

        if (killedDueToTimeout) {
          resolve({
            status: "Time Limit Exceeded",
            statusId: 5,
            stdout: stdoutData,
            stderr: "Time Limit Exceeded",
            compile_output: "",
            time: durationMs,
            memory: 0,
          });
        } else if (code !== 0) {
          resolve({
            status: "Runtime Error",
            statusId: 11,
            stdout: stdoutData,
            stderr: stderrData || `Process exited with code ${code}`,
            compile_output: "",
            time: durationMs,
            memory: 0,
          });
        } else {
          resolve({
            status: "Accepted",
            statusId: 3,
            stdout: stdoutData,
            stderr: stderrData,
            compile_output: "",
            time: durationMs,
            memory: 0,
          });
        }
      });

      child.on("error", (err) => {
        clearTimeout(timeoutTimer);
        resolve({
          status: "Internal Execution Error",
          statusId: 13,
          stdout: stdoutData,
          stderr: err.message,
          compile_output: "",
          time: 0,
          memory: 0,
        });
      });


      if (stdin) {
        child.stdin.write(stdin);
      }
      child.stdin.end();
    });

    const result = await runPromise;
    return result;
  } finally {

    try {
      if (fs.existsSync(cppFile)) {
        fs.unlinkSync(cppFile);
      }

      await new Promise((resolve) => setTimeout(resolve, 150));
      if (fs.existsSync(exeFile)) {
        fs.unlinkSync(exeFile);
      }
    } catch (cleanupErr) {
      console.warn("Cleanup warning (ignoring):", cleanupErr.message);
    }
  }
}

module.exports = {
  runLocalCPP,
};
