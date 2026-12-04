// FacingMath.cs
// Purpose: Where "in front of the player" is, as plain functions (EditMode tests in FacingMathTests):
//            - BodyYaw: the player's body heading from the head's yaw and the direction from the head to the midpoint of the two
//              controllers (the arms hold the weapons in front of the chest), so a glance alone moves it less than a turn of the body.
//            - HeadingFilter: a steady heading. A change smaller than deadZone is ignored, a larger one must persist for holdSeconds
//              before it is followed, then it is followed at `rate` deg/s. Head sway, a look at the HUD or a quick glance never
//              moves the monster; turning to face another way does, smoothly.
//            - StepTowardFront: the next angle around the player a monster should head for (at most maxStep degrees at a time), so
//              a monster behind the player walks round to the front instead of through them.
// Dependencies: none
// Attach to: nothing

namespace StrikeFit.Defense
{
    public static class FacingMath
    {
        /// <summary>Signed difference b - a in degrees, wrapped to [-180, 180).</summary>
        public static float DeltaAngle(float a, float b)
        {
            float d = (b - a) % 360f;
            if (d >= 180f) d -= 360f;
            if (d < -180f) d += 360f;
            return d;
        }

        /// <summary>Blend of the head yaw and the hands' yaw (both degrees), weighted toward the head by (1 - handWeight).</summary>
        public static float BodyYaw(float headYaw, float handsYaw, bool handsValid, float handWeight)
        {
            if (!handsValid || handWeight <= 0f) return headYaw;
            float d = DeltaAngle(headYaw, handsYaw);
            if (d > 75f || d < -75f) return headYaw;   // hands behind / beside the head (a wide swing): not a body direction
            return headYaw + d * (handWeight > 1f ? 1f : handWeight);
        }

        /// <summary>The next target angle (degrees from the player's front, + to the right) for a monster now at
        /// <paramref name="angle"/>: toward 0 by at most <paramref name="maxStep"/>.</summary>
        public static float StepTowardFront(float angle, float maxStep)
        {
            float a = angle;
            if (a > maxStep) return a - maxStep;
            if (a < -maxStep) return a + maxStep;
            return 0f;
        }
    }

    public struct HeadingFilter
    {
        public const float Settle = 2f;   // a started turn is followed until it is within this (deg)

        public float Yaw { get; private set; }
        public bool Initialised { get; private set; }
        public bool Following { get; private set; }
        float heldFor;

        public void Reset(float yaw) { Yaw = Wrap(yaw); Initialised = true; heldFor = 0f; Following = false; }

        /// <summary>Feed one raw yaw (degrees). Returns the filtered yaw. A change must exceed deadZone for holdSeconds to start a
        /// turn; a started turn is then followed at `rate` until it is within Settle degrees (not just back inside the dead zone,
        /// which left the front ~20 deg behind the player).</summary>
        public float Step(float rawYaw, float dt, float deadZone, float holdSeconds, float rate)
        {
            if (!Initialised) { Reset(rawYaw); return Yaw; }
            float d = FacingMath.DeltaAngle(Yaw, rawYaw);
            float abs = d < 0f ? -d : d;
            if (!Following)
            {
                if (abs <= deadZone) { heldFor = 0f; return Yaw; }
                heldFor += dt;
                if (heldFor < holdSeconds) return Yaw;
                Following = true;
            }
            if (abs <= Settle) { Following = false; heldFor = 0f; return Yaw; }
            float step = rate * dt;
            Yaw = Wrap(Yaw + (d > 0f ? 1f : -1f) * (step < abs ? step : abs));
            return Yaw;
        }

        static float Wrap(float y)
        {
            y %= 360f;
            if (y < 0f) y += 360f;
            return y;
        }
    }
}
