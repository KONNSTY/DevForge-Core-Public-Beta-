import { Sandbox } from "@vercel/sandbox";
import { createSqlProgram } from "./sql";

export async function runExercise(snapshotId: string, code: string, language: "python" | "csharp" | "sql") {
  const csharp = language === "csharp";
  const program = language === "sql" ? createSqlProgram(code) : code;
  const sandbox = await Sandbox.create({
    source: { type: "snapshot", snapshotId },
    persistent: false,
    networkPolicy: "deny-all",
    region: "fra1",
    timeout: 30_000,
  });
  try {
    await sandbox.writeFiles([{
      path: csharp ? "/vercel/lab/Program.cs" : "/vercel/lab/main.py",
      content: Buffer.from(program),
    }]);
    // Keep user input out of shell commands. Bound output inside the VM.
    const command = await sandbox.runCommand({
      cmd: "bash",
      cwd: "/vercel/lab",
      args: ["-c", 'set -o pipefail; timeout -k 1 "$@" 2>&1 | head -c 8000', "runner",
        ...(csharp
          ? ["20", "/vercel/dotnet/dotnet", "run", "--no-restore", "--disable-build-servers"]
          : ["5", "/usr/bin/python3", "-I", "main.py"])],
      env: {
        DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: "1",
        DOTNET_CLI_TELEMETRY_OPTOUT: "1",
      },
    });
    const output = (await command.stdout()).trimEnd();
    const success = command.exitCode === 0;
    return {
      success,
      logs: output ? output.split(/\r?\n/).slice(0, 100) : [],
      ...(!success && { error: command.exitCode === 124 ? "Execution timed out." : output || "Execution failed." }),
    };
  } finally {
    await sandbox.stop().catch(() => undefined);
  }
}
