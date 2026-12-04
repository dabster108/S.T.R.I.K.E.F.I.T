// SuperpowerMeter.cs
// Purpose: The rules of the superpower meter, with no Unity scene dependencies (unit tested in SuperpowerCoreTests).
//          - A landed hit charges it, by swing tier (a tap gives nothing, a full swing the most), half for a hit the monster
//            blocked, plus a small bonus for each step of a live combo (capped). A weapon clash (meeting the monster's weapon: a
//            parry) adds a smaller amount, at most once per minSecondsBetweenClashCharges and never past clashMaxCharge: parries
//            can bring the meter to half, the rest has to be earned by landing hits.
//          - Hits closer together than minSecondsBetweenCharges add nothing (two weapons touching the same frame, sweep echoes).
//          - A full meter stays full until the player spends it: it never fires on its own and never overflows.
//          - While a power is running (Locked) nothing charges, so a power cannot pay for the next one.
//          - Spending needs a full meter, a running fight, no pause and the lockout after the last activation to have passed.
// Attach to: nothing (plain class)

using System;

namespace StrikeFit.Superpower
{
    public enum SwingTier { Tap = 0, Light = 1, Medium = 2, Full = 3 }

    [Serializable]
    public struct ChargeRules
    {
        public float tap, light, medium, full;   // meter fraction per landed hit of this tier
        public float blockedMultiplier;          // a hit the monster blocked
        public float comboStepBonus;             // per combo step past the first
        public int comboBonusCap;                // combo steps counted at most
        public float minSecondsBetweenCharges;
        public float clash;                      // a weapon clash (parry)
        public float minSecondsBetweenClashCharges;
        public float clashMaxCharge;             // parries never fill the meter past this
        public float scale;                      // per-level multiplier (longer fights charge slower)

        public static ChargeRules Default => new ChargeRules
        {
            tap = 0f, light = 0.065f, medium = 0.095f, full = 0.125f,
            blockedMultiplier = 0.5f, comboStepBonus = 0.01f, comboBonusCap = 8,
            minSecondsBetweenCharges = 0.12f, clash = 0.03f, minSecondsBetweenClashCharges = 1.2f, clashMaxCharge = 0.5f, scale = 1f,
        };

        public float For(SwingTier t)
        {
            switch (t)
            {
                case SwingTier.Full: return full;
                case SwingTier.Medium: return medium;
                case SwingTier.Light: return light;
                default: return tap;
            }
        }
    }

    public sealed class SuperpowerMeter
    {
        const float Eps = 1e-4f;

        /// <summary>0..1.</summary>
        public float Charge { get; private set; }
        public bool Ready => Charge >= 1f - Eps;
        /// <summary>A power is running: nothing charges.</summary>
        public bool Locked { get; private set; }
        public int Activations { get; private set; }

        float lastChargeAt = float.NegativeInfinity;
        float lastClashAt = float.NegativeInfinity;
        float lockoutUntil = float.NegativeInfinity;

        /// <summary>How much one landed hit adds (0 when it adds nothing). Pure: does not change the meter.</summary>
        public static float Gain(ChargeRules r, SwingTier tier, bool blocked, int combo)
        {
            float g = r.For(tier);
            if (g <= 0f) return 0f;
            if (blocked) g *= r.blockedMultiplier;
            int steps = Math.Min(Math.Max(combo, 1), Math.Max(1, r.comboBonusCap)) - 1;
            g += steps * r.comboStepBonus;
            g *= r.scale <= 0f ? 1f : r.scale;
            return g < 0f ? 0f : g;
        }

        /// <summary>A landed hit at time <paramref name="now"/> (seconds). Returns what was actually added.</summary>
        public float AddHit(ChargeRules r, SwingTier tier, bool blocked, int combo, float now)
        {
            if (Locked || Ready) return 0f;
            if (now - lastChargeAt < r.minSecondsBetweenCharges) return 0f;
            float g = Gain(r, tier, blocked, combo);
            if (g <= 0f) return 0f;
            lastChargeAt = now;
            float before = Charge;
            Charge = Math.Min(1f, Charge + g);
            return Charge - before;
        }

        /// <summary>A weapon clash (parry) at time <paramref name="now"/>. Returns what was actually added.</summary>
        public float AddClash(ChargeRules r, float now)
        {
            if (Locked || Ready || r.clash <= 0f) return 0f;
            float cap = r.clashMaxCharge > 0f ? Math.Min(1f, r.clashMaxCharge) : 1f;
            if (Charge >= cap) return 0f;
            if (now - lastClashAt < r.minSecondsBetweenClashCharges) return 0f;
            lastClashAt = now;
            float before = Charge;
            Charge = Math.Min(cap, Charge + r.clash * (r.scale <= 0f ? 1f : r.scale));
            return Charge - before;
        }

        public bool CanActivate(bool battleActive, bool paused, float now) => Ready && !Locked && battleActive && !paused && now >= lockoutUntil;

        /// <summary>Spend the full meter. True once; the meter empties and stays locked until Release().</summary>
        public bool TryActivate(bool battleActive, bool paused, float now, float lockoutSeconds)
        {
            if (!CanActivate(battleActive, paused, now)) return false;
            Charge = 0f;
            Locked = true;
            Activations++;
            lockoutUntil = now + Math.Max(0f, lockoutSeconds);
            return true;
        }

        /// <summary>The power finished: the meter charges again.</summary>
        public void Release() { Locked = false; }

        /// <summary>A new fight.</summary>
        public void Reset()
        {
            Charge = 0f; Locked = false; Activations = 0;
            lastChargeAt = float.NegativeInfinity; lastClashAt = float.NegativeInfinity; lockoutUntil = float.NegativeInfinity;
        }

        /// <summary>Test / harness hook: set the charge directly (0..1).</summary>
        public void Force(float charge) { Charge = Math.Max(0f, Math.Min(1f, charge)); }
    }
}
