// SuperpowerHarness.cs
// Purpose: Play-mode checks for the superpowers, the gaze HUD (PlayerViewHud) and the paged result screen, driven over Unity MCP
//          (Editor only). Run("all", dir) in any fight scene:
//            1 the fight starts (EngagementHarness.BeginFight: test player, telemetry redirected);
//            2 HUD: where it sits relative to the gaze looking ahead, then looking 30 degrees up at the monster, then after a 5 degree
//              head jitter (must not move: dead zone); captures from the head;
//            3 a press before the meter is full must do nothing;
//            4 real swings (CombatVerification "sim") until the meter is full: every charge step is logged with its hit;
//            5 the button (ControllerInput.InjectDown: the same debounced path as a real press) spends it; a second press inside the
//              lockout must not; the level's power is then checked against the monster (damage, stagger, guard, HP, timer);
//            6 the fight is won; the result panel's four pages are captured and their texts logged (arrow click and Go()).
//          Status() returns the log, ending with DONE.
// Attach to: nothing (static, Editor only)

using System.Collections;
using System.IO;
using System.Reflection;
using System.Text;
using UnityEditor;
using UnityEngine;
using UnityEngine.UI;

public static class SuperpowerHarness
{
    static IEnumerator job;
    static readonly StringBuilder hapticTimeline = new StringBuilder();
    // every power haptic, as it is called (left hand only: both hands get the same pulse)
    static void OnHaptic(Hand hand, string kind, float amp, bool accepted)
    {
        if (hand != Hand.Left || kind == null) return;
        if (!(kind.Contains("power") || kind.Contains("blast") || kind.Contains("fury") || kind.Contains("strike"))) return;
        string e = kind + (accepted ? "" : " (refused)");
        if (!hapticsSeen.Contains(e)) hapticsSeen.Add(e);
        hapticTimeline.Append($"{Time.time:0.00}s {kind} {amp:0.00}; ");
    }
    static readonly System.Collections.Generic.List<string> hapticsSeen = new System.Collections.Generic.List<string>();
    static readonly StringBuilder log = new StringBuilder();
    static int lastFrame = -1;
    public static string Dir = "Captures/Superpower";
    public static string Status() => (job != null ? "RUNNING t=" + Time.time.ToString("0.0") + "\n" : "IDLE\n") + log;

    public static string Run(string name, string dir = null)
    {
        if (!EditorApplication.isPlaying) return "not playing";
        if (!string.IsNullOrEmpty(dir)) Dir = dir;
        Directory.CreateDirectory(Dir);
        log.Length = 0;
        stack.Clear();
        hapticsSeen.Clear(); hapticTimeline.Length = 0;
        CombatDebugInfo.HapticNoted -= OnHaptic; CombatDebugInfo.HapticNoted += OnHaptic;
        switch (name)
        {
            case "all": job = AllJob(); break;
            case "chase": job = ChaseJob(); break;
            case "facing": job = FacingJob(); break;
            case "hpbar": job = HpBarJob(); break;
            case "edge": job = EdgeJob(); break;
            case "speed": job = SpeedJob(); break;
            case "wall": job = WallJob(); break;
            case "power": job = PowerJob(); break;
            default: return "unknown job " + name;
        }
        EditorApplication.update -= Tick; EditorApplication.update += Tick;
        return "started " + name;
    }

    // One step per frame. A job may `yield return` another IEnumerator (a wait, a sub-step): it runs to its end first.
    static readonly System.Collections.Generic.Stack<IEnumerator> stack = new System.Collections.Generic.Stack<IEnumerator>();

    static void Tick()
    {
        if (job == null || !EditorApplication.isPlaying) { job = null; stack.Clear(); EditorApplication.update -= Tick; return; }
        if (Time.frameCount == lastFrame) return;
        lastFrame = Time.frameCount;
        try
        {
            if (stack.Count == 0) stack.Push(job);
            while (stack.Count > 0)
            {
                var top = stack.Peek();
                if (!top.MoveNext()) { stack.Pop(); continue; }   // finished: resume its parent this same frame
                if (top.Current is IEnumerator nested) { stack.Push(nested); continue; }
                return;                                             // a plain yield: wait one frame
            }
            log.AppendLine("DONE"); job = null; EditorApplication.update -= Tick;
        }
        catch (System.Exception e) { log.AppendLine("EXCEPTION " + e); job = null; stack.Clear(); EditorApplication.update -= Tick; CombatVerification.Stop(); }
    }

    static string Scene => UnityEngine.SceneManagement.SceneManager.GetActiveScene().name;
    static SuperpowerController Sp => SuperpowerController.Instance;

    static void Shot(string name, Vector3? look, float fov = 90f)
    {
        EngagementHarness.Dir = Dir;
        EngagementHarness.Capture(Scene + "_" + name, look, fov);
        log.AppendLine("  capture " + Scene + "_" + name + ".png");
    }

    static IEnumerator Frames(int n) { for (int i = 0; i < n; i++) yield return null; }

    static IEnumerator Seconds(float s) { float t0 = Time.time; while (Time.time - t0 < s) yield return null; }

    // The HUD and the page slides animate on unscaled time (Time.captureDeltaTime steps it too, so wait on it, not the wall clock).
    static IEnumerator RealSeconds(float s) { float t0 = Time.unscaledTime; while (Time.unscaledTime - t0 < s) yield return null; }

    // Where the HUD sits relative to the gaze: degrees below the gaze direction, degrees to the side, and metres away.
    static string HudReport(out float below, out float side)
    {
        below = side = 0f;
        var hud = PlayerViewHud.Instance;
        var head = EngagementHarness.Head();
        if (hud == null || hud.HudTransform == null || head == null) return "no HUD";
        Vector3 d = hud.HudTransform.position - head.position;
        Vector3 local = Quaternion.Inverse(Quaternion.LookRotation(head.forward, Vector3.up)) * d;
        below = Mathf.Atan2(-local.y, local.z) * Mathf.Rad2Deg;
        side = Mathf.Atan2(local.x, local.z) * Mathf.Rad2Deg;
        float pitch = -Mathf.Asin(Mathf.Clamp(head.forward.y, -1f, 1f)) * Mathf.Rad2Deg;
        return $"gaze pitch {-pitch:0.0} deg (up +), HUD {below:0.0} deg below the gaze, {side:0.0} deg to the side, {d.magnitude:0.00} m, visible {hud.Visible}, following {hud.Following}, error {hud.FollowError:0.0} deg, frame dt {Time.deltaTime:0.000}";
    }

    static Transform TrackingSpace()
    {
        var rig = Object.FindAnyObjectByType<OVRCameraRig>();
        return rig != null ? rig.trackingSpace : null;
    }

    static IEnumerator AllJob()
    {
        CombatVerification.ClearLog();
        var b = EngagementHarness.BeginFight(); while (b.MoveNext()) yield return b.Current;
        log.Append(EngagementHarness.Status().Replace("RUNNING", "").Replace("IDLE", ""));
        var sp = Sp;
        if (sp == null) { log.AppendLine("no SuperpowerController"); yield break; }
        var cfg = SuperpowerConfig.Get();
        log.AppendLine($"scene {Scene}: power {SuperpowerController.NameOf(sp.LevelPower)}, button {cfg.button}, charge scale {cfg.ScaleFor(LevelManager.Instance.currentLevel)}");

        // ── 2 HUD placement ──
        var ui = CombatUIController.Instance;
        var hud = PlayerViewHud.Instance;
        log.AppendLine("HUD: " + (hud != null ? "built" : "MISSING") + "; player HP bar under it: " + (hud != null && ui.playerHealthSlider != null && ui.playerHealthSlider.transform.IsChildOf(hud.HudTransform)) +
                       ", enemy HP beside the monster: " + (hud != null && hud.EnemyBarTransform != null && ui.monsterHealthSlider != null && ui.monsterHealthSlider.transform.IsChildOf(hud.EnemyBarTransform)) +
                       ", combo label: " + (ui.comboText != null) + ", old canvas still has the score: " + (ui.scoreText != null && !ui.scoreText.transform.IsChildOf(hud.HudTransform)));
        var ts = TrackingSpace();
        Quaternion ts0 = ts != null ? ts.localRotation : Quaternion.identity;
        int f0 = Time.frameCount; float u0 = Time.unscaledTime, r0 = Time.realtimeSinceStartup, g0 = Time.time;
        yield return RealSeconds(2f);
        log.AppendLine($"  timing over the wait: {Time.frameCount - f0} frames, game {Time.time - g0:0.00} s, unscaled {Time.unscaledTime - u0:0.00} s, wall {Time.realtimeSinceStartup - r0:0.00} s, deltaTime {Time.deltaTime:0.0000}, unscaledDeltaTime {Time.unscaledDeltaTime:0.0000}");
        log.AppendLine("  ahead: " + HudReport(out float b0, out float s0));
        var m = EngagementHarness.Monster;
        Vector3 monsterHead = m != null ? m.transform.position + Vector3.up * 2.2f : Vector3.forward * 3f;
        Shot("hud_ahead", null);
        if (ts != null)
        {
            ts.localRotation = ts0 * Quaternion.Euler(-30f, 0f, 0f);   // look 30 degrees up (at the monster's head)
            yield return RealSeconds(3f);
            log.AppendLine("  looking 30 up: " + HudReport(out float b1, out float s1));
            var head = EngagementHarness.Head();
            Shot("hud_looking_up", head.position + head.forward * 3f);
            Quaternion before = hud.HudTransform.rotation;
            ts.localRotation = ts0 * Quaternion.Euler(-30f, 5f, 0f);    // a small head jitter
            yield return RealSeconds(1.5f);
            log.AppendLine($"  after a 5 deg jitter the HUD turned {Quaternion.Angle(before, hud.HudTransform.rotation):0.0} deg (dead zone {hud.deadZoneDegrees})");
            ts.localRotation = ts0 * Quaternion.Euler(-30f, 25f, 0f);   // a real turn
            yield return RealSeconds(3f);
            log.AppendLine("  after a 25 deg turn: " + HudReport(out float b2, out float s2));
            ts.localRotation = ts0;
            yield return RealSeconds(2f);
        }

        // ── 3 a press before the meter is full ──
        int acts = sp.Meter.Activations;
        ControllerInput.InjectDown(Pad.One, OVRInput.Controller.RTouch);
        yield return Frames(3);
        log.AppendLine($"press with the meter at {sp.Meter.Charge:P0}: activations {acts} -> {sp.Meter.Activations} (expected no change)");

        // ── 4 charge with real swings ──
        CombatVerification.simSeconds = 150f;
        CombatVerification.simKeepMonsterAlive = true;
        CombatVerification.Run("sim");
        float lastCharge = sp.Meter.Charge; int hitsSeen = 0;
        var xp = XPManager.Instance;
        int hitsAtStart = xp.HitsLanded;
        float t0 = Time.time;
        while (!sp.Meter.Ready && Time.time - t0 < 140f)
        {
            if (sp.Meter.Charge != lastCharge)
            {
                hitsSeen++;
                if (hitsSeen <= 4 || sp.Meter.Ready)
                    log.AppendLine($"  hit {xp.HitsLanded - hitsAtStart}: combo {xp.CurrentCombo}, meter {lastCharge:P0} -> {sp.Meter.Charge:P0}, last gain {sp.LastGain:P0} ({sp.LastGainTier})");
                if (hitsSeen == 3) { yield return Frames(2); log.AppendLine($"  HUD under the ring after that hit: '{hud.GainText}'"); Shot("hud_gain", null); }
                lastCharge = sp.Meter.Charge;
            }
            yield return null;
        }
        log.AppendLine($"meter full: {sp.Meter.Ready} after {xp.HitsLanded - hitsAtStart} landed hits ({hitsSeen} charged it) in {Time.time - t0:0} s; ready announced {sp.ReadyCount}; almost-ready ticks {sp.AlmostCount}");
        if (!sp.Meter.Ready) { CombatVerification.Stop(); yield break; }
        yield return Frames(4);
        log.AppendLine($"  ready announced {sp.ReadyCount} time(s), HUD ring says '{ReadText("Value")}', prompt '{ReadText("Prompt")}'");
        Shot("hud_ready", null);

        // ── 5 spend it ──
        var mon = EngagementHarness.Monster;
        var mh = mon.GetComponent<MonsterHealth>();
        var ai = mon.GetComponent<MonsterAI>();
        float hp0 = mh.currentHealth;
        int poweredBefore = sp.PoweredHits;
        bool activatedEvent = false;
        System.Action<SuperpowerController.Power> onAct = p => activatedEvent = true;
        sp.Activated += onAct;
        ControllerInput.InjectDown(Pad.One, OVRInput.Controller.RTouch);
        yield return Frames(3);
        sp.Activated -= onAct;
        log.AppendLine($"A pressed: activated {activatedEvent}, activations {sp.Meter.Activations}, meter {sp.Meter.Charge:P0}, locked {sp.Meter.Locked}");
        ControllerInput.InjectDown(Pad.One, OVRInput.Controller.LTouch);   // X, at once: inside the lockout and the meter is empty
        yield return Frames(3);
        log.AppendLine($"X pressed again at once: activations {sp.Meter.Activations} (expected 1)");

        if (sp.LevelPower == SuperpowerController.Power.PowerStrike)
        {
            log.AppendLine($"  armed {sp.StrikeArmed}, aura {sp.Fx.AuraOn}");
            Shot("power_armed", null);
            float w0 = Time.time;
            HitDetection landed = null;
            System.Action<HitDetection, float, bool> onHit = (h, s, d) => { if (landed == null && sp.PoweredHits > poweredBefore) landed = h; };
            HitDetection.HitLanded += onHit;
            while (landed == null && Time.time - w0 < 30f) yield return null;
            HitDetection.HitLanded -= onHit;
            if (landed != null)
            {
                log.AppendLine($"  powered blow landed: damage {landed.LastDamage:0.0} (x{cfg.strikeDamageMultiplier}), result {landed.LastResult}, monster HP {hp0:0} -> {mh.currentHealth:0}, armed now {sp.StrikeArmed}, rings {sp.Fx.RingsPlayed}, bursts {sp.Fx.BurstsPlayed}");
                Shot("power_impact", mon.transform.position + Vector3.up * 1.3f, 80f);
                float dImpact = FlatDist(mon);
                yield return Seconds(0.6f);
                log.AppendLine($"  impact feel: hit-stops {ai.HitStopCount}, flashes {sp.Fx.FlashesPlayed}, knockbacks {sp.Knockbacks}, moved {sp.LastKnockbackDistance:0.00} m (asked {cfg.strikeKnockback}), distance {dImpact:0.00} -> {FlatDist(mon):0.00} m");
                float s1 = Time.time; bool staggered = false;
                while (Time.time - s1 < 3f && !staggered) { staggered = ai != null && ai.IsStaggered; yield return null; }
                log.AppendLine($"  monster staggered after the blow: {staggered}");
                var nextHit = Time.time; HitDetection after = null;
                System.Action<HitDetection, float, bool> onNext = (h, s, d) => { if (after == null) after = h; };
                HitDetection.HitLanded += onNext;
                while (after == null && Time.time - nextHit < 15f) yield return null;
                HitDetection.HitLanded -= onNext;
                if (after != null) log.AppendLine($"  next normal hit: damage {after.LastDamage:0.0}, powered hits {sp.PoweredHits} (one blow only)");
            }
            else log.AppendLine("  no powered hit landed in 30 s");
        }
        else if (sp.LevelPower == SuperpowerController.Power.ShockwaveBlast)
        {
            float cd0 = mon.SecondsUntilAttackReady;
            float dBlast = FlatDist(mon);
            yield return Seconds(cfg.blastGatherSeconds * 0.5f);
            Shot("power_gather", mon.transform.position + Vector3.up * 1f, 100f);
            yield return Seconds(cfg.blastGatherSeconds * 0.5f + 0.12f);
            Shot("power_blast", mon.transform.position + Vector3.up * 1f, 100f);
            float w0 = Time.time;
            while (sp.BlastsLanded == 0 && Time.time - w0 < 3f) yield return null;
            yield return Seconds(0.6f);
            log.AppendLine($"  wave feel: flashes {sp.Fx.FlashesPlayed}, knockbacks {sp.Knockbacks}, moved {sp.LastKnockbackDistance:0.00} m (asked {cfg.blastKnockback}), distance {dBlast:0.00} -> {FlatDist(mon):0.00} m");
            log.AppendLine($"  blast reached the monster: {sp.BlastsLanded == 1}, dealt {sp.PowerDamage:0.0} ({cfg.blastDamageFraction:P0} of {mh.maxHealth:0} = {mh.maxHealth * cfg.blastDamageFraction:0.0}), next attack in {cd0:0.0} -> {mon.SecondsUntilAttackReady:0.0} s, rings {sp.Fx.RingsPlayed}");
            float s1 = Time.time; bool staggered = false;
            while (Time.time - s1 < 4f && !staggered) { staggered = ai != null && ai.IsStaggered; yield return null; }
            log.AppendLine($"  monster staggered: {staggered}; blast running {sp.BlastRunning}, meter locked {sp.Meter.Locked}");
            yield return Seconds(1f);
            log.AppendLine($"  after the wave: locked {sp.Meter.Locked} (charges again)");
        }
        else if (sp.LevelPower == SuperpowerController.Power.UltimateFury)
        {
            log.AppendLine($"  fury {sp.FuryActive}, {sp.FuryRemaining:0.0} s left, burst allowance x{mon.burstAllowanceScale}");
            float dFury = FlatDist(mon);
            float roar0 = Time.time, staggerAt = -1f; var roarTrace = new StringBuilder();
            while (Time.time - roar0 < 1f)
            {
                if (staggerAt < 0f && ai.IsStaggered) staggerAt = Time.time - roar0;
                if (roarTrace.Length < 600) roarTrace.Append($"{FlatDist(mon):0.00}{(ai.CurrentAttack != null ? "*" + ai.CurrentAttack.name : "")}{(ai.IsStaggered ? "S" : "")} ");
                yield return null;
            }
            log.AppendLine("  roar trace (distance, *attack, S staggered): " + roarTrace);
            log.AppendLine($"  roar: knockbacks {sp.Knockbacks}, distance {dFury:0.00} -> {FlatDist(mon):0.00} m, staggered {(staggerAt >= 0f ? "after " + staggerAt.ToString("0.00") + " s" : "not in the first second")}");
            Shot("power_fury", mon.transform.position + Vector3.up * 1.3f, 90f);
            int ph0 = sp.PoweredHits; float d0 = sp.PowerDamage;
            float w0 = Time.time;
            while (sp.FuryActive && Time.time - w0 < cfg.furySeconds + 2f) yield return null;
            log.AppendLine($"  fury chains {sp.FuryChains} (every {cfg.furyChainEvery}), flashes {sp.Fx.FlashesPlayed}");
            log.AppendLine($"  fury ended after {Time.time - w0 + 1f:0.0} s: powered hits {sp.PoweredHits - ph0}, power damage {sp.PowerDamage - d0:0}, burst allowance back to x{mon.burstAllowanceScale}, meter locked {sp.Meter.Locked}");
        }
        CombatVerification.Stop();
        yield return Frames(5);
        log.AppendLine($"feedback: power sounds played {sp.SoundsPlayed} (last '{sp.LastSoundName}'), power haptics seen [{string.Join(", ", hapticsSeen)}], backend '{CombatDebugInfo.LastHapticBackend}'");

        // ── 6 win, then the result pages ──
        var h = mon.GetComponent<MonsterHealth>();
        if (!h.IsDead) h.TakeDamage(h.maxHealth, mon.transform.position + Vector3.up);
        if (h.IsDead && mon.isAlive) mon.OnDeath();
        float o0 = Time.time; GameObject panel = null;
        while (Time.time - o0 < 20f) { panel = ui.victoryPanel; if (panel != null && panel.activeInHierarchy) break; yield return null; }
        if (panel == null || !panel.activeInHierarchy) { log.AppendLine("no Victory panel"); yield break; }
        yield return Seconds(2.2f);
        log.AppendLine($"Victory panel up; gaze HUD visible {hud.Visible}");
        var rs = panel.GetComponent<ResultScreen>();
        if (rs == null) { log.AppendLine("no ResultScreen"); yield break; }
        var next = panel.transform.Find("ResultBoard/NextPage")?.GetComponent<Button>();
        for (int p = 0; p < rs.PageCount; p++)
        {
            yield return RealSeconds(0.8f);
            log.AppendLine($"page {rs.Page + 1}:");
            log.Append(EngagementHarness.Texts(panel.transform.Find("ResultBoard").gameObject));
            Shot("result_page" + (rs.Page + 1), panel.transform.position, 62f);
            if (p < rs.PageCount - 1)
            {
                if (next != null && next.gameObject.activeInHierarchy) next.onClick.Invoke(); else rs.Go(rs.Page + 1);
                yield return RealSeconds(0.1f);
                // mid-slide frame once, to see the transition
                if (p == 0) Shot("result_slide", panel.transform.position, 62f);
            }
        }
        var prev = panel.transform.Find("ResultBoard/PrevPage")?.GetComponent<Button>();
        log.AppendLine($"on the last page: next arrow shown {next != null && next.gameObject.activeSelf}, back arrow shown {prev != null && prev.gameObject.activeSelf}");
        if (prev != null) { prev.onClick.Invoke(); yield return RealSeconds(0.8f); log.AppendLine($"back arrow -> page {rs.Page + 1}"); }
        rs.Go(-5); yield return RealSeconds(0.8f);
        log.AppendLine($"Go(-5) -> page {rs.Page + 1}, back arrow shown {prev != null && prev.gameObject.activeSelf}");
        log.AppendLine("combat verification log tail: " + Tail(CombatVerification.Status(), 3));
    }

    // ───────────────────────── speed: the chase follows the player's own movement speed ─────────────────────────
    // The player moves the way a player does in the room (the rig moves, so the headset moves): a slow walk away, a fast run away,
    // a fast circle round the monster, and backing away at a steady pace. Attacks are held off so the chase itself is measured.
    // Per scenario: the player's measured speed (PlayerMotion), the monster's speed (mean / peak), how much of the time it ran,
    // seconds it stood still while the player moved away out of reach and it was free to move, the closest it came, the gap at
    // the end and 2 s later, and the gait weight.
    static IEnumerator SpeedJob()
    {
        var b = EngagementHarness.BeginFight(); while (b.MoveNext()) yield return b.Current;
        var mon = EngagementHarness.Monster; var ai = mon.GetComponent<MonsterAI>(); var gait = mon.GetComponent<MonsterGait>();
        var rig = Object.FindAnyObjectByType<OVRCameraRig>();
        // hold attacks so the chase itself is measured: the table-driven monsters (L2, L3) rewrite attackCooldown from a private
        // baseAttackCooldown every think (CinematicCapture holds them the same way)
        float cd = mon.attackCooldown; mon.attackCooldown = 9999f;
        var baseF = typeof(MonsterAI).GetField("baseAttackCooldown", BindingFlags.NonPublic | BindingFlags.Instance);
        object baseCd = baseF != null ? baseF.GetValue(ai) : null;
        if (baseF != null) baseF.SetValue(ai, 9999f);
        log.AppendLine($"SPEED {Scene}: walk {ai.WalkSpeed:0.00} m/s, old fixed run {ai.WalkSpeed * ai.runMultiplier:0.00} m/s, match x{ai.playerSpeedMatch}, cap {ai.maxChaseSpeed} m/s, runs from player {ai.playerRunSpeed} m/s, range {mon.attackRange:0.00} m, matching {(ai.matchPlayerSpeed ? "on" : "OFF")}");
        yield return Settle(ai, mon);
        yield return Scenario("slow walk away 0.5 m/s", rig, ai, mon, gait, 0.5f, 2.0f, false);
        yield return Settle(ai, mon);
        yield return Scenario("run away 2.0 m/s", rig, ai, mon, gait, 2.0f, 3.2f, false);
        yield return Settle(ai, mon);
        yield return Scenario("back away 1.0 m/s", rig, ai, mon, gait, 1.0f, 2.5f, false);
        yield return Settle(ai, mon);
        yield return Scenario("circle round it 1.8 m/s", rig, ai, mon, gait, 1.8f, 7f, true);
        yield return Settle(ai, mon);
        ShotFrom("speed_end", mon.transform.position + mon.transform.right * 3.2f + Vector3.up * 1.2f, mon.transform.position + Vector3.up);
        mon.attackCooldown = cd;
        if (baseF != null) baseF.SetValue(ai, baseCd);
    }

    // Short: every sound and haptic of one charge -> ready -> power -> end, with times. Charged through the real hit handler, no
    // sim swings, attacks held, so nothing else pulses over the ones being checked.
    static IEnumerator PowerJob()
    {
        var b = EngagementHarness.BeginFight(); while (b.MoveNext()) yield return b.Current;
        var sp = Sp; var mon = EngagementHarness.Monster; var ai = mon.GetComponent<MonsterAI>();
        var baseF = typeof(MonsterAI).GetField("baseAttackCooldown", BindingFlags.NonPublic | BindingFlags.Instance);
        mon.attackCooldown = 9999f; if (baseF != null) baseF.SetValue(ai, 9999f);
        yield return WaitIdle(ai, mon);
        var hd = Object.FindAnyObjectByType<HitDetection>();
        var onHit = typeof(SuperpowerController).GetMethod("OnHit", BindingFlags.NonPublic | BindingFlags.Instance);
        // the nudge: a brushed resting weapon says nothing, a weak swing does, a second one straight after does not repeat it
        var slow = typeof(PlayerViewHud).GetMethod("OnTooSlow", BindingFlags.NonPublic | BindingFlags.Instance); var hudN = PlayerViewHud.Instance;
        yield return Seconds(3f);
        slow.Invoke(hudN, new object[] { hd, 0.1f, 1.2f }); yield return Frames(3); string n1 = hudN.GainText;
        slow.Invoke(hudN, new object[] { hd, 0.9f, 1.2f }); yield return Frames(3); string n2 = hudN.GainText;
        // the limit runs on game time (the harness steps it faster than real time): compare the accepted time, not the text
        var atF = typeof(PlayerViewHud).GetField("tooSlowAt", BindingFlags.NonPublic | BindingFlags.Instance);
        float a1 = (float)atF.GetValue(hudN); yield return Seconds(1f); slow.Invoke(hudN, new object[] { hd, 0.9f, 1.2f }); float a2 = (float)atF.GetValue(hudN);
        yield return Seconds(2f); slow.Invoke(hudN, new object[] { hd, 0.9f, 1.2f }); float a3 = (float)atF.GetValue(hudN);
        log.AppendLine($"nudge: contact at 0.1 m/s '{n1}' (expected empty), at 0.9 m/s '{n2}'; again after 1 s ignored {a2 == a1}, after 3 s shown again {a3 > a1}");
        int hits = 0; float s0 = sp.SoundsPlayed;
        while (!sp.Meter.Ready && hits < 60) { onHit.Invoke(sp, new object[] { hd, 7f, false }); hits++; yield return Seconds(0.3f); }
        yield return Seconds(0.5f);
        float t0 = Time.time; Press(); yield return Frames(3);
        if (sp.FuryActive) for (int i = 0; i < 4; i++) { yield return Seconds(1.05f); HitDetection.OutgoingDamage(hd, mon, mon.transform.position + Vector3.up * 1.3f, 30f); }
        if (sp.Running)
        {
            yield return Seconds(sp.BlastRunning ? 0f : 0.5f);
            int before = hapticTimeline.Length; SetPause(true); yield return WatchReal(1.5f);
            log.AppendLine($"paused 1.5 s while the power runs: vibration calls while paused {(hapticTimeline.Length == before ? "none" : "SOME")}");
            SetPause(false); yield return Frames(2);
        }
        if (sp.StrikeArmed) { yield return Seconds(2f); HitDetection.OutgoingDamage(hd, mon, mon.transform.position + Vector3.up * 1.3f, 30f); }
        while (sp.Running && Time.time - t0 < 12f) yield return null;
        yield return Seconds(1f);
        log.AppendLine($"POWER {Scene}: {hits} full hits to ready, almost ticks {sp.AlmostCount}, pressed at {t0:0.00} s, sounds {sp.SoundsPlayed - s0} (last '{sp.LastSoundName}')");
        log.AppendLine("  haptics: " + hapticTimeline);
    }

    // Knockback into the wall behind the monster, traced frame by frame (the Level 2 edge run saw it end past the wall).
    static IEnumerator WallJob()
    {
        var b = EngagementHarness.BeginFight(); while (b.MoveNext()) yield return b.Current;
        var sp = Sp; var mon = EngagementHarness.Monster; var ai = mon.GetComponent<MonsterAI>();
        var rig = Object.FindAnyObjectByType<OVRCameraRig>();
        mon.attackCooldown = 9999f;
        yield return Settle(ai, mon);
        for (int trial = 0; trial < 3; trial++)
        {
            ai.holdActions = true;
            var head = EngagementHarness.Head();
            Vector3 away = mon.transform.position - head.position; away.y = 0f; away.Normalize();
            if (trial > 0) away = Quaternion.Euler(0f, trial == 1 ? 35f : -35f, 0f) * away;   // also at an angle to the wall
            if (!Physics.SphereCast(mon.transform.position + Vector3.up, ai.obstacleRadius, away, out RaycastHit wall, 30f, ai.obstacleLayers, QueryTriggerInteraction.Ignore))
            { log.AppendLine($"trial {trial}: no wall"); continue; }
            float shift = wall.distance - 0.25f;
            // put the monster 0.25 m from the wall, the player behind it on the same line
            Vector3 monPos = mon.transform.position + away * shift;
            Vector3 headWant = monPos - away * 1.6f; headWant.y = head.position.y;
            rig.transform.position += headWant - head.position; mon.transform.position = monPos;
            yield return Frames(3);
            log.AppendLine($"trial {trial}: wall '{wall.collider.name}' ({wall.collider.GetType().Name}, layer {LayerMask.LayerToName(wall.collider.gameObject.layer)}), normal {wall.normal}, push dir {away}, angle to normal {Vector3.Angle(-away, new Vector3(wall.normal.x, 0f, wall.normal.z)):0} deg");
            Vector3 start = mon.transform.position;
            yield return Knock(sp, mon, 1.2f, 0f);
            var sb = new StringBuilder("   per frame (moved m, blocked by): ");
            for (int f = 0; f < 14; f++)
            {
                yield return null;
                Vector3 dd = mon.transform.position - start; dd.y = 0f;
                sb.Append($"{dd.magnitude:0.00}/{(ai.ChaseBlockedBy != null ? ai.ChaseBlockedBy.name : "-")} ");
            }
            log.AppendLine(sb.ToString());
            // which side of the wall is it on now? cast from the player toward the monster's chest
            Vector3 chest = mon.transform.position + Vector3.up;
            bool wallBetween = Physics.Linecast(head.position, chest, out RaycastHit lh, ai.obstacleLayers, QueryTriggerInteraction.Ignore) && lh.collider == wall.collider;
            Vector3 toWall = wall.point - start; toWall.y = 0f;
            Vector3 n = new Vector3(wall.normal.x, 0f, wall.normal.z).normalized;
            float depthBefore = Vector3.Dot(start - wall.point, n), depthAfter = Vector3.Dot(mon.transform.position - wall.point, n);
            log.AppendLine($"   moved {sp.LastKnockbackDistance:0.00} m; monster centre in front of the wall plane: before {depthBefore:0.00} m, after {depthAfter:0.00} m (negative = through); wall between player and monster now: {wallBetween}");
            ai.holdActions = false;
            yield return Settle(ai, mon);
        }
    }

    static IEnumerator Settle(MonsterAI ai, MonsterController mon)
    {
        var head = EngagementHarness.Head();
        float t0 = Time.time;
        while (Time.time - t0 < 10f)
        {
            Vector3 d = head.position - mon.transform.position; d.y = 0f;
            if (d.magnitude <= mon.attackRange + 0.15f && ai.LocomotionSpeed < 0.05f && Time.time - t0 > 1.5f) break;
            yield return null;
        }
        yield return Seconds(0.5f);
    }

    // The direction with the most room (back, left, right, front) from the head, on the obstacle layers.
    static Vector3 Roomiest(Vector3 from, MonsterController mon, MonsterAI ai, out float room)
    {
        Vector3 back = from - mon.transform.position; back.y = 0f; back.Normalize();
        Vector3 side = Vector3.Cross(Vector3.up, back);
        Vector3 best = back; room = 0f;
        foreach (var d in new[] { back, side, -side, (back + side).normalized, (back - side).normalized })
        {
            float r = Physics.SphereCast(from, 0.3f, d, out RaycastHit h, 12f, ai.obstacleLayers, QueryTriggerInteraction.Ignore) ? h.distance : 12f;
            if (r > room + 0.3f || d == back && r > 4f) { room = r; best = d; if (d == back && r > 4f) break; }
        }
        return best;
    }

    static IEnumerator Scenario(string label, OVRCameraRig rig, MonsterAI ai, MonsterController mon, MonsterGait gait, float speed, float metres, bool circle)
    {
        var head = EngagementHarness.Head();
        Vector3 start = head.position;
        Vector3 dir = Roomiest(start, mon, ai, out float room);
        if (!circle) metres = Mathf.Min(metres, room - 0.8f);
        float moveTime = metres / speed;
        float t0 = Time.time, pSum = 0f, mSum = 0f, mMax = 0f, runT = 0f, idleT = 0f, minD = 99f, n = 0f;
        var reasons = new System.Collections.Generic.Dictionary<string, float>();
        Vector3 centre = mon.transform.position; float ang = 0f; float radius = 0f;
        if (circle) { Vector3 r0 = head.position - centre; r0.y = 0f; radius = Mathf.Max(2.4f, r0.magnitude); ang = Mathf.Atan2(r0.z, r0.x); }
        while (Time.time - t0 < moveTime)
        {
            float dt = Time.deltaTime;
            if (circle)
            {
                ang += speed / radius * dt;
                Vector3 want = centre + new Vector3(Mathf.Cos(ang), 0f, Mathf.Sin(ang)) * radius;
                Vector3 step = want - head.position; step.y = 0f;
                rig.transform.position += step;
                // keep facing the monster while circling (turn the body about the head)
                Vector3 look = mon.transform.position - head.position; look.y = 0f;
                Vector3 hf = head.forward; hf.y = 0f;
                if (look.sqrMagnitude > 1e-4f && hf.sqrMagnitude > 1e-4f) rig.transform.RotateAround(head.position, Vector3.up, Vector3.SignedAngle(hf, look, Vector3.up));
            }
            else rig.transform.position += dir * speed * dt;
            Vector3 d = head.position - mon.transform.position; d.y = 0f;
            minD = Mathf.Min(minD, d.magnitude);
            if (Time.time - t0 > 0.6f)   // after the player's speed has had time to register
            {
                n++; pSum += PlayerMotion.Speed; mSum += ai.LocomotionSpeed; mMax = Mathf.Max(mMax, ai.LocomotionSpeed);
                if (ai.LocomotionRunning) runT += dt;
                bool free = !ai.IsBusy && !ai.holdActions && !mon.isAttacking && !ai.IsStaggered && !ai.IsDefending;
                if (free && d.magnitude > mon.attackRange + 0.3f && ai.LocomotionSpeed < 0.05f) idleT += dt;
                if (d.magnitude > mon.attackRange + 0.3f && ai.LocomotionSpeed < 0.05f)
                {
                    string why = ai.CurrentAttack != null ? "attack '" + ai.CurrentAttack.name + "'" : mon.isAttacking ? "attacking" : ai.IsStaggered ? "staggered" : ai.IsDefending ? "guarding" :
                                 ai.holdActions ? "holdActions" : ai.IsBusy ? "busy" : ai.ChaseBlockedBy != null ? "blocked by " + ai.ChaseBlockedBy.name :
                                 ai.ChaseFacingError > ai.maxWalkAngle ? "turning first" : !ai.IsChasing ? "not chasing" : "slow";
                    reasons[why] = (reasons.TryGetValue(why, out float rt) ? rt : 0f) + dt;
                }
            }
            yield return null;
        }
        Vector3 e = head.position - mon.transform.position; e.y = 0f;
        float gapEnd = e.magnitude;
        float g0 = Time.time, gw = 0f;
        while (Time.time - g0 < 2f) { Vector3 d = head.position - mon.transform.position; d.y = 0f; minD = Mathf.Min(minD, d.magnitude); if (gait != null) gw = Mathf.Max(gw, gait.Weight); yield return null; }
        Vector3 f = head.position - mon.transform.position; f.y = 0f;
        log.AppendLine($"  [{label}] {(circle ? $"radius {radius:0.0} m" : $"{metres:0.0} m (room {room:0.0} m)")} in {moveTime:0.0} s: player measured {(n > 0 ? pSum / n : 0f):0.00} m/s (peak {PlayerMotion.PeakSpeed:0.00}); monster mean {(n > 0 ? mSum / n : 0f):0.00} m/s, peak {mMax:0.00} m/s, ran {runT:0.0} s of {moveTime - 0.6f:0.0} s, idle while free and out of reach {idleT:0.00} s; closest {minD:0.00} m; gap at the end {gapEnd:0.00} m, 2 s later {f.magnitude:0.00} m (reach {mon.attackRange:0.00}); gait weight {gw:0.00}");
        if (reasons.Count > 0)
        {
            var rs = new StringBuilder("    still while out of reach: ");
            foreach (var kv in reasons) rs.Append(kv.Key).Append(' ').Append(kv.Value.ToString("0.00")).Append(" s; ");
            log.AppendLine(rs.ToString());
        }
        PlayerMotion.Restart();
    }

    // ───────────────────────── edge: the rules around the power, each checked on purpose ─────────────────────────
    // a press with a full meter while paused; pause during the power (Fury clock, Blast gather, Strike armed); a knockback paused
    // in its hit-stop; a stagger requested during a monster attack (must wait for the attack to end); a raised guard broken by the
    // power; a knockback into a wall; power hits never charge the meter; Level 3: dense real swings in Fury (chain shocks), the
    // burst limit raised by Fury, and the phase-shift resistance still applying under Fury. A frame monitor counts every frame
    // where the monster is staggered while an attack is running (must stay 0).
    static MonsterAI watchAi; static int staggerDuringAttack, watchFrames; static string watchStep = "", firstOverlap = "";
    static IEnumerator Watch(float s)
    {
        float t0 = Time.time;
        while (Time.time - t0 < s) { Sample(); yield return null; }
    }
    static IEnumerator WatchReal(float s)
    {
        float t0 = Time.unscaledTime;
        while (Time.unscaledTime - t0 < s) { Sample(); yield return null; }
    }
    static void Sample()
    {
        if (watchAi == null) return;
        watchFrames++;
        if (watchAi.IsStaggered && watchAi.CurrentAttack != null)
        {
            staggerDuringAttack++;
            if (firstOverlap.Length == 0)
            {
                var d = watchAi.GetComponent<MonsterDefense>(); var ph = watchAi.GetComponent<BossPhaseController>();
                firstOverlap = $"step '{watchStep}', attack '{watchAi.CurrentAttack.name}', defense staggered {(d != null && d.IsStaggered)}, flinch {(d != null && d.InFlinch)}, guard breaks {(d != null ? d.GuardBreaks : 0)}, phase shift {(ph != null && ph.InPhaseShift)}, fury {(Sp != null && Sp.FuryActive)}, t {Time.time:0.00}";
            }
        }
    }

    static IEnumerator WaitIdle(MonsterAI ai, MonsterController mon, float max = 10f)
    {
        float t0 = Time.time;
        while (Time.time - t0 < max && (ai.IsBusy || mon.isAttacking || ai.IsStaggered || ai.IsDefending || ai.CurrentAttack != null)) { Sample(); yield return null; }
    }

    static void Press(bool right = true) => ControllerInput.InjectDown(Pad.One, right ? OVRInput.Controller.RTouch : OVRInput.Controller.LTouch);

    static void SetPause(bool on)
    {
        var pm = PauseMenu.Instance;
        if (pm != null) { if (on) pm.Pause("harness"); else pm.Resume("harness"); return; }
        typeof(GamePause).GetMethod("Set", BindingFlags.NonPublic | BindingFlags.Static).Invoke(null, new object[] { on });
        Time.timeScale = on ? 0f : 1f;
    }

    static IEnumerator Knock(SuperpowerController sp, MonsterController mon, float metres, float delay)
    {
        var m = typeof(SuperpowerController).GetMethod("Knockback", BindingFlags.NonPublic | BindingFlags.Instance);
        sp.StartCoroutine((IEnumerator)m.Invoke(sp, new object[] { mon, metres, delay }));
        yield break;
    }

    static IEnumerator EdgeJob()
    {
        CombatVerification.ClearLog();
        var b = EngagementHarness.BeginFight(); while (b.MoveNext()) yield return b.Current;
        var sp = Sp; var cfg = SuperpowerConfig.Get();
        var mon = EngagementHarness.Monster; var ai = mon.GetComponent<MonsterAI>(); var def = mon.GetComponent<MonsterDefense>();
        var hp = mon.GetComponent<MonsterHealth>();
        var rig = Object.FindAnyObjectByType<OVRCameraRig>();
        watchAi = ai; staggerDuringAttack = 0; watchFrames = 0; watchStep = "1 pause+press"; firstOverlap = "";
        var power = sp.LevelPower;
        log.AppendLine($"EDGE {Scene}: {SuperpowerController.NameOf(power)}, pause menu {(PauseMenu.Instance != null ? "present" : "MISSING (flag fallback)")}");
        mon.attackCooldown = Mathf.Max(mon.attackCooldown, 0.5f);

        // ── 1 a full meter while paused: the button must do nothing; after the resume it works ──
        yield return WaitIdle(ai, mon);
        sp.Meter.Force(1f); yield return Frames(2);
        SetPause(true); yield return WatchReal(0.3f);
        int a0 = sp.Meter.Activations;
        Press(); yield return WatchReal(0.3f); Press(false); yield return WatchReal(0.3f);
        log.AppendLine($"[pause+press] paused {GamePause.IsPaused}, timeScale {Time.timeScale}, activations {a0} -> {sp.Meter.Activations} (expected no change), meter {sp.Meter.Charge:P0} (still full)");
        SetPause(false); yield return Frames(3);

        watchStep = "2 pause during the power";
        // ── 2 pause during the power ──
        if (power == SuperpowerController.Power.UltimateFury)
        {
            Press(); yield return Frames(3);
            yield return Watch(2f);
            float before = sp.FuryRemaining;
            SetPause(true); yield return WatchReal(3f);
            float during = sp.FuryRemaining;
            SetPause(false); yield return Watch(1f);
            log.AppendLine($"[pause in Fury] remaining {before:0.00} s -> after 3 s paused {during:0.00} s (expected the same) -> 1 s after resume {sp.FuryRemaining:0.00} s; fury still on {sp.FuryActive}");
            float w = Time.time; while (sp.FuryActive && Time.time - w < 10f) { Sample(); yield return null; }
            log.AppendLine($"  fury ended {Time.time - w:0.0} s later (game time), meter locked {sp.Meter.Locked}, charge {sp.Meter.Charge:P0} (power hits never charge)");
        }
        else if (power == SuperpowerController.Power.ShockwaveBlast)
        {
            int landed0 = sp.BlastsLanded; float hp0 = hp.currentHealth;
            Press(); yield return Frames(2);   // the gather has started
            SetPause(true); yield return WatchReal(2f);
            log.AppendLine($"[pause in the Blast gather] after 2 s paused: blasts landed {sp.BlastsLanded - landed0} (expected 0), running {sp.BlastRunning}, HP {hp0:0} -> {hp.currentHealth:0}");
            SetPause(false);
            float w = Time.time; while (sp.BlastsLanded == landed0 && Time.time - w < 3f) { Sample(); yield return null; }
            log.AppendLine($"  after the resume it landed {Time.time - w:0.00} s later: {sp.BlastsLanded - landed0} blast, HP -> {hp.currentHealth:0}");
            yield return Watch(1.5f);
        }
        else
        {
            Press(); yield return Frames(3);
            SetPause(true); yield return WatchReal(2f);
            log.AppendLine($"[pause while armed] armed {sp.StrikeArmed} after 2 s paused (expected still armed), aura {sp.Fx.AuraOn}");
            SetPause(false); yield return Frames(3);
            // spend it with real swings
            CombatVerification.simSeconds = 20f; CombatVerification.simKeepMonsterAlive = true; CombatVerification.swingInterval = 0.6f;
            int ph0 = sp.PoweredHits; float chargeAfter = -1f;
            System.Action<HitDetection, float, bool> onHit = (h, s, d) => { if (chargeAfter < 0f && sp.PoweredHits > ph0) chargeAfter = sp.Meter.Charge; };
            HitDetection.HitLanded += onHit;
            CombatVerification.Run("sim");
            float w = Time.time; while (sp.StrikeArmed && Time.time - w < 20f) { Sample(); yield return null; }
            HitDetection.HitLanded -= onHit;
            CombatVerification.Stop();
            log.AppendLine($"  armed blow landed after the pause: {!sp.StrikeArmed}, meter right after the powered hit {chargeAfter:P0} (expected 0)");
            yield return Watch(2f);
        }

        watchStep = "3 knockback paused inside its hit-stop";
        // ── 3 knockback paused inside its hit-stop (the bug fixed on 23 Dec: it used to stop at once) ──
        yield return WaitIdle(ai, mon);
        ai.holdActions = true;
        Vector3 p0 = mon.transform.position;
        yield return Knock(sp, mon, 0.6f, 0.05f);
        SetPause(true); yield return WatchReal(1f);
        Vector3 pPaused = mon.transform.position;
        SetPause(false); yield return Watch(0.8f);
        Vector3 d0 = pPaused - p0, d1 = mon.transform.position - p0; d0.y = d1.y = 0f;
        log.AppendLine($"[knockback paused in its hit-stop] moved while paused {d0.magnitude:0.00} m, after the resume {d1.magnitude:0.00} m (asked 0.6, open floor), recorded {sp.LastKnockbackDistance:0.00} m");
        ai.holdActions = false;

        watchStep = "4 a raised guard broken by the power";
        // ── 4 a raised guard broken by the power ──
        yield return WaitIdle(ai, mon);
        int breaks0 = def != null ? def.GuardBreaks : 0;
        bool up = ai.BeginGuard(3f, false, "Defend", Color.cyan, 0.1f);
        yield return Frames(3);
        log.AppendLine($"[guard] raised for the test: {up}, defending {ai.IsDefending}");
        if (power == SuperpowerController.Power.PowerStrike)
        {
            sp.Meter.Force(1f); yield return Frames(2); Press(); yield return Frames(3);
            var hd = Object.FindAnyObjectByType<HitDetection>();
            Vector3 chest = mon.transform.position + Vector3.up * 1.3f;
            float dmg = HitDetection.OutgoingDamage(hd, mon, chest, 30f);   // the real hook HitDetection calls on contact
            yield return Frames(2);
            log.AppendLine($"  Power Strike into the guard: damage 30 -> {dmg:0.0}, guard breaks {breaks0} -> {def.GuardBreaks}, defending {ai.IsDefending}, staggered {ai.IsStaggered}");
        }
        else
        {
            sp.Meter.Force(1f); yield return Frames(2); Press();
            float w = Time.time; while (Time.time - w < 2f && ai.IsDefending) { Sample(); yield return null; }
            log.AppendLine($"  {SuperpowerController.NameOf(power)} into the guard: guard breaks {breaks0} -> {(def != null ? def.GuardBreaks : 0)}, defending {ai.IsDefending}, staggered {ai.IsStaggered}" +
                           (power == SuperpowerController.Power.UltimateFury ? " (the roar stagger drops the guard)" : ""));
            if (power == SuperpowerController.Power.UltimateFury) { float w2 = Time.time; while (sp.FuryActive && Time.time - w2 < 10f) { Sample(); yield return null; } }
            else yield return Watch(1.5f);
        }

        watchStep = "5 a stagger requested during a monster a";
        // ── 5 a stagger requested during a monster attack waits for the attack to end ──
        yield return WaitIdle(ai, mon, 12f);
        yield return Watch(Mathf.Max(0f, mon.SecondsUntilAttackReady) + 0.2f);
        int sda0 = staggerDuringAttack;
        bool forced = ai.DebugForceAttack(0);
        float wA = Time.time; while (ai.CurrentAttack == null && Time.time - wA < 3f) { Sample(); yield return null; }
        string atk = ai.CurrentAttack != null ? ai.CurrentAttack.name : "none";
        float attackStart = Time.time, attackEnd = -1f, staggerAt = -1f;
        var req = typeof(SuperpowerController).GetMethod("RequestStagger", BindingFlags.NonPublic | BindingFlags.Instance);
        req.Invoke(sp, new object[] { ai, 1.0f });   // what every power does on impact
        float wS = Time.time;
        while (Time.time - wS < 8f && staggerAt < 0f)
        {
            Sample();
            if (attackEnd < 0f && ai.CurrentAttack == null) attackEnd = Time.time;
            if (ai.IsStaggered) staggerAt = Time.time;
            yield return null;
        }
        log.AppendLine($"[stagger during an attack] forced '{atk}' ({forced}); stagger requested at once; attack ended {(attackEnd >= 0f ? (attackEnd - attackStart).ToString("0.00") + " s" : "?")} after, stagger began {(staggerAt >= 0f ? (staggerAt - attackStart).ToString("0.00") + " s" : "never")} after; frames staggered while attacking in this check {staggerDuringAttack - sda0}");
        yield return Watch(1.5f);

        // ── 5b Level 3 chains: a stagger requested in the gap between two chained attacks ends the chain (no attack while staggered)
        if (ai.chainChanceByPhase.sqrMagnitude > 0f)
        {
            watchStep = "5b chain gap";
            yield return WaitIdle(ai, mon, 12f);
            yield return Settle(ai, mon);
            Vector3 chain0 = ai.chainChanceByPhase; ai.chainChanceByPhase = Vector3.one;   // every attack chains, for this check only
            int chained0 = ai.ChainedAttacks, over0 = staggerDuringAttack;
            yield return Watch(Mathf.Max(0f, mon.SecondsUntilAttackReady) + 0.2f);
            bool f2 = ai.DebugForceAttack(0);
            float c0 = Time.time; bool sawAttack = false, inGap = false;
            while (Time.time - c0 < 6f)
            {
                Sample();
                if (ai.CurrentAttack != null) sawAttack = true;
                if (sawAttack && ai.CurrentAttack == null && ai.IsBusy && !ai.IsStaggered) { inGap = true; break; }   // the gap
                yield return null;
            }
            int chainedAtGap = ai.ChainedAttacks;
            if (inGap) req.Invoke(sp, new object[] { ai, 1.0f });
            bool stg = false; float g0 = Time.time;
            while (Time.time - g0 < 3f) { Sample(); stg |= ai.IsStaggered; yield return null; }
            ai.chainChanceByPhase = chain0;
            log.AppendLine($"[chain gap] forced attack {f2}, reached the gap between links {inGap} (links before it {chainedAtGap - chained0}), stagger began {stg}, chained links started after the stagger {ai.ChainedAttacks - chainedAtGap}, frames attacking while staggered {staggerDuringAttack - over0} (expected 0)");
            yield return Watch(1.5f);
        }

        watchStep = "6 walls stop the knockback";
        // ── 6 walls stop the knockback ──
        yield return WaitIdle(ai, mon);
        ai.holdActions = true;
        var head = EngagementHarness.Head();
        Vector3 away = mon.transform.position - head.position; away.y = 0f; away.Normalize();
        if (Physics.SphereCast(mon.transform.position + Vector3.up, ai.obstacleRadius, away, out RaycastHit wall, 30f, ai.obstacleLayers, QueryTriggerInteraction.Ignore))
        {
            float shift = wall.distance - 0.25f;
            rig.transform.position += away * shift; mon.transform.position += away * shift;
            yield return Frames(3);
            Physics.SphereCast(mon.transform.position + Vector3.up, ai.obstacleRadius, away, out RaycastHit w0, 5f, ai.obstacleLayers, QueryTriggerInteraction.Ignore);
            yield return Knock(sp, mon, 1.2f, 0f);
            yield return Watch(0.6f);
            bool clear = Physics.SphereCast(mon.transform.position + Vector3.up, ai.obstacleRadius * 0.9f, away, out RaycastHit w1, 5f, ai.obstacleLayers, QueryTriggerInteraction.Ignore);
            log.AppendLine($"[wall] '{wall.collider.name}': gap before {w0.distance:0.00} m, knockback asked 1.2 m, moved {sp.LastKnockbackDistance:0.00} m, gap after {(clear ? w1.distance.ToString("0.00") : "none (inside?)")} m");
            rig.transform.position -= away * shift; mon.transform.position -= away * shift;
        }
        else log.AppendLine("[wall] no wall behind the monster within 30 m");
        ai.holdActions = false;

        watchStep = "7 Level 3: dense real swings in Fury";
        // ── 7 Level 3: dense real swings in Fury, burst limit, phase resistance ──
        if (power == SuperpowerController.Power.UltimateFury)
        {
            yield return WaitIdle(ai, mon);
            yield return Settle(ai, mon);
            var phases = mon.GetComponent<BossPhaseController>();
            int burst0 = mon.BurstLimitedHits, ph0 = sp.PoweredHits, ch0 = sp.FuryChains; float pd0 = sp.PowerDamage, cdFury = mon.attackCooldown;
            sp.Meter.Force(1f); yield return Frames(2); Press(); yield return Frames(2);
            CombatVerification.simSeconds = 9f; CombatVerification.simKeepMonsterAlive = true; CombatVerification.swingInterval = 0.45f;
            bool noAtk = CombatVerification.simNoAttacks, forceAll = CombatVerification.simForceAllAttacks;
            CombatVerification.simNoAttacks = true;   // the sim otherwise forces every attack in the table (its ranged tests pause the swings)
            CombatVerification.Run("sim");
            float w = Time.time; while (sp.FuryActive && Time.time - w < 10f) { Sample(); yield return null; }
            CombatVerification.Stop();
            CombatVerification.simNoAttacks = noAtk; CombatVerification.simForceAllAttacks = forceAll;
            mon.attackCooldown = Mathf.Max(0.5f, cdFury);
            log.AppendLine($"[fury, a swing every 0.45 s] powered hits {sp.PoweredHits - ph0}, chain shocks {sp.FuryChains - ch0} (every {cfg.furyChainEvery}), power damage {sp.PowerDamage - pd0:0}, burst-limited hits {mon.BurstLimitedHits - burst0}");

            // deterministic burst check: 8 Fury hits of base 40 (x1.75 = 70) in 3.5 s, with and without the raised allowance
            yield return WaitIdle(ai, mon);
            var hd = Object.FindAnyObjectByType<HitDetection>();
            float[] totals = new float[2]; int[] limitedN = new int[2];
            for (int pass = 0; pass < 2; pass++)
            {
                yield return Watch(4.5f);   // empty the 4 s burst window
                hp.currentHealth = hp.maxHealth * 0.95f;
                sp.Meter.Force(1f); yield return Frames(2); Press(); yield return Frames(2);
                if (pass == 1) mon.burstAllowanceScale = 1f;   // what Level 3 did before Fury raised it
                int bl0 = mon.BurstLimitedHits, chains0 = sp.FuryChains; float tot = 0f;
                for (int i = 0; i < 8; i++)
                {
                    float dmg = HitDetection.OutgoingDamage(hd, mon, mon.transform.position + Vector3.up * 1.3f, 40f);
                    mon.OnTakeDamage(dmg, mon.transform.position + Vector3.up * 1.3f, 5f, false);
                    tot += mon.LastDamageTaken;
                    yield return Watch(0.45f);
                }
                totals[pass] = tot; limitedN[pass] = mon.BurstLimitedHits - bl0;
                log.AppendLine($"  burst pass {pass}: chain shocks on 8 Fury hits {sp.FuryChains - chains0} (expected 2: hits 4 and 8)");
                float wf = Time.time; while (sp.FuryActive && Time.time - wf < 10f) { Sample(); yield return null; }
            }
            float allowedBase = mon.maxDamagePerSecondFraction * hp.maxHealth * mon.burstWindow;
            log.AppendLine($"[burst limit] 8 Fury hits of 40 x{cfg.furyDamageMultiplier} = 70 each (560) in 3.6 s: with Fury's allowance x{cfg.furyBurstAllowance} dealt {totals[0]:0} ({limitedN[0]} limited); with the normal limit dealt {totals[1]:0} ({limitedN[1]} limited); window allows {allowedBase:0} normally, {allowedBase * cfg.furyBurstAllowance:0} in Fury");

            // phase-shift resistance under Fury
            if (phases != null)
            {
                yield return WaitIdle(ai, mon);
                yield return Watch(4.5f);
                sp.Meter.Force(1f); yield return Frames(2); Press(); yield return Frames(2);
                float thr = 0.66f;
                hp.currentHealth = hp.maxHealth * (thr + 0.004f);
                mon.OnTakeDamage(hp.maxHealth * 0.01f, mon.transform.position + Vector3.up, 5f, false);
                yield return Frames(3);
                float dmg = HitDetection.OutgoingDamage(hd, mon, mon.transform.position + Vector3.up * 1.3f, 40f);
                mon.OnTakeDamage(dmg, mon.transform.position + Vector3.up * 1.3f, 5f, false);
                log.AppendLine($"[phase shift under Fury] in phase shift {phases.InPhaseShift}, Fury hit 40 -> {dmg:0} -> dealt {mon.LastDamageTaken:0.0} (phase-shift x{phases.phaseShiftDamageMultiplier}: expected {dmg * phases.phaseShiftDamageMultiplier:0.0})");
                float wf = Time.time; while ((sp.FuryActive || phases.InPhaseShift) && Time.time - wf < 12f) { Sample(); yield return null; }
            }
        }

        log.AppendLine($"[monitor] {watchFrames} frames watched, frames where the monster was staggered while an attack ran: {staggerDuringAttack} (expected 0)" + (firstOverlap.Length > 0 ? "; first: " + firstOverlap : ""));
        CombatVerification.swingInterval = 1.3f;
        watchAi = null;
    }

    static float FlatDist(MonsterController m)
    {
        var head = EngagementHarness.Head();
        if (m == null || head == null) return -1f;
        Vector3 d = m.transform.position - head.position; d.y = 0f; return d.magnitude;
    }

    static string ReadText(string child)
    {
        var hud = PlayerViewHud.Instance;
        var t = hud != null && hud.HudTransform != null ? hud.HudTransform.Find("PowerMeter/" + child) : null;
        var txt = t != null ? t.GetComponent<Text>() : null;
        return txt != null ? txt.text : "?";
    }


    // ───────────────────────── chase: the monster follows the player around the arena ─────────────────────────
    // The player walks (the rig moves, as walking in the room moves the head): straight back, a side step, then away during an
    // attack. Logged every 0.25 s: distance, speed, run / walk, the angle between the monster's facing and the way it moves, and
    // whether it is attacking. The power is spent while it chases.
    static IEnumerator ChaseJob()
    {
        var b = EngagementHarness.BeginFight(); while (b.MoveNext()) yield return b.Current;
        log.Append(EngagementHarness.Status().Replace("RUNNING", "").Replace("IDLE", ""));
        var mon = EngagementHarness.Monster; var ai = mon.GetComponent<MonsterAI>(); var gait = mon.GetComponent<MonsterGait>();
        var rig = Object.FindAnyObjectByType<OVRCameraRig>();
        var sp = Sp;
        log.AppendLine($"{Scene}: walk {ai.WalkSpeed:0.00} m/s, run x{ai.runMultiplier}, attack range {mon.attackRange:0.00}, gait {(gait != null ? "on" : "MISSING")}, AI mode {(MonsterAIModeSetting.ExpertThisFight ? "EXPERT" : "normal")}, HUD enemy label '{EnemyLabel()}'");
        Vector3 back = rig.transform.position - mon.transform.position; back.y = 0f; back.Normalize();
        Vector3 side = Vector3.Cross(Vector3.up, back);

        yield return Track("settle", 3f, ai, mon, gait);
        yield return Walk(rig.transform, back * 2f);
        log.AppendLine("player walked 2 m back (1.2 m/s)");
        yield return Track("follow back", 6f, ai, mon, gait, true);
        yield return Walk(rig.transform, side * 2f);
        log.AppendLine("player walked 2 m to the side");
        yield return Track("follow side", 5f, ai, mon, gait, true);
        yield return Walk(rig.transform, -side * 2f + back * 1.5f);
        log.AppendLine("player walked back across, diagonally away");
        yield return Track("follow diagonal", 6f, ai, mon, gait, true);

        // move away in the middle of an attack: the attack must finish where it stands, then the chase resumes
        float w0 = Time.time;
        while (ai.CurrentAttack == null && Time.time - w0 < 12f) yield return null;
        if (ai.CurrentAttack != null)
        {
            string atk = ai.CurrentAttack.name; bool rush = ai.CurrentAttack.rangedKind == MonsterAI.RangedKind.Rush;
            Vector3 p0 = mon.transform.position;
            float a0 = Time.time;
            yield return Walk(rig.transform, side * 2.5f);
            while (ai.CurrentAttack != null && Time.time - a0 < 6f) yield return null;
            log.AppendLine($"player walked 2.5 m sideways during '{atk}'{(rush ? " (a rush: it travels by design)" : "")}: the attack ran {Time.time - a0:0.0} s more, the monster moved {Vector3.Distance(p0, mon.transform.position):0.00} m during it");
            yield return Track("after the attack", 5f, ai, mon, gait, true);
        }
        else log.AppendLine("no attack started in 12 s (skipped the attack-while-moving check)");

        // spend the power while it chases
        // side view of a stride, for the gait (the player crosses the arena; it stays inside the walls)
        yield return Walk(rig.transform, -side * 4f);
        float g0 = Time.time;
        while (Time.time - g0 < 3f && (gait == null || gait.Weight < 0.9f)) yield return null;
        var cam = mon.transform.position + mon.transform.right * 3.2f + Vector3.up * 1.2f;
        ShotFrom("gait_side", cam, mon.transform.position + Vector3.up * 1.0f);
        for (int i = 0; i < 6; i++) yield return null;
        cam = mon.transform.position + mon.transform.right * 3.2f + Vector3.up * 1.2f;
        ShotFrom("gait_side_b", cam, mon.transform.position + Vector3.up * 1.0f);
        log.AppendLine($"gait captured at speed {ai.LocomotionSpeed:0.00} m/s, running {ai.LocomotionRunning}, weight {(gait != null ? gait.Weight : 0f):0.00}, phase {(gait != null ? gait.Phase : 0f):0.00}");
        yield return Track("before the power", 2f, ai, mon, gait);

        if (sp != null)
        {
            yield return Walk(rig.transform, side * 3f);
            sp.Meter.Force(1f);
            yield return Frames(2);
            ControllerInput.InjectDown(Pad.One, OVRInput.Controller.RTouch);
            yield return Frames(3);
            log.AppendLine($"power during the chase: activations {sp.Meter.Activations}, monster speed {ai.LocomotionSpeed:0.00} m/s, strike armed {sp.StrikeArmed}, fury {sp.FuryActive}");
            yield return Track("chasing with the power on", 3f, ai, mon, gait);
            if (sp.LevelPower == SuperpowerController.Power.ShockwaveBlast)
                log.AppendLine($"  shockwave reached the moving monster: {sp.BlastsLanded == 1}, dealt {sp.PowerDamage:0.0}");
            // close in and let real swings land
            CombatVerification.simSeconds = 12f; CombatVerification.simKeepMonsterAlive = true;
            CombatVerification.Run("sim");
            float s0 = Time.time; while (CombatVerification.Busy && Time.time - s0 < 20f) yield return null;
            log.AppendLine($"  after 12 s of swings: powered hits {sp.PoweredHits}, power damage {sp.PowerDamage:0}, strike armed {sp.StrikeArmed}, fury {sp.FuryActive}, meter locked {sp.Meter.Locked}");
        }

        Vector3 home = rig.transform.position; home -= back * 1.5f;
        yield return Walk(rig.transform, home - rig.transform.position);
        yield return Track("final chase", 6f, ai, mon, gait, true);

        // defeat: the result screen for this session
        var ph = PlayerHealth.Instance; ph.TakeDamage(ph.currentHealth + 1f, true);
        var ui = CombatUIController.Instance;
        float o0 = Time.time; while (Time.time - o0 < 20f && !(ui.defeatPanel != null && ui.defeatPanel.activeInHierarchy)) yield return null;
        yield return Seconds(2f);
        var board = ui.defeatPanel != null ? ui.defeatPanel.transform.Find("ResultBoard") : null;
        log.AppendLine("Defeat panel " + (board != null ? "up" : "MISSING") + "; monster moving after the fight: " + (ai.LocomotionSpeed > 0.01f));
        if (board != null) log.Append(EngagementHarness.Texts(board.Find("Title").parent.gameObject).Split('\n')[1] + "\n" + Line(board, "Subtitle") + Line(board, "Page1_OVERVIEW/Outcome") + Line(board, "Page2_COMBAT/CombatSub5"));
    }

    // The player walks (the rig moves at a walking pace, as walking in the room moves the head), one frame at a time.
    static IEnumerator Walk(Transform rig, Vector3 delta, float speed = 1.2f)
    {
        float len = delta.magnitude, done = 0f;
        Vector3 dir = delta / Mathf.Max(1e-4f, len);
        while (done < len)
        {
            float step = Mathf.Min(len - done, speed * Time.deltaTime);
            rig.position += dir * step; done += step;
            yield return null;
        }
    }


    // ───────────────────────── facing: where the monster ends up relative to the player's view ─────────────────────────
    // The player turns (the rig rotates about the head, as turning the body in the room does) and walks; every second: the
    // monster's angle in the player's view (0 = straight ahead, + = to the right), its distance, and whether it faces the player.
    static IEnumerator FacingJob()
    {
        var b = EngagementHarness.BeginFight(); while (b.MoveNext()) yield return b.Current;
        log.Append(EngagementHarness.Status().Replace("RUNNING", "").Replace("IDLE", ""));
        var mon = EngagementHarness.Monster; var ai = mon.GetComponent<MonsterAI>();
        var rig = Object.FindAnyObjectByType<OVRCameraRig>();
        log.AppendLine($"{Scene}: AI mode {(MonsterAIModeSetting.ExpertThisFight ? "EXPERT" : "normal")}, attack range {mon.attackRange:0.00}");
        yield return View("standing still, facing the arena", 6f, mon, ai);
        yield return Turn(rig, 40f);
        yield return View("turned 40 deg right", 10f, mon, ai);
        yield return Turn(rig, -80f);
        yield return View("turned 40 deg left", 10f, mon, ai);
        yield return Turn(rig, 40f);
        var head = EngagementHarness.Head();
        Vector3 fwd = head.forward; fwd.y = 0f; fwd.Normalize(); Vector3 right = Vector3.Cross(Vector3.up, fwd);
        yield return Walk(rig.transform, right * 1.5f);
        yield return View("stepped 1.5 m right", 8f, mon, ai);
        yield return Walk(rig.transform, -fwd * 1.5f);
        yield return View("stepped 1.5 m back", 8f, mon, ai);
        yield return Turn(rig, 90f);
        yield return View("turned 90 deg right (monster at the side)", 12f, mon, ai);
        yield return Turn(rig, 90f);
        yield return View("turned another 90 (monster behind)", 14f, mon, ai);
        yield return Turn(rig, 180f);
        yield return View("turned back to the arena", 12f, mon, ai);
        ShotFromHead("facing_end");
    }

    // Turn the player's body about the head (the rig rotates around the eye point at 90 deg/s).
    static IEnumerator Turn(OVRCameraRig rig, float degrees)
    {
        float done = 0f, step = 90f;
        while (Mathf.Abs(done) < Mathf.Abs(degrees))
        {
            float d = Mathf.Sign(degrees) * Mathf.Min(Mathf.Abs(degrees) - Mathf.Abs(done), step * Time.deltaTime);
            rig.transform.RotateAround(rig.centerEyeAnchor.position, Vector3.up, d);
            done += d;
            yield return null;
        }
    }

    static float ViewAngle(MonsterController mon)
    {
        var head = EngagementHarness.Head();
        Vector3 f = head.forward; f.y = 0f;
        Vector3 d = mon.transform.position - head.position; d.y = 0f;
        return Vector3.SignedAngle(f, d, Vector3.up);
    }

    static IEnumerator View(string label, float seconds, MonsterController mon, MonsterAI ai)
    {
        var sb = new StringBuilder();
        float t0 = Time.time, next = 0f, maxJump = 0f; Vector3 last = mon.transform.position;
        int attacks = 0; bool was = false; float worstAtkFacing = 0f;
        while (Time.time - t0 < seconds)
        {
            float j = (mon.transform.position - last).magnitude; if (j > maxJump) maxJump = j; last = mon.transform.position;
            bool atk = ai.CurrentAttack != null;
            if (atk && !was)
            {
                attacks++;
                var head = EngagementHarness.Head();
                Vector3 to = head.position - mon.transform.position; to.y = 0f; Vector3 mf = mon.transform.forward; mf.y = 0f;
                worstAtkFacing = Mathf.Max(worstAtkFacing, Vector3.Angle(mf, to));
            }
            was = atk;
            if (Time.time - t0 >= next)
            {
                next += 1f;
                var head = EngagementHarness.Head();
                Vector3 d = head.position - mon.transform.position; d.y = 0f;
                Vector3 mf = mon.transform.forward; mf.y = 0f;
                sb.Append($"{ViewAngle(mon):+0;-0}deg/{d.magnitude:0.0}m{(atk ? "*" : "")}{(Vector3.Angle(mf, d) > 30f ? "!" : "")} ");
            }
            yield return null;
        }
        log.AppendLine($"  [{label}] view angle/distance (* attacking, ! not facing the player): {sb}");
        var hh = EngagementHarness.Head(); Vector3 hf = hh.forward; hf.y = 0f;
        log.AppendLine($"    player's front (filtered) is {Vector3.SignedAngle(hf, PlayerFacing.Heading, Vector3.up):+0;-0} deg from the head's yaw; held attacks: facing {ai.AttacksHeldForFacing}, off-front {ai.AttacksHeldForFront}");
        log.AppendLine($"    ends at {ViewAngle(mon):+0;-0} deg in the view; attacks started {attacks}, worst facing error at an attack start {worstAtkFacing:0} deg, biggest per-frame move {maxJump:0.000} m");
    }

    // The enemy HP bar beside the monster: where it sits in the view, whether the body covers it, and how it looks.
    static IEnumerator HpBarJob()
    {
        var b = EngagementHarness.BeginFight(); while (b.MoveNext()) yield return b.Current;
        log.Append(EngagementHarness.Status().Replace("RUNNING", "").Replace("IDLE", ""));
        var mon = EngagementHarness.Monster;
        var rig = Object.FindAnyObjectByType<OVRCameraRig>();
        log.AppendLine($"{Scene}: AI mode {(MonsterAIModeSetting.ExpertThisFight ? "EXPERT" : "normal")}, label '{EnemyLabel()}'");
        yield return Seconds(4f);
        log.AppendLine("  start: " + BarReport(mon)); Shot("hpbar_start", mon.transform.position + Vector3.up * 1.4f, 90f);
        log.AppendLine("  " + HudVsMonster(mon, "looking ahead"));
        ShotFromHead("hpbar_view_ahead");
        // look at the monster's chest (what a player does in a fight): the HUD follows the gaze
        var tsx = TrackingSpace();
        if (tsx != null)
        {
            var anim0 = mon.GetComponentInChildren<Animator>();
            var chestB = anim0 != null && anim0.isHuman ? anim0.GetBoneTransform(HumanBodyBones.Chest) : null;
            Vector3 chestP = chestB != null ? chestB.position : mon.transform.position + Vector3.up * 1.3f;
            var hh = EngagementHarness.Head();
            Vector3 to = chestP - hh.position;
            float pitch = Mathf.Atan2(to.y, new Vector2(to.x, to.z).magnitude) * Mathf.Rad2Deg;
            Quaternion ts0 = tsx.localRotation;
            tsx.localRotation = ts0 * Quaternion.Euler(-pitch, 0f, 0f);
            yield return RealSeconds(2.5f);
            log.AppendLine("  " + HudVsMonster(mon, $"looking at its chest ({pitch:+0;-0} deg)"));
            ShotFromHead("hpbar_view_chest");
            tsx.localRotation = ts0;
            yield return RealSeconds(2f);
        }
        yield return Seconds(4f);
        log.AppendLine("  +4 s: " + BarReport(mon));
        yield return Turn(rig, 40f);
        yield return Seconds(6f);
        log.AppendLine("  turned 40 right: " + BarReport(mon)); Shot("hpbar_turned", mon.transform.position + Vector3.up * 1.4f, 90f);
        yield return Turn(rig, -40f);
        var c = mon.GetComponent<MonsterHealth>();
        if (c != null) c.TakeDamage(c.maxHealth * 0.4f, c.transform.position + Vector3.up);
        yield return Seconds(0.25f);
        var tr = PlayerViewHud.Instance.EnemyBarTransform.GetComponentsInChildren<RectTransform>(true);
        foreach (var r in tr) if (r.name == "DamageTrail") log.AppendLine($"  0.25 s after a 40% hit: trail ends at {r.anchorMax.x:0.00}, bar at {CombatUIController.Instance.monsterHealthSlider.normalizedValue:0.00}");
        Shot("hpbar_hit", mon.transform.position + Vector3.up * 1.4f, 90f);
        yield return Seconds(2f);
        foreach (var r in tr) if (r.name == "DamageTrail") log.AppendLine($"  2.25 s after: trail ends at {r.anchorMax.x:0.00}");
        log.AppendLine("  after 40% damage: " + BarReport(mon) + $", slider {CombatUIController.Instance.monsterHealthSlider.value:0}/{CombatUIController.Instance.monsterHealthSlider.maxValue:0}");
        Shot("hpbar_damaged", mon.transform.position + Vector3.up * 1.4f, 90f);
        yield return Seconds(1f);

        // during monster attacks: does the bar fade when the weapon passes under it, and come back after?
        var ai = mon.GetComponent<MonsterAI>(); var hud = PlayerViewHud.Instance;
        int framesAtk = 0, framesOver = 0; bool shot = false; float minAlpha = 1f;
        for (int k = 0; k < 4; k++)
        {
            float w0 = Time.time;
            while ((ai.IsBusy || mon.isAttacking || ai.CurrentAttack != null) && Time.time - w0 < 6f) yield return null;
            yield return Seconds(Mathf.Max(0f, mon.SecondsUntilAttackReady) + 0.1f);
            ai.DebugForceAttack(k % Mathf.Max(1, ai.attackTable != null ? ai.attackTable.Count : 1));
            float a0 = Time.time;
            while (Time.time - a0 < 3f)
            {
                if (ai.CurrentAttack != null) framesAtk++;
                if (hud.EnemyBarOverWeapon)
                {
                    framesOver++;
                    var g = hud.EnemyBarTransform.GetComponent<CanvasGroup>(); minAlpha = Mathf.Min(minAlpha, g.alpha);
                    if (!shot && g.alpha < 0.5f) { shot = true; Shot("hpbar_weapon_under", mon.transform.position + Vector3.up * 1.4f, 90f); }
                }
                yield return null;
            }
        }
        yield return Seconds(1.5f);
        log.AppendLine($"  4 forced attacks: {framesAtk} attack frames, the bar was over a weapon in {framesOver} frames (lowest alpha {minAlpha:0.00}); 1.5 s later alpha {hud.EnemyBarTransform.GetComponent<CanvasGroup>().alpha:0.00}, over a weapon now {hud.EnemyBarOverWeapon}");
        log.AppendLine("  after the attacks: " + BarReport(mon));
        Shot("hpbar_after_attacks", mon.transform.position + Vector3.up * 1.4f, 90f);
    }

    // Where the player's HUD sits against the monster's body in the view: its top and bottom edges, and the monster's hips and
    // shoulders, as degrees below the gaze. The HUD is clear of the torso when its top edge is below the hips.
    static string HudVsMonster(MonsterController mon, string label)
    {
        var hud = PlayerViewHud.Instance; var head = EngagementHarness.Head();
        if (hud == null || hud.HudTransform == null || head == null) return "no HUD";
        var anim = mon.GetComponentInChildren<Animator>();
        Transform hips = anim != null && anim.isHuman ? anim.GetBoneTransform(HumanBodyBones.Hips) : null;
        Transform sh = anim != null && anim.isHuman ? anim.GetBoneTransform(HumanBodyBones.LeftUpperArm) : null;
        float Below(Vector3 p)
        {
            Vector3 d = p - head.position;
            Vector3 local = Quaternion.Inverse(Quaternion.LookRotation(head.forward, Vector3.up)) * d;
            return Mathf.Atan2(-local.y, local.z) * Mathf.Rad2Deg;
        }
        var rt = (RectTransform)hud.HudTransform;
        float halfH = rt.sizeDelta.y * rt.lossyScale.y * 0.5f;
        float top = Below(hud.HudTransform.position + hud.HudTransform.up * halfH), bottom = Below(hud.HudTransform.position - hud.HudTransform.up * halfH);
        float hipsA = hips != null ? Below(hips.position) : float.NaN, shA = sh != null ? Below(sh.position) : float.NaN;
        Vector3 fd = mon.transform.position - head.position; fd.y = 0f;
        return $"HUD vs monster ({label}, {fd.magnitude:0.00} m): HUD from {top:0.0} to {bottom:0.0} deg below the gaze; monster shoulders {shA:0.0}, hips {hipsA:0.0} deg; HUD clear of the torso: {top >= hipsA - 0.5f}";
    }

    static string BarReport(MonsterController mon)
    {
        var hud = PlayerViewHud.Instance;
        var head = EngagementHarness.Head();
        if (hud == null || hud.EnemyBarTransform == null || head == null || mon == null) return "no bar";
        var bar = hud.EnemyBarTransform;
        Vector3 toBar = bar.position - head.position, toMon = mon.transform.position - head.position;
        Vector3 hb = toBar; hb.y = 0f; Vector3 hm = toMon; hm.y = 0f;
        float side = Vector3.SignedAngle(hm, hb, Vector3.up);   // - = left of the monster
        float elev = Mathf.Atan2(toBar.y, hb.magnitude) * Mathf.Rad2Deg;
        float inView = Vector3.SignedAngle(Vector3.ProjectOnPlane(head.forward, Vector3.up), hb, Vector3.up);
        bool covered = Physics.Linecast(head.position, bar.position, out RaycastHit hit) && hit.transform.IsChildOf(mon.transform);
        var g = bar.GetComponent<CanvasGroup>();
        float widthDeg = 2f * Mathf.Atan2(((RectTransform)bar).sizeDelta.x * bar.lossyScale.x * 0.5f, toBar.magnitude) * Mathf.Rad2Deg;
        return $"bar {side:+0;-0} deg from the monster (- = its left as seen), {inView:+0;-0} deg from the gaze, {elev:+0;-0} deg above the eyes, {toBar.magnitude:0.00} m, {widthDeg:0} deg wide, alpha {(g != null ? g.alpha : -1):0.00}, body in front of it {covered}, monster {hm.magnitude:0.00} m";
    }

    static void ShotFromHead(string name)
    {
        var head = EngagementHarness.Head();
        ShotFrom(name, head.position, head.position + head.forward * 3f);
    }

    static string Line(Transform board, string path)
    {
        var t = board.Find(path); var x = t != null ? t.GetComponent<Text>() : null;
        return "    [" + path + "] " + (x != null ? x.text.Replace("\n", " | ") : "?") + "\n";
    }

    static string EnemyLabel()
    {
        var hud = PlayerViewHud.Instance;
        var t = hud != null && hud.EnemyBarTransform != null ? hud.EnemyBarTransform.Find("EnemyLabel") : null;
        return t != null ? t.GetComponent<Text>().text : "?";
    }

    static void ShotFrom(string name, Vector3 from, Vector3 at)
    {
        var go = new GameObject("ZZChaseCam"); var cam = go.AddComponent<Camera>();
        if (Camera.main != null) cam.CopyFrom(Camera.main);
        cam.fieldOfView = 60f; cam.nearClipPlane = 0.05f;
        go.transform.SetPositionAndRotation(from, Quaternion.LookRotation(at - from));
        var rt = new RenderTexture(960, 720, 24) { antiAliasing = 4 };
        cam.targetTexture = rt; cam.Render(); cam.Render();
        var prev = RenderTexture.active; RenderTexture.active = rt;
        var tex = new Texture2D(960, 720, TextureFormat.RGB24, false); tex.ReadPixels(new Rect(0, 0, 960, 720), 0, 0); tex.Apply();
        RenderTexture.active = prev;
        File.WriteAllBytes(Path.Combine(Dir, Scene + "_" + name + ".png"), tex.EncodeToPNG());
        cam.targetTexture = null; rt.Release(); Object.DestroyImmediate(rt); Object.DestroyImmediate(tex); Object.DestroyImmediate(go);
        log.AppendLine("  capture " + Scene + "_" + name + ".png");
    }

    // Samples the chase every 0.25 s. `expectArrive`: at the end it must be within reach (or attacking).
    static IEnumerator Track(string label, float seconds, MonsterAI ai, MonsterController mon, MonsterGait gait, bool expectArrive = false)
    {
        var head = EngagementHarness.Head();
        float t0 = Time.time, next = 0f, maxSide = 0f, maxOther = 0f, maxSpeed = 0f, maxJump = 0f;
        Vector3 last = mon.transform.position;
        bool ran = false; int attacksSeen = 0; bool wasAtk = false;
        var sb = new StringBuilder();
        while (Time.time - t0 < seconds)
        {
            Vector3 p = mon.transform.position;
            Vector3 v = (p - last) / Mathf.Max(1e-4f, Time.deltaTime); v.y = 0f;
            float jump = (p - last).magnitude; if (jump > maxJump) maxJump = jump;
            last = p;
            bool atk = ai.CurrentAttack != null;
            if (atk && !wasAtk) attacksSeen++;
            wasAtk = atk;
            if (!atk && v.magnitude > 0.15f)
            {
                Vector3 f = mon.transform.forward; f.y = 0f;
                float ang = Vector3.Angle(f, v);
                if (ai.IsChasing) maxSide = Mathf.Max(maxSide, ang);       // the chase itself
                else maxOther = Mathf.Max(maxOther, ang);                  // personal-space push-back, tactics spacing, recentring
            }
            if (!atk) maxSpeed = Mathf.Max(maxSpeed, ai.LocomotionSpeed);
            ran |= ai.LocomotionRunning;
            if (Time.time - t0 >= next)
            {
                next += 0.5f;
                Vector3 d = head.position - p; d.y = 0f;
                sb.Append($"{ai.LocomotionSpeed:0.00}{(ai.LocomotionRunning ? "R" : "")}@{d.magnitude:0.0}m{(atk ? "*" : "")} ");
            }
            yield return null;
        }
        Vector3 dd = head.position - mon.transform.position; dd.y = 0f;
        bool arrived = dd.magnitude <= mon.attackRange + 0.25f || ai.CurrentAttack != null;
        log.AppendLine($"  [{label}] speed@distance (R run, * attacking): {sb}");
        if (!arrived && expectArrive)
            log.AppendLine($"    state: alive {mon.isAlive}, battle active {BattleManager.Instance.IsBattleActive}, busy {ai.IsBusy}, hold {ai.holdActions}, canMove {ai.canMove}, attacking {mon.isAttacking}, staggered {ai.IsStaggered}, defending {ai.IsDefending}, chasing {ai.IsChasing}, facing error {ai.ChaseFacingError:0} deg, blocked by {(ai.ChaseBlockedBy != null ? ai.ChaseBlockedBy.name + " (layer " + LayerMask.LayerToName(ai.ChaseBlockedBy.gameObject.layer) + ", root " + ai.ChaseBlockedBy.transform.root.name + ")" : "nothing")}, monster at {mon.transform.position}");
        log.AppendLine($"    max speed {maxSpeed:0.00} m/s, ran {ran}, chase: worst angle between facing and movement {maxSide:0} deg (other movers {maxOther:0} deg), biggest per-frame move {maxJump:0.000} m, attacks started {attacksSeen}, gait weight {(gait != null ? gait.Weight : 0f):0.00}" +
                       (expectArrive ? $", ends {dd.magnitude:0.00} m away (reach {mon.attackRange:0.00}): {(arrived ? "in reach" : "NOT in reach")}" : ""));
    }

    static string Tail(string s, int lines)
    {
        var parts = s.TrimEnd().Split('\n');
        return string.Join(" | ", parts, Mathf.Max(0, parts.Length - lines), Mathf.Min(lines, parts.Length));
    }
}
