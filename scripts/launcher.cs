using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("VidClip Studio")]
[assembly: AssemblyDescription("Fast, non-AI desktop video clipping software")]
[assembly: AssemblyProduct("VidClip Studio")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        try
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            string electronExe = Path.Combine(baseDir, "node_modules", "electron", "dist", "electron.exe");

            if (!File.Exists(electronExe))
            {
                string setupScript = Path.Combine(baseDir, "scripts", "setup-electron.js");
                if (File.Exists(setupScript))
                {
                    var setup = new ProcessStartInfo("node", "\"" + setupScript + "\"")
                    {
                        WorkingDirectory = baseDir,
                        UseShellExecute = false,
                        CreateNoWindow = false
                    };
                    using (var p = Process.Start(setup))
                    {
                        if (p != null) p.WaitForExit();
                    }
                }
            }

            if (!File.Exists(electronExe))
            {
                MessageBox.Show(
                    "Electron runtime not found.\n\nPlease run \"npm install\" and \"npm run setup:electron\" in:\n" + baseDir,
                    "VidClip Studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return 1;
            }

            string extraArgs = "";
            if (args != null && args.Length > 0)
            {
                foreach (string a in args)
                {
                    extraArgs += " \"" + a.Replace("\"", "\\\"") + "\"";
                }
            }

            var psi = new ProcessStartInfo
            {
                FileName = electronExe,
                Arguments = "\"" + baseDir + "\"" + extraArgs,
                WorkingDirectory = baseDir,
                UseShellExecute = false,
                CreateNoWindow = true
            };

            if (psi.EnvironmentVariables.ContainsKey("ELECTRON_RUN_AS_NODE"))
            {
                psi.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
            }

            Process proc = Process.Start(psi);
            if (proc != null && extraArgs.IndexOf("--smoke-test", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                proc.WaitForExit();
                return proc.ExitCode;
            }
            return 0;
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                "Failed to start VidClip Studio:\n" + ex.Message,
                "VidClip Studio",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
            return 1;
        }
    }
}
