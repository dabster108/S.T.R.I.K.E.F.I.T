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
        switch (name)
        {
            case "all": job = AllJob(); break;
            case "chase": job = ChaseJob(); break;
            case "facing": job = FacingJob(); break;
            case "hpbar": job = HpBarJob(); break;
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
                    log.AppendLine($"  hit {xp.HitsLanded - hitsAtStart}: combo {xp.CurrentCombo}, meter {lastCharge:P0} -> {sp.Meter.Charge:P0}");
                lastCharge = sp.Meter.Charge;
            }
            yield return null;
        }
        log.AppendLine($"meter full: {sp.Meter.Ready} after {xp.HitsLanded - hitsAtStart} landed hits ({hitsSeen} charged it) in {Time.time - t0:0} s; ready announced {sp.ReadyCount}");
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
            float roar0 = Time.time, staggerAt = -1f;
            while (Time.time - roar0 < 1f) { if (staggerAt < 0f && ai.IsStaggered) staggerAt = Time.time - roar0; yield return null; }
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
