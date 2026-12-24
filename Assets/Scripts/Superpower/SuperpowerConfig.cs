// SuperpowerConfig.cs
// Purpose: Every superpower number in one asset (Resources/SuperpowerConfig): how the meter charges, which button spends it, and
//          the three level powers (Level 1 Power Strike, Level 2 Shockwave Blast, Level 3 Ultimate Fury) with their colours,
//          sounds and haptics. SuperpowerController reads it; nothing is hard-coded there.
// Dependencies: StrikeFit.Superpower (ChargeRules)
// Attach to: nothing (asset; created by Editor/SuperpowerSetup)

using StrikeFit.Superpower;
using UnityEngine;

[CreateAssetMenu(menuName = "StrikeFit/Superpower Config", fileName = "SuperpowerConfig")]
public class SuperpowerConfig : ScriptableObject
{
    public enum PowerButton { AOrX, AOnly, XOnly }

    [Header("Master")]
    public bool enabledInFights = true;

    [Header("Charging (landed hits only)")]
    public ChargeRules charge = ChargeRules.Default;
    [Tooltip("Charge multiplier per level (Easy, Medium, Hard). Longer fights charge slower so a power stays a moment, not a habit.")]
    public Vector3 levelChargeScale = new Vector3(1f, 1f, 0.7f);

    [Header("Activation")]
    [Tooltip("A on the right controller and / or X on the left. Neither is used during a fight (B / Y pauses, triggers and grips hold " +
             "the weapons), so the power never clashes with swinging.")]
    public PowerButton button = PowerButton.AOrX;
    [Tooltip("No second activation for this long after one (s).")]
    public float lockoutSeconds = 1f;

    [Header("Level 1 · Power Strike: the next landed hit is a charged blow")]
    public float strikeDamageMultiplier = 2.5f;
    [Tooltip("A guarding monster has its guard shattered by the charged blow (the normal guard-break stagger).")]
    public bool strikeBreaksGuard = true;
    [Tooltip("Stagger after the blow lands (waits for a running attack to finish, never cuts a swing).")]
    public float strikeStaggerSeconds = 1.1f;
    [Tooltip("Shockwave ring radius at the impact (m, visual).")]
    public float strikeRingRadius = 1.4f;
    public Color strikeColor = new Color(1f, 0.74f, 0.2f);
    [Tooltip("The blow drives the monster back this far (m, over knockbackSeconds; walls stop it).")]
    public float strikeKnockback = 0.6f;
    [Tooltip("The monster freezes this long on the blow (s, monster only: the head and hands never freeze).")]
    public float strikeHitStop = 0.13f;

    [Header("Level 2 · Shockwave Blast: an energy wave from the player")]
    public float blastRadius = 4.5f;
    [Tooltip("Damage as a fraction of the monster's max HP when it is inside the wave.")]
    [Range(0f, 0.3f)] public float blastDamageFraction = 0.08f;
    public float blastStaggerSeconds = 1.4f;
    [Tooltip("The monster's next attack is pushed back by this long (s).")]
    public float blastDeferAttackSeconds = 2.5f;
    [Tooltip("How long the wave takes to reach its radius (s); the damage lands when it reaches the monster.")]
    public float blastExpandSeconds = 0.55f;
    public Color blastColor = new Color(0.3f, 0.85f, 1f);
    [Tooltip("The power gathers in before it is released (s): a ring closes in on the player, then the wave goes out.")]
    public float blastGatherSeconds = 0.3f;
    [Tooltip("The wave throws the monster back this far (m; walls stop it).")]
    public float blastKnockback = 1.2f;
    public float blastHitStop = 0.1f;

    [Header("Level 3 · Ultimate Fury: a short powered-up state")]
    public float furySeconds = 8f;
    public float furyDamageMultiplier = 1.75f;
    [Tooltip("The Level 3 burst limit (MonsterController.maxDamagePerSecondFraction) is raised by this factor during Fury, so the " +
             "extra damage is not shown as RESISTED. The phase-shift resistance and the single-hit cap still apply.")]
    public float furyBurstAllowance = 1.75f;
    public Color furyColor = new Color(1f, 0.23f, 0.11f);
    [Tooltip("The roar that starts Fury staggers the monster (s), so the barrage has an opening. A knockback (m) is possible but " +
             "off by default: it moves the monster out of reach just when the player wants to hit it most.")]
    public float furyOpeningKnockback = 0f;
    public float furyOpeningStagger = 0.8f;
    [Tooltip("Every Nth hit during Fury sets off a chain shock (bigger ring, flash, a stronger pulse). Visual / feel only. 0 = off.")]
    public int furyChainEvery = 4;
    [Tooltip("The last seconds of Fury warn: the weapons flicker and a tick on both controllers each second.")]
    public float furyWarnSeconds = 2f;

    [Header("Shared impact")]
    [Tooltip("How long a knockback takes (s), eased out.")]
    public float knockbackSeconds = 0.28f;

    [Header("Audio (optional; a missing clip is simply skipped)")]
    [Tooltip("Played once when the meter fills. Empty = a short chime generated at runtime.")]
    public AudioClip readyClip;
    public AudioClip strikeArmClip;
    public AudioClip strikeImpactClip;
    public AudioClip blastClip;
    public AudioClip furyStartClip;
    public AudioClip furyHitClip;
    [Range(0f, 1f)] public float volume = 0.9f;

    [Header("Haptics (amplitude 0..1, seconds)")]
    [Tooltip("Both controllers, twice, when the meter fills. Pulses under about 0.05 s or 0.2 amplitude are hard to feel on Quest controllers.")]
    public float readyHaptic = 0.6f;
    public float readyHapticSeconds = 0.08f;
    public float activateHaptic = 0.9f;
    public float activateHapticSeconds = 0.18f;
    public float impactHaptic = 1f;
    [Tooltip("Heartbeat on both controllers while a power runs (Power Strike armed, Ultimate Fury): the player feels it is on. 0 = off.")]
    public float heartbeatHaptic = 0.35f;
    [Tooltip("Seconds between heartbeats (two soft beats each).")]
    public float heartbeatEvery = 0.9f;
    [Tooltip("Every landed hit during Ultimate Fury (both controllers).")]
    public float furyHitHaptic = 1f;
    [Tooltip("One tick a second over the last seconds of Fury.")]
    public float furyWarnHaptic = 0.55f;

    [Header("Feedback while charging (the meter must feel earned)")]
    [Tooltip("The HUD shows what each landed hit added (+N %), bigger for a full swing, and SWING HARDER for a swing too weak to count.")]
    public bool showChargeGain = true;
    [Tooltip("Crossing this charge gives a light tick on both controllers and the ring starts to breathe: almost ready.")]
    [Range(0.5f, 0.95f)] public float almostReadyAt = 0.75f;
    public float almostHaptic = 0.32f;

    [Header("Effects")]
    [Tooltip("Particle material for the bursts and rings (vertex-coloured; the hit sparks material ships in the build).")]
    public Material fxMaterial;

    public float ScaleFor(DifficultyLevel level)
    {
        switch (level)
        {
            case DifficultyLevel.Medium: return levelChargeScale.y;
            case DifficultyLevel.Hard: return levelChargeScale.z;
            default: return levelChargeScale.x;
        }
    }

    static SuperpowerConfig cached;
    public static SuperpowerConfig Get()
    {
        if (cached != null) return cached;
        cached = Resources.Load<SuperpowerConfig>("SuperpowerConfig");
        if (cached == null) cached = CreateInstance<SuperpowerConfig>();
        return cached;
    }
}
