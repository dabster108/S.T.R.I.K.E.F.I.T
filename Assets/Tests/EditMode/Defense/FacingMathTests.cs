using NUnit.Framework;
using StrikeFit.Defense;

namespace StrikeFit.Defense.Tests
{
    public class FacingMathTests
    {
        [Test]
        public void DeltaAngle_WrapsAround()
        {
            Assert.AreEqual(20f, FacingMath.DeltaAngle(350f, 10f), 1e-4);
            Assert.AreEqual(-20f, FacingMath.DeltaAngle(10f, 350f), 1e-4);
            Assert.AreEqual(-180f, FacingMath.DeltaAngle(0f, 180f), 1e-4);
        }

        [Test]
        public void BodyYaw_LeansTowardTheHands_IgnoresHandsOutToTheSide()
        {
            Assert.AreEqual(10f, FacingMath.BodyYaw(0f, 30f, true, 1f / 3f), 1e-4);
            Assert.AreEqual(0f, FacingMath.BodyYaw(0f, 120f, true, 0.35f), 1e-4, "a wide swing is not a body turn");
            Assert.AreEqual(0f, FacingMath.BodyYaw(0f, 30f, false, 0.35f), 1e-4);
        }

        [Test]
        public void HeadingFilter_IgnoresSwayAndGlances()
        {
            var f = new HeadingFilter(); f.Reset(0f);
            for (int i = 0; i < 100; i++) f.Step(i % 2 == 0 ? 12f : -12f, 0.02f, 20f, 0.5f, 90f);
            Assert.AreEqual(0f, f.Yaw, 1e-4, "head sway inside the dead zone");
            for (int i = 0; i < 20; i++) f.Step(60f, 0.02f, 20f, 0.5f, 90f);   // a 0.4 s glance
            Assert.AreEqual(0f, f.Yaw, 1e-4, "a short glance");
        }

        [Test]
        public void HeadingFilter_FollowsATurnSmoothly()
        {
            var f = new HeadingFilter(); f.Reset(0f);
            float prev = 0f, maxStep = 0f;
            for (int i = 0; i < 200; i++)
            {
                f.Step(60f, 0.02f, 20f, 0.5f, 90f);
                float d = FacingMath.DeltaAngle(prev, f.Yaw); if (d > maxStep) maxStep = d; prev = f.Yaw;
            }
            Assert.Greater(f.Yaw, 50f, "turned to face the new way");
            Assert.LessOrEqual(maxStep, 90f * 0.02f + 1e-3f, "never faster than the rate");
        }

        [Test]
        public void HeadingFilter_SettlesOnTheNewHeading_NotAtTheDeadZoneEdge()
        {
            var f = new HeadingFilter(); f.Reset(0f);
            for (int i = 0; i < 300; i++) f.Step(40f, 0.02f, 20f, 0.5f, 90f);
            Assert.AreEqual(40f, f.Yaw, HeadingFilter.Settle + 1e-3, "a 40 deg turn ends facing 40 deg (the old filter stopped at 20)");
            Assert.IsFalse(f.Following);
        }

        [Test]
        public void StepTowardFront_GoesRoundNotThrough()
        {
            Assert.AreEqual(120f, FacingMath.StepTowardFront(180f, 60f), 1e-4);
            Assert.AreEqual(-30f, FacingMath.StepTowardFront(-90f, 60f), 1e-4);
            Assert.AreEqual(0f, FacingMath.StepTowardFront(25f, 60f), 1e-4);
        }
    }
}
