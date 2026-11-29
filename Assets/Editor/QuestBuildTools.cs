// QuestBuildTools.cs
// Purpose: One-click APK builds for the Quest that UPDATE the installed app instead of needing a delete + reinstall.
//          "Build APK" raises the Android version code by one (Quest refuses to install an APK whose version code is not
//          higher or equal), builds the scenes listed in Build Settings to Builds/StrikeFit.apk, and keeps the package name
//          and signing key the same. "Build And Install On Quest" then runs `adb install -r -d`, which replaces the app and
//          keeps its data (player name, scores, settings). It only offers an uninstall if the headset says the signing key
//          differs from the installed one, and asks first, because that wipes the app's data.
// Dependencies: Unity's bundled adb (same one Build And Run uses), a Quest with USB debugging allowed.
// Attach to: nothing (menu: Tools/Quest/...)
// Notes: signing stays on Unity's default debug keystore (~/.android/debug.keystore). Do not delete it between builds, or
//        the headset will see a different signature and ask for an uninstall. Back it up if you build on another computer.

using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using UnityEditor;
using Debug = UnityEngine.Debug;

public static class QuestBuildTools
{
    const string OutputPath = "Builds/StrikeFit.apk";

    [MenuItem("Tools/Quest/Build APK (version +1)")]
    public static void BuildApk() { Build(); }

    [MenuItem("Tools/Quest/Build And Install On Quest (keeps data)")]
    public static void BuildAndInstall()
    {
        if (!Build()) return;
        Install();
    }

    [MenuItem("Tools/Quest/Install Last APK On Quest (keeps data)")]
    public static void InstallLast()
    {
        if (!File.Exists(OutputPath)) { EditorUtility.DisplayDialog("Quest", "No APK yet. Use Build APK first.", "OK"); return; }
        Install();
    }

    static bool Build()
    {
        var scenes = EditorBuildSettings.scenes.Where(s => s.enabled).Select(s => s.path).ToArray();
        if (scenes.Length == 0) { EditorUtility.DisplayDialog("Quest build", "No enabled scenes in Build Settings.", "OK"); return false; }

        if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.Android &&
            !EditorUserBuildSettings.SwitchActiveBuildTarget(BuildTargetGroup.Android, BuildTarget.Android))
        {
            EditorUtility.DisplayDialog("Quest build", "Could not switch the build target to Android.", "OK");
            return false;
        }

        Directory.CreateDirectory(Path.GetDirectoryName(OutputPath));
        int before = PlayerSettings.Android.bundleVersionCode;
        PlayerSettings.Android.bundleVersionCode = before + 1;

        var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
        {
            scenes = scenes,
            locationPathName = OutputPath,
            target = BuildTarget.Android,
            options = BuildOptions.None,
        });

        if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded)
        {
            PlayerSettings.Android.bundleVersionCode = before; // a failed build does not use up a version number
            Debug.LogError("[Quest] Build failed: " + report.summary.result);
            return false;
        }

        AssetDatabase.SaveAssets();
        Debug.Log($"[Quest] Built {OutputPath} (version code {PlayerSettings.Android.bundleVersionCode}, {report.summary.totalSize / (1024 * 1024)} MB).");
        return true;
    }

    static void Install()
    {
        string adb = Path.Combine(BuildPipeline.GetPlaybackEngineDirectory(BuildTarget.Android, BuildOptions.None), "SDK", "platform-tools", "adb");
        if (!File.Exists(adb)) { EditorUtility.DisplayDialog("Quest", "Unity's adb was not found. Install Android Build Support.", "OK"); return; }

        string devices = Run(adb, "devices");
        var lines = devices.Split('\n').Skip(1).Select(l => l.Trim()).Where(l => l.Length > 0).ToArray();
        if (lines.Any(l => l.EndsWith("unauthorized")))
        {
            EditorUtility.DisplayDialog("Quest", "The headset is connected but has not allowed this computer.\nPut the headset on and accept 'Allow USB debugging'.", "OK");
            return;
        }
        if (!lines.Any(l => l.EndsWith("device")))
        {
            EditorUtility.DisplayDialog("Quest", "No headset found. Plug it in, wake it, and allow USB debugging.", "OK");
            return;
        }

        // -r replace the installed app and keep its data, -d allow the same or a lower version code.
        string result = Run(adb, $"install -r -d \"{Path.GetFullPath(OutputPath)}\"");
        if (result.Contains("Success"))
        {
            Debug.Log("[Quest] Updated in place. Player data kept.");
            return;
        }

        if (result.Contains("INSTALL_FAILED_UPDATE_INCOMPATIBLE") || result.Contains("signatures do not match"))
        {
            bool wipe = EditorUtility.DisplayDialog(
                "Quest: different signing key",
                "The app on the headset was signed with a different key, so it cannot be updated in place.\n\n" +
                "Uninstall it and install this build? That deletes the app's saved data on the headset (player name, scores).",
                "Uninstall and install", "Cancel");
            if (!wipe) return;
            Run(adb, $"uninstall {PlayerSettings.GetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.Android)}");
            result = Run(adb, $"install \"{Path.GetFullPath(OutputPath)}\"");
        }

        if (result.Contains("Success")) Debug.Log("[Quest] Installed.");
        else { Debug.LogError("[Quest] Install failed:\n" + result); EditorUtility.DisplayDialog("Quest", "Install failed. See the Console.", "OK"); }
    }

    static string Run(string exe, string args)
    {
        try
        {
            var p = Process.Start(new ProcessStartInfo(exe, args)
            {
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
            });
            string output = p.StandardOutput.ReadToEnd() + p.StandardError.ReadToEnd();
            p.WaitForExit();
            return output;
        }
        catch (Exception e) { return "ERROR " + e.Message; }
    }
}
