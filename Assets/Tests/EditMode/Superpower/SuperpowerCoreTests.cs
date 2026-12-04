using NUnit.Framework;

namespace StrikeFit.Superpower.Tests
{
    public class SuperpowerMeterTests
    {
        static readonly ChargeRules R = ChargeRules.Default;

        [Test]
        public void Gain_FollowsTheSwingTier_TapGivesNothing()
        {
            Assert.AreEqual(0f, SuperpowerMeter.Gain(R, SwingTier.Tap, false, 1));
            Assert.AreEqual(R.light, SuperpowerMeter.Gain(R, SwingTier.Light, false, 1), 1e-6);
            Assert.AreEqual(R.medium, SuperpowerMeter.Gain(R, SwingTier.Medium, false, 1), 1e-6);
            Assert.AreEqual(R.full, SuperpowerMeter.Gain(R, SwingTier.Full, false, 1), 1e-6);
        }

        [Test]
        public void Gain_BlockedHitsHalf_ComboBonusIsCapped()
        {
            Assert.AreEqual(R.full * 0.5f, SuperpowerMeter.Gain(R, SwingTier.Full, true, 1), 1e-6);
            Assert.AreEqual(R.full + 2 * R.comboStepBonus, SuperpowerMeter.Gain(R, SwingTier.Full, false, 3), 1e-6);
            Assert.AreEqual(SuperpowerMeter.Gain(R, SwingTier.Full, false, R.comboBonusCap),
                            SuperpowerMeter.Gain(R, SwingTier.Full, false, 99), 1e-6);
            Assert.AreEqual(0f, SuperpowerMeter.Gain(R, SwingTier.Tap, false, 99), "a combo of taps still charges nothing");
        }

        [Test]
        public void Gain_LevelScaleApplies()
        {
            var r = R; r.scale = 0.5f;
            Assert.AreEqual(R.full * 0.5f, SuperpowerMeter.Gain(r, SwingTier.Full, false, 1), 1e-6);
        }

        [Test]
        public void AddHit_IgnoresHitsInsideTheMinimumInterval()
        {
            var m = new SuperpowerMeter();
            Assert.Greater(m.AddHit(R, SwingTier.Full, false, 1, 10f), 0f);
            Assert.AreEqual(0f, m.AddHit(R, SwingTier.Full, false, 1, 10.05f), "second weapon in the same instant");
            Assert.Greater(m.AddHit(R, SwingTier.Full, false, 1, 10.5f), 0f);
        }

        [Test]
        public void Meter_FillsToOne_NeverOverflows_AndNeverFiresByItself()
        {
            var m = new SuperpowerMeter();
            float t = 0f;
            for (int i = 0; i < 40; i++) m.AddHit(R, SwingTier.Full, false, 1, t += 1f);
            Assert.IsTrue(m.Ready);
            Assert.AreEqual(1f, m.Charge, 1e-6);
            Assert.AreEqual(0, m.Activations, "full is not the same as used");
        }

        [Test]
        public void Activate_NeedsFullMeter_RunningFight_NoPause()
        {
            var m = new SuperpowerMeter();
            Assert.IsFalse(m.TryActivate(true, false, 1f, 1f), "empty");
            m.Force(1f);
            Assert.IsFalse(m.TryActivate(false, false, 1f, 1f), "no fight");
            Assert.IsFalse(m.TryActivate(true, true, 1f, 1f), "paused");
            Assert.IsTrue(m.TryActivate(true, false, 1f, 1f));
            Assert.AreEqual(0f, m.Charge);
            Assert.IsTrue(m.Locked);
            Assert.AreEqual(1, m.Activations);
        }

        [Test]
        public void Activate_RepeatedPressesSpendOnlyOnce()
        {
            var m = new SuperpowerMeter();
            m.Force(1f);
            Assert.IsTrue(m.TryActivate(true, false, 5f, 1f));
            Assert.IsFalse(m.TryActivate(true, false, 5.01f, 1f));
            Assert.AreEqual(1, m.Activations);
        }

        [Test]
        public void Locked_NothingCharges_UntilReleased_ThenLockoutStillHolds()
        {
            var m = new SuperpowerMeter();
            m.Force(1f);
            m.TryActivate(true, false, 5f, 2f);
            Assert.AreEqual(0f, m.AddHit(R, SwingTier.Full, false, 1, 5.5f), "a power cannot pay for the next one");
            m.Release();
            Assert.Greater(m.AddHit(R, SwingTier.Full, false, 1, 6f), 0f);
            m.Force(1f);
            Assert.IsFalse(m.TryActivate(true, false, 6.5f, 2f), "inside the lockout");
            Assert.IsTrue(m.TryActivate(true, false, 7.1f, 2f));
        }

        [Test]
        public void Clash_ChargesALittle_AtMostOncePerCooldown()
        {
            var m = new SuperpowerMeter();
            Assert.AreEqual(R.clash, m.AddClash(R, 1f), 1e-6);
            Assert.AreEqual(0f, m.AddClash(R, 1f + R.minSecondsBetweenClashCharges * 0.5f), "pressing a weapon on the monster's cannot farm it");
            Assert.AreEqual(R.clash, m.AddClash(R, 1f + R.minSecondsBetweenClashCharges + 0.01f), 1e-6);
            Assert.Less(R.clash, R.full, "a parry is worth less than a full swing that lands");
        }

        [Test]
        public void Clash_NeverFillsPastItsCap_HitsDo()
        {
            var m = new SuperpowerMeter();
            float t = 0f;
            for (int i = 0; i < 200; i++) m.AddClash(R, t += 2f);
            Assert.AreEqual(R.clashMaxCharge, m.Charge, 1e-5, "blocking alone stops at the cap");
            Assert.IsFalse(m.Ready);
            for (int i = 0; i < 20; i++) m.AddHit(R, SwingTier.Full, false, 1, t += 1f);
            Assert.IsTrue(m.Ready, "landed hits take it the rest of the way");
        }

        [Test]
        public void Reset_StartsANewFight()
        {
            var m = new SuperpowerMeter();
            m.Force(1f); m.TryActivate(true, false, 1f, 5f);
            m.Reset();
            Assert.AreEqual(0f, m.Charge);
            Assert.IsFalse(m.Locked);
            Assert.AreEqual(0, m.Activations);
            m.Force(1f);
            Assert.IsTrue(m.TryActivate(true, false, 1.1f, 5f), "the old lockout is gone");
        }
    }
}
