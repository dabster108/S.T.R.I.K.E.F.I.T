// SuperpowerController.cs
// Purpose: The superpower of each level, earned in the fight and spent when the player chooses.
//            Charge  landed hits fill the meter by swing tier, parries (weapon clashes) a little (SuperpowerMeter rules,
//                    SuperpowerConfig numbers). A full meter waits:
//                    a chime, a double pulse on both controllers, the weapons pulse and the HUD says READY (PlayerViewHud).
//            Spend   A on the right controller or X on the left (SuperpowerConfig.button), read through ControllerInput (debounced,
//                    the same path as every other button). Neither button does anything else during a fight.
//            Level 1 POWER STRIKE    the weapons arm; the next landed hit deals strikeDamageMultiplier x damage, shatters a raised
//                                    guard (MonsterDefense guard break) and staggers the monster. The blow lands heavy: the monster
//                                    freezes for a beat (hit-stop), a flash and shock rings at the impact and on the floor, and it is
//                                    driven back strikeKnockback m.
//            Level 2 SHOCKWAVE BLAST the power gathers (a ring closes in on the player, blastGatherSeconds), then an energy wave rolls
//                                    out along the floor and at waist height; when it reaches the monster (inside blastRadius) it
//                                    breaks its guard, deals blastDamageFraction of its max HP, throws it back blastKnockback m,
//                                    staggers it and pushes back its next attack.
//            Level 3 ULTIMATE FURY   a roar wave opens it (knocks the monster back and staggers it briefly: an opening), then
//                                    furySeconds of power: every landed hit deals furyDamageMultiplier x damage with its own small
//                                    shockwave, every furyChainEvery-th hit a bigger chain shock; the weapons burn and stream embers
//                                    and flicker over the last furyWarnSeconds (with a tick each second). The Level 3 burst limit is
//                                    raised by furyBurstAllowance so the extra damage is real (the phase-shift resistance still holds).
//          Knockbacks go through MonsterAI.SafeStep, so walls and props stop them.
//          A stagger never cuts a monster attack: it waits until the attack has finished (as the perfect-clash stagger does).
//          Hits made with a power do not charge the meter, and nothing charges while a power runs.
// Dependencies: SuperpowerMeter / ChargeRules (StrikeFit.Superpower), SuperpowerConfig, SuperpowerFx, BattleManager, HitDetection,
//               MonsterController / MonsterAI / MonsterDefense, XPManager, ControllerInput, CombatFeedback, PlayerWeaponGlow,
//               CombatUIController (callouts), PlayerViewHud (announcements), GamePause, LevelManager
// Attach to: added at runtime to the BattleManager object of each fight scene

using System;
using System.Collections;
using StrikeFit.ColorFx;
using StrikeFit.Superpower;
using UnityEngine;
using UnityEngine.SceneManagement;

public class SuperpowerController : MonoBehaviour
{
    public enum Power { None, PowerStrike, ShockwaveBlast, UltimateFury }

    public static SuperpowerController Instance { get; private set; }

    public readonly SuperpowerMeter Meter = new SuperpowerMeter();
    public Power LevelPower { get; private set; } = Power.None;
    public bool StrikeArmed { get; private set; }
    public bool FuryActive { get; private set; }
    public bool BlastRunning { get; private set; }
    public float FuryRemaining => FuryActive ? Mathf.Max(0f, furyEndsAt - Time.time) : 0f;
    public bool Running => StrikeArmed || FuryActive || BlastRunning;
    /// <summary>Hits that carried a power this fight (Power Strike blow, Fury hits), and the blasts that reached the monster.</summary>
    public int PoweredHits { get; private set; }
    public int BlastsLanded { get; private set; }
    public float PowerDamage { get; private set; }
    public int ReadyCount { get; private set; }
    public SuperpowerFx Fx => fx;

    /// <summary>Fired when a power starts (the HUD and tests listen).</summary>
    public event Action<Power> Activated;

    SuperpowerConfig cfg;
    BattleManager bm;
    CombatFeedback feedback;
    SuperpowerFx fx;
    AudioSource sfx;
    AudioClip chime;
    ChargeRules rules;
    float furyEndsAt;
    bool wasReady;
    MonsterAI pendingStagger;
    float pendingStaggerSeconds, staggerGiveUp;
    HitDetection poweredSource;
    int poweredFrame = -1;
    MonsterController furyMonster;
    int furyHits, furyTicked;
    float nextBeat;
    bool secondBeat;
    public int Knockbacks { get; private set; }
    /// <summary>How far the last knockback actually moved the monster (m; less than asked when a wall stopped it).</summary>
    public float LastKnockbackDistance { get; private set; }
    public int FuryChains { get; private set; }
    /// <summary>The last charge a landed hit added (0..1), its swing tier and when (Time.time): the HUD shows it as +N %.</summary>
    public float LastGain { get; private set; }
    public SwingTier LastGainTier { get; private set; }
    public float LastGainAt { get; private set; } = -99f;
    /// <summary>The last charge came from a parry (a weapon clash with a real swing), not a landed hit.</summary>
    public bool LastGainWasParry { get; private set; }
    /// <summary>When a landed hit was too weak to charge anything (a tap): the HUD says SWING HARDER.</summary>
    public float LastNoChargeAt { get; private set; } = -99f;
    /// <summary>Times the meter crossed SuperpowerConfig.almostReadyAt this fight.</summary>
    public int AlmostCount { get; private set; }

    // ───────────────────────── install ─────────────────────────
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Hook()
    {
        SceneManager.sceneLoaded -= OnSceneLoaded;
        SceneManager.sceneLoaded += OnSceneLoaded;
        OnSceneLoaded(SceneManager.GetActiveScene(), LoadSceneMode.Single);
    }

    static void OnSceneLoaded(Scene s, LoadSceneMode mode)
    {
        var b = FindAnyObjectByType<BattleManager>();
        if (b != null && b.GetComponent<SuperpowerController>() == null) b.gameObject.AddComponent<SuperpowerController>();
    }

    public static string NameOf(Power p)
    {
        switch (p)
        {
            case Power.PowerStrike: return "POWER STRIKE";
            case Power.ShockwaveBlast: return "SHOCKWAVE BLAST";
            case Power.UltimateFury: return "ULTIMATE FURY";
            default: return "";
        }
    }

    public Color ColorOf(Power p)
    {
        var c = cfg != null ? cfg : SuperpowerConfig.Get();
        switch (p)
        {
            case Power.ShockwaveBlast: return c.blastColor;
            case Power.UltimateFury: return c.furyColor;
            default: return c.strikeColor;
        }
    }

    /// <summary>The button prompt the HUD shows ("A", "X" or "A / X").</summary>
    public string ButtonLabel
    {
        get
        {
            var b = (cfg != null ? cfg : SuperpowerConfig.Get()).button;
            return b == SuperpowerConfig.PowerButton.AOnly ? "A" : b == SuperpowerConfig.PowerButton.XOnly ? "X" : "A / X";
        }
    }

    void Awake()
    {
        Instance = this;
        cfg = SuperpowerConfig.Get();
        bm = GetComponent<BattleManager>();
        sfx = gameObject.AddComponent<AudioSource>();
        sfx.playOnAwake = false;
        sfx.spatialBlend = 0f;
        fx = SuperpowerFx.Create(transform, cfg.fxMaterial);
        chime = cfg.readyClip != null ? cfg.readyClip : MakeChime();
        LevelPower = PowerForLevel();
    }

    void OnEnable()
    {
        if (bm != null) { bm.OnBattleStarted += Begin; bm.OnVictory += OnFightOver; bm.OnDefeat += OnFightOver; }
        HitDetection.HitLanded += OnHit;
        HitDetection.WeaponClashed += OnClash;
        HitDetection.OutgoingDamage = ModifyHit;
    }

    void OnDisable()
    {
        if (bm != null) { bm.OnBattleStarted -= Begin; bm.OnVictory -= OnFightOver; bm.OnDefeat -= OnFightOver; }
        HitDetection.HitLanded -= OnHit;
        HitDetection.WeaponClashed -= OnClash;
        if (HitDetection.OutgoingDamage == (Func<HitDetection, MonsterController, Vector3, float, float>)ModifyHit) HitDetection.OutgoingDamage = null;
        StopEverything();
    }

    void OnDestroy() { if (Instance == this) Instance = null; }

    void Start() { feedback = FindAnyObjectByType<CombatFeedback>(); }

    static Power PowerForLevel()
    {
        var lm = LevelManager.Instance != null ? LevelManager.Instance : FindAnyObjectByType<LevelManager>();
        var level = lm != null ? lm.currentLevel : DifficultyLevel.Easy;
        switch (level)
        {
            case DifficultyLevel.Medium: return Power.ShockwaveBlast;
            case DifficultyLevel.Hard: return Power.UltimateFury;
            default: return Power.PowerStrike;
        }
    }

    // ───────────────────────── fight ─────────────────────────
    void Begin()
    {
        StopEverything();
        Meter.Reset();
        LevelPower = PowerForLevel();
        rules = cfg.charge;
        var lm = LevelManager.Instance;
        rules.scale = cfg.ScaleFor(lm != null ? lm.currentLevel : DifficultyLevel.Easy);
        PoweredHits = 0; BlastsLanded = 0; PowerDamage = 0f; ReadyCount = 0; Knockbacks = 0; FuryChains = 0; AlmostCount = 0;
        LastGainAt = LastNoChargeAt = -99f;
        wasReady = false;
    }

    void OnFightOver(int score) => StopEverything();

    void StopEverything()
    {
        if (FuryActive) EndFury(false);
        StrikeArmed = false;
        BlastRunning = false;
        pendingStagger = null;
        StopAllCoroutines();
        PlayerWeaponGlow.ClearPower();
        if (fx != null) fx.SetAura(false, Color.white, 0f);
        Meter.Release();
    }

    bool FightOn => cfg.enabledInFights && bm != null && bm.IsBattleActive;

    void Update()
    {
        if (!FightOn) return;

        if (Meter.Ready != wasReady)
        {
            wasReady = Meter.Ready;
            if (wasReady) OnReady();
        }

        if (ButtonPressed()) TryActivate();

        Heartbeat();
        if (FuryActive) FuryWarn();
        if (FuryActive && Time.time >= furyEndsAt) EndFury(true);
        TryStagger();
    }

    bool ButtonPressed()
    {
        var b = cfg.button;
        bool right = b != SuperpowerConfig.PowerButton.XOnly && ControllerInput.Down(Pad.One, OVRInput.Controller.RTouch);
        bool left = b != SuperpowerConfig.PowerButton.AOnly && ControllerInput.Down(Pad.One, OVRInput.Controller.LTouch);
        return right || left;
    }

    /// <summary>Spend a full meter on this level's power. False (and nothing happens) unless the meter is full, the fight is running,
    /// the game is not paused and the lockout has passed.</summary>
    public bool TryActivate()
    {
        if (!FightOn) return false;
        if (!Meter.TryActivate(bm.IsBattleActive, GamePause.IsPaused, Time.time, cfg.lockoutSeconds)) return false;
        wasReady = false;
        switch (LevelPower)
        {
            case Power.ShockwaveBlast: StartCoroutine(Blast()); break;
            case Power.UltimateFury: StartFury(); break;
            default: ArmStrike(); break;
        }
        Activated?.Invoke(LevelPower);
        return true;
    }

    void OnReady()
    {
        ReadyCount++;
        Play(chime, 0.8f);
        // two short taps on both controllers: "ready", distinct from any hit pulse
        if (feedback != null) StartCoroutine(DoubleTap());
        PlayerWeaponGlow.SetPower(ColorOf(LevelPower), 0.9f, LayerCurve.Pulse, 1.4f);
        PlayerViewHud.Announce(NameOf(LevelPower) + " READY  ·  PRESS " + ButtonLabel, ColorOf(LevelPower), 2.2f);
    }

    IEnumerator DoubleTap()
    {
        feedback.PulseBoth(cfg.readyHaptic, cfg.readyHapticSeconds, "power ready");
        yield return new WaitForSeconds(cfg.readyHapticSeconds + 0.1f);
        if (feedback != null) feedback.PulseBoth(cfg.readyHaptic, cfg.readyHapticSeconds, "power ready");
    }

    // ───────────────────────── charge ─────────────────────────
    void OnHit(HitDetection source, float speed, bool defended)
    {
        if (!FightOn) return;
        if (source == poweredSource && Time.frameCount == poweredFrame) return;   // the power's own hit does not pay for the next one
        var xp = XPManager.Instance;
        var tier = TierOf(xp != null ? xp.GetSwingTier(speed) : null, speed);
        float before = Meter.Charge;
        float got = Meter.AddHit(rules, tier, defended, xp != null ? xp.CurrentCombo : 1, Time.time);
        if (got > 0f)
        {
            LastGain = got; LastGainTier = tier; LastGainWasParry = false; LastGainAt = Time.time;
            // almost there: a light tick, so the last hits feel like they matter (the full double tap comes at READY)
            if (before < cfg.almostReadyAt && Meter.Charge >= cfg.almostReadyAt && !Meter.Ready)
            {
                AlmostCount++;
                if (feedback != null) feedback.PulseBoth(cfg.almostHaptic, 0.06f, "power almost ready");
            }
        }
        else if (tier == SwingTier.Tap && !Meter.Locked && !Meter.Ready) LastNoChargeAt = Time.time;
    }

    // Meeting the monster's weapon with your own swing (a parry) is skill too: a small charge, rate-limited and capped by the meter
    // rules. A weapon that was only held in the way does not count: the same minimum swing speed as the perfect clash.
    void OnClash(HitDetection source, float speed)
    {
        if (!FightOn) return;
        float min = PlayerCombat.Instance != null ? PlayerCombat.Instance.minSwingVelocity : 1.2f;
        if (speed < min) return;
        float got = Meter.AddClash(rules, Time.time);
        if (got > 0f) { LastGain = got; LastGainTier = SwingTier.Light; LastGainWasParry = true; LastGainAt = Time.time; }
    }

    static SwingTier TierOf(string name, float speed)
    {
        if (string.IsNullOrEmpty(name)) return speed >= 5f ? SwingTier.Full : speed >= 3f ? SwingTier.Medium : speed >= 1.5f ? SwingTier.Light : SwingTier.Tap;
        switch (name[0])
        {
            case 'F': return SwingTier.Full;
            case 'M': return SwingTier.Medium;
            case 'L': return SwingTier.Light;
            default: return SwingTier.Tap;
        }
    }

    // ───────────────────────── powered hits (HitDetection.OutgoingDamage) ─────────────────────────
    float ModifyHit(HitDetection source, MonsterController monster, Vector3 point, float damage)
    {
        if (!FightOn || monster == null) return damage;
        if (StrikeArmed) return StrikeLands(source, monster, point, damage);
        if (FuryActive) return FuryHit(source, monster, point, damage);
        return damage;
    }

    void MarkPowered(HitDetection source) { poweredSource = source; poweredFrame = Time.frameCount; PoweredHits++; }

    // ───────────────────────── Level 1 · Power Strike ─────────────────────────
    void ArmStrike()
    {
        StrikeArmed = true;
        var c = cfg.strikeColor;
        PlayerWeaponGlow.SetPower(c, 1.6f, LayerCurve.Pulse, 3f);
        fx.SetAura(true, c, 60f);
        Play(cfg.strikeArmClip, 0.9f);
        if (feedback != null) feedback.PulseBoth(cfg.activateHaptic, cfg.activateHapticSeconds, 0.25f, 0.25f, 0.6f, "power strike armed");
        PlayerViewHud.Announce("POWER STRIKE ARMED  ·  LAND A HIT", c, 2.4f);
    }

    float StrikeLands(HitDetection source, MonsterController monster, Vector3 point, float damage)
    {
        StrikeArmed = false;
        MarkPowered(source);
        var ai = monster.GetComponent<MonsterAI>();
        bool broke = false;
        if (cfg.strikeBreaksGuard && monster.WouldBlock(point))
        {
            var def = monster.GetComponent<MonsterDefense>();
            broke = def != null && def.ForceGuardBreak();
            if (!broke && ai != null) ai.CancelGuard();
        }
        float boosted = damage * cfg.strikeDamageMultiplier;
        PowerDamage += boosted;
        var c = cfg.strikeColor;
        Vector3 toMonster = monster.transform.position - HeadPos; toMonster.y = 0f;
        float floorY = monster.transform.position.y;
        fx.Flash(point, c, 0.55f, 0.16f);
        fx.Ring(point, -toMonster, cfg.strikeRingRadius, 0.45f, c, 0.06f);
        fx.Ring(point, -toMonster, cfg.strikeRingRadius * 0.6f, 0.35f, Color.white, 0.03f, 0.05f);
        fx.GroundRing(monster.transform.position, floorY, cfg.strikeRingRadius * 1.1f, 0.55f, c, 0.07f, 0.04f);
        fx.Burst(point, c, 90, 5.5f);
        Play(cfg.strikeImpactClip, 1f);
        if (feedback != null) feedback.PulseBoth(cfg.impactHaptic, 0.14f, 0.4f, 0.35f, 0.5f, "power strike");
        if (CombatUIController.Instance != null)
            CombatUIController.Instance.ShowCallout(point + Vector3.up * 0.75f, broke ? "GUARD SHATTERED!" : "POWER STRIKE!", CombatUIController.DamageStyle.FullPower);
        if (ai != null) ai.HitStop(cfg.strikeHitStop);
        StartCoroutine(Knockback(monster, cfg.strikeKnockback, cfg.strikeHitStop));
        if (!broke && ai != null) RequestStagger(ai, cfg.strikeStaggerSeconds);
        PlayerWeaponGlow.ClearPower();
        fx.SetAura(false, c, 0f);
        Meter.Release();
        return boosted;
    }

    // ───────────────────────── Level 2 · Shockwave Blast ─────────────────────────
    IEnumerator Blast()
    {
        BlastRunning = true;
        var c = cfg.blastColor;
        Vector3 headPos = HeadPos;
        Vector3 centre = headPos; centre.y = Mathf.Max(0.35f, headPos.y - 0.6f);   // waist height
        float floorY = FloorUnder(headPos);
        // gather: a ring closes in round the player, the controllers buzz up, then the wave goes out
        if (cfg.blastGatherSeconds > 0.01f)
        {
            fx.Ring(centre, Vector3.up, 1.4f, cfg.blastGatherSeconds, c, 0.05f, 0f, true);
            fx.Ring(centre + Vector3.up * 0.3f, Vector3.up, 1.1f, cfg.blastGatherSeconds * 0.9f, Color.white, 0.025f, 0.03f, true);
            PlayerWeaponGlow.SetPower(c, 1.8f, LayerCurve.Hold, 0f);
            // the vibration builds in three steps up to the release
            for (int i = 1; i <= 3; i++)
            {
                if (feedback != null) feedback.PulseBoth(cfg.activateHaptic * (0.2f + 0.2f * i), cfg.blastGatherSeconds / 3f, "blast gather");
                yield return new WaitForSeconds(cfg.blastGatherSeconds / 3f);
            }
            PlayerWeaponGlow.ClearPower();
            headPos = HeadPos;
            centre = headPos; centre.y = Mathf.Max(0.35f, headPos.y - 0.6f);
        }
        fx.Flash(centre + HeadFwd * 0.35f, c, 0.7f, 0.18f);
        fx.GroundRing(headPos, floorY, cfg.blastRadius, cfg.blastExpandSeconds * 1.05f, c, 0.3f);
        fx.GroundRing(headPos, floorY, cfg.blastRadius * 0.8f, cfg.blastExpandSeconds * 1.2f, Color.white, 0.12f, 0.07f);
        fx.Ring(centre, Vector3.up, cfg.blastRadius, cfg.blastExpandSeconds, c, 0.12f);
        fx.Ring(centre + Vector3.up * 0.25f, Vector3.up, cfg.blastRadius * 0.85f, cfg.blastExpandSeconds * 1.2f, Color.white, 0.05f, 0.08f);
        fx.Ring(centre - Vector3.up * 0.3f, Vector3.up, cfg.blastRadius * 0.95f, cfg.blastExpandSeconds * 1.1f, c, 0.07f, 0.16f);
        fx.Burst(centre + HeadFwd * 0.4f, c, 50, 4f);
        Play(cfg.blastClip, 1f);
        if (feedback != null) feedback.PulseBoth(cfg.impactHaptic, 0.2f, 0.35f, 0.4f, 0.45f, "shockwave blast");
        PlayerViewHud.Announce("SHOCKWAVE BLAST", c, 1.6f);

        var monster = bm != null ? bm.ActiveMonster : null;
        if (monster != null && monster.isAlive)
        {
            Vector3 flat = monster.transform.position - centre; flat.y = 0f;
            float dist = flat.magnitude;
            if (dist <= cfg.blastRadius)
            {
                // the damage lands when the wave reaches the monster
                float arrive = cfg.blastExpandSeconds * Mathf.Clamp01(dist / Mathf.Max(0.1f, cfg.blastRadius));
                yield return new WaitForSeconds(arrive);
                if (monster != null && monster.isAlive && FightOn) HitWithBlast(monster, c);
            }
        }
        yield return new WaitForSeconds(0.25f);
        BlastRunning = false;
        Meter.Release();
    }

    void HitWithBlast(MonsterController monster, Color c)
    {
        var ai = monster.GetComponent<MonsterAI>();
        var def = monster.GetComponent<MonsterDefense>();
        bool broke = ai != null && ai.IsDefending && def != null && def.ForceGuardBreak();
        if (!broke && ai != null && ai.IsDefending) ai.CancelGuard();
        var hp = monster.GetComponent<MonsterHealth>();
        float max = hp != null ? hp.maxHealth : 500f;
        Vector3 chest = monster.transform.position + Vector3.up * 1.3f;
        monster.OnTakeDamage(max * cfg.blastDamageFraction, chest, float.PositiveInfinity, false);
        float dealt = monster.LastDamageTaken;
        PowerDamage += dealt;
        BlastsLanded++;
        if (bm != null) bm.RegisterAbilityDamage(dealt);
        monster.HoldAttacksFor(cfg.blastDeferAttackSeconds);
        if (ai != null) ai.HitStop(cfg.blastHitStop);
        StartCoroutine(Knockback(monster, cfg.blastKnockback, cfg.blastHitStop));
        if (!broke && ai != null) RequestStagger(ai, cfg.blastStaggerSeconds);
        if (feedback != null) feedback.PulseBoth(cfg.impactHaptic, 0.12f, 0.4f, 0.2f, 0.5f, "blast impact");   // the wave hits the monster
        fx.Flash(chest, c, 0.8f, 0.18f);
        fx.Burst(chest, c, 80, 4.5f);
        fx.Ring(chest, chest - HeadPos, 1.1f, 0.4f, Color.white, 0.05f);
        fx.GroundRing(monster.transform.position, monster.transform.position.y, 1.2f, 0.45f, c, 0.08f);
        if (CombatUIController.Instance != null)
            CombatUIController.Instance.ShowCallout(chest + Vector3.up * 0.6f, "SHOCKWAVE!", CombatUIController.DamageStyle.FullPower);
    }

    // ───────────────────────── Level 3 · Ultimate Fury ─────────────────────────
    void StartFury()
    {
        FuryActive = true;
        furyEndsAt = Time.time + cfg.furySeconds;
        var c = cfg.furyColor;
        furyMonster = bm != null ? bm.ActiveMonster : null;
        if (furyMonster != null) furyMonster.burstAllowanceScale = Mathf.Max(1f, cfg.furyBurstAllowance);
        PlayerWeaponGlow.SetPower(c, 2.2f, LayerCurve.Hold);
        fx.SetAura(true, c, 110f);
        Vector3 headPos = HeadPos;
        Vector3 floor = headPos; floor.y = 0.05f;
        fx.Ring(floor, Vector3.up, 1.6f, 0.6f, c, 0.1f);
        fx.Ring(floor + Vector3.up * 0.9f, Vector3.up, 1.2f, 0.7f, Color.white, 0.05f, 0.1f);
        fx.Burst(headPos + HeadFwd * 0.5f - Vector3.up * 0.4f, c, 80, 3.5f);
        fx.GroundRing(headPos, FloorUnder(headPos), 3.2f, 0.5f, c, 0.12f, 0.05f);
        Play(cfg.furyStartClip, 1f);
        if (feedback != null) feedback.PulseBoth(cfg.activateHaptic, 0.3f, 0.3f, 0.6f, 0.4f, "ultimate fury");
        PlayerViewHud.Announce("ULTIMATE FURY", c, 1.8f);
        furyHits = 0;
        furyTicked = Mathf.CeilToInt(cfg.furyWarnSeconds) + 1;
        // the roar: an opening for the barrage
        var m = furyMonster;
        if (m != null && m.isAlive)
        {
            var ai = m.GetComponent<MonsterAI>();
            Vector3 chest = m.transform.position + Vector3.up * 1.3f;
            fx.Flash(chest, c, 0.6f, 0.16f);
            fx.GroundRing(m.transform.position, m.transform.position.y, 1.3f, 0.45f, c, 0.08f, 0.12f);
            if (cfg.furyOpeningKnockback > 0f) StartCoroutine(Knockback(m, cfg.furyOpeningKnockback, 0.1f));
            if (ai != null && cfg.furyOpeningStagger > 0f) RequestStagger(ai, cfg.furyOpeningStagger);
        }
    }

    // Lub-dub on both controllers while Power Strike is armed or Fury runs, so the power is felt the whole time it is on. Game time:
    // it stops with a pause. In Fury's last seconds the ending ticks take over. Weaker than any hit, so it never replaces one.
    void Heartbeat()
    {
        bool on = StrikeArmed || (FuryActive && furyEndsAt - Time.time > cfg.furyWarnSeconds);
        if (!on || feedback == null || cfg.heartbeatHaptic <= 0f) { nextBeat = Time.time + cfg.heartbeatEvery; secondBeat = false; return; }
        if (Time.time < nextBeat) return;
        feedback.PulseBoth(secondBeat ? cfg.heartbeatHaptic * 0.75f : cfg.heartbeatHaptic, 0.07f, "power heartbeat");
        nextBeat = Time.time + (secondBeat ? Mathf.Max(0.2f, cfg.heartbeatEvery - 0.2f) : 0.2f);
        secondBeat = !secondBeat;
    }

    // The last furyWarnSeconds: the weapons flicker and both controllers tick once a second.
    void FuryWarn()
    {
        float left = furyEndsAt - Time.time;
        if (left > cfg.furyWarnSeconds || left <= 0f) return;
        int sec = Mathf.CeilToInt(left);
        if (sec >= furyTicked) return;
        if (furyTicked > Mathf.CeilToInt(cfg.furyWarnSeconds)) PlayerWeaponGlow.SetPower(cfg.furyColor, 2.2f, LayerCurve.Pulse, 5f);
        furyTicked = sec;
        if (feedback != null) feedback.PulseBoth(cfg.furyWarnHaptic, 0.08f, "fury ending");
    }

    float FuryHit(HitDetection source, MonsterController monster, Vector3 point, float damage)
    {
        MarkPowered(source);
        float boosted = damage * cfg.furyDamageMultiplier;
        PowerDamage += boosted;
        var c = cfg.furyColor;
        Vector3 toMonster = monster.transform.position - HeadPos; toMonster.y = 0f;
        fx.Ring(point, -toMonster, 0.7f, 0.3f, c, 0.045f);
        fx.Burst(point, c, 26, 4f);
        Play(cfg.furyHitClip, 0.55f);
        if (feedback != null) feedback.PulseBoth(cfg.furyHitHaptic, 0.08f, "fury hit");
        furyHits++;
        if (cfg.furyChainEvery > 0 && furyHits % cfg.furyChainEvery == 0)
        {
            // chain shock: bigger ring, a flash, a floor ring and a stronger pulse (feel only, no extra damage)
            FuryChains++;
            fx.Flash(point, c, 0.5f, 0.14f);
            fx.Ring(point, -toMonster, 1.3f, 0.4f, Color.white, 0.05f, 0.03f);
            fx.GroundRing(monster.transform.position, monster.transform.position.y, 1.4f, 0.45f, c, 0.08f);
            if (feedback != null) feedback.PulseBoth(cfg.impactHaptic, 0.16f, 0.45f, 0.2f, 0.5f, "fury chain");
            if (CombatUIController.Instance != null)
                CombatUIController.Instance.ShowCallout(point + Vector3.up * 0.6f, "FURY x" + furyHits, CombatUIController.DamageStyle.FullPower);
        }
        return boosted;
    }

    void EndFury(bool announce)
    {
        FuryActive = false;
        if (furyMonster != null) furyMonster.burstAllowanceScale = 1f;
        furyMonster = null;
        PlayerWeaponGlow.ClearPower();
        if (fx != null) fx.SetAura(false, cfg.furyColor, 0f);
        if (announce)
        {
            if (feedback != null) feedback.PulseBoth(0.35f, 0.08f, 0.15f, 0.3f, 0.4f, "fury ends");
            PlayerViewHud.Announce("FURY SPENT", new Color(1f, 1f, 1f, 0.8f), 1.2f);
        }
        Meter.Release();
    }

    // ───────────────────────── shared ─────────────────────────
    void RequestStagger(MonsterAI ai, float seconds)
    {
        if (seconds <= 0f || ai == null) return;
        pendingStagger = ai; pendingStaggerSeconds = seconds; staggerGiveUp = Time.time + 2.5f;
        TryStagger();
    }

    // As the perfect-clash stagger: wait until the attack that was running has finished, so a swing is never cut mid-way.
    void TryStagger()
    {
        var ai = pendingStagger;
        if (ai == null) return;
        if (!FightOn || Time.time > staggerGiveUp) { pendingStagger = null; return; }
        var c = ai.GetComponent<MonsterController>();
        if (c == null || !c.isAlive) { pendingStagger = null; return; }
        if (ai.CurrentAttack != null || ai.IsStaggered) return;
        pendingStagger = null;
        ai.BeginStagger(pendingStaggerSeconds, 0.6f, ColorOf(LevelPower), 0.15f);
    }

    // Drive the monster straight away from the player by `metres`, eased out over knockbackSeconds, after `delay` (the hit-stop:
    // it freezes, then flies). Each step goes through MonsterAI.SafeStep, so a wall or prop stops it.
    IEnumerator Knockback(MonsterController monster, float metres, float delay)
    {
        if (monster == null || metres <= 0.01f) yield break;
        var ai = monster.GetComponent<MonsterAI>();
        if (delay > 0f) yield return new WaitForSecondsRealtime(delay);
        if (monster == null || !monster.isAlive) yield break;
        Vector3 dir = monster.transform.position - HeadPos; dir.y = 0f;
        if (dir.sqrMagnitude < 1e-4f) dir = HeadFwd; dir.y = 0f;
        dir.Normalize();
        Knockbacks++;
        Vector3 start = monster.transform.position;
        float dur = Mathf.Max(0.05f, cfg.knockbackSeconds), t = 0f, done = 0f;
        while (t < dur && monster != null && monster.isAlive && FightOn)
        {
            // Paused (timeScale 0, deltaTime 0): hold where it is and carry on after the resume. A zero step here used to read as
            // "against a wall" and ended the knockback early.
            if (GamePause.IsPaused || Time.deltaTime <= 0f) { yield return null; continue; }
            t = Mathf.Min(dur, t + Time.deltaTime);
            float k = t / dur, e = 1f - (1f - k) * (1f - k);
            Vector3 step = dir * (metres * e - done);
            if (ai != null) step = ai.SafeStep(step);
            if (step.sqrMagnitude < 1e-8f) break;   // against a wall
            monster.transform.position += step;
            done += Vector3.Dot(step, dir);
            yield return null;
        }
        if (monster != null) { Vector3 d = monster.transform.position - start; d.y = 0f; LastKnockbackDistance = d.magnitude; }
    }

    // The floor height: the monster's feet (the fight arenas are flat), else a ray down past the player's own colliders.
    float FloorUnder(Vector3 p)
    {
        var m = bm != null ? bm.ActiveMonster : null;
        if (m != null) return m.transform.position.y;
        var hits = Physics.RaycastAll(p, Vector3.down, 4f, ~0, QueryTriggerInteraction.Ignore);
        float best = p.y - 1.6f, bestDist = float.MaxValue;
        var player = PlayerHealth.Instance != null ? PlayerHealth.Instance.transform.root : null;
        foreach (var h in hits)
            if ((player == null || !h.collider.transform.IsChildOf(player)) && h.distance < bestDist) { bestDist = h.distance; best = h.point.y; }
        return best;
    }

    static Transform Head()
    {
        var cam = Camera.main;
        if (cam != null) return cam.transform;
        var rig = FindAnyObjectByType<OVRCameraRig>();
        return rig != null && rig.centerEyeAnchor != null ? rig.centerEyeAnchor : null;
    }

    Vector3 HeadPos { get { var h = Head(); return h != null ? h.position : transform.position + Vector3.up * 1.6f; } }
    Vector3 HeadFwd { get { var h = Head(); return h != null ? h.forward : Vector3.forward; } }

    /// <summary>Power sounds started this fight and the last one's name (tests: a one-shot cannot be read back from the source).</summary>
    public int SoundsPlayed { get; private set; }
    public string LastSoundName { get; private set; } = "";

    void Play(AudioClip clip, float volume)
    {
        if (clip == null || sfx == null) return;
        sfx.PlayOneShot(clip, volume * cfg.volume);
        SoundsPlayed++; LastSoundName = clip.name;
    }

    // A short two-note rising chime (generated, so it can never be mistaken for a monster sound already in the game).
    static AudioClip MakeChime()
    {
        const int rate = 44100;
        int n = Mathf.RoundToInt(rate * 0.42f);
        var data = new float[n];
        for (int i = 0; i < n; i++)
        {
            float t = i / (float)rate;
            bool second = t >= 0.13f;
            float f = second ? 1174.66f : 783.99f;
            float local = second ? t - 0.13f : t;
            float env = Mathf.Min(1f, local / 0.006f) * Mathf.Exp(-local * (second ? 7f : 14f));
            data[i] = env * 0.32f * (Mathf.Sin(2f * Mathf.PI * f * t) + 0.35f * Mathf.Sin(4f * Mathf.PI * f * t));
        }
        var clip = AudioClip.Create("SuperpowerReady", n, 1, rate, false);
        clip.SetData(data, 0);
        return clip;
    }
}
