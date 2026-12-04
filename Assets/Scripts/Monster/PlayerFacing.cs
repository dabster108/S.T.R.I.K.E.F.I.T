// PlayerFacing.cs
// Purpose: Which way the player is facing in the arena: the "front" the monster positions itself in. Before, the monster kept the
//          world line it spawned on (the arena's +Z through the head), so a player whose natural forward was turned from it, or who
//          turned during the fight, had the monster fighting from the side (measured: turned 40 deg right, it fought from 43 deg left).
//          Read from the XR rig itself, once per frame, by whichever monster script asks first:
//            - the headset's yaw (CenterEyeAnchor), blended with the direction from the head to the midpoint of the controllers
//              (FacingMath.BodyYaw), so a glance alone moves it less than a turn of the body;
//            - filtered (HeadingFilter): changes under deadZone are ignored, larger ones must last holdSeconds, then are followed at
//              rate deg/s. Head sway, a look at the HUD or the weapons and a quick glance never move the monster.
//          Before the first fight frame (or without a rig) Heading is the arena's forward, so nothing changes from before.
// Dependencies: OVRCameraRig (found through PlayerHealth), StrikeFit.Defense (FacingMath, HeadingFilter)
// Attach to: nothing (static)

using StrikeFit.Defense;
using UnityEngine;

public static class PlayerFacing
{
    public const float DeadZone = 20f;
    public const float HoldSeconds = 0.5f;
    public const float Rate = 90f;
    public const float HandWeight = 0.35f;

    static HeadingFilter filter;
    static int frame = -1;
    static OVRCameraRig rig;

    /// <summary>Horizontal unit vector the player faces (filtered).</summary>
    public static Vector3 Heading { get; private set; } = Vector3.forward;
    /// <summary>True once it has been read from a rig this fight.</summary>
    public static bool Valid { get; private set; }
    /// <summary>The head position (world).</summary>
    public static Vector3 Head { get; private set; }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ResetStatics() { filter = default; frame = -1; rig = null; Valid = false; Heading = Vector3.forward; }

    /// <summary>Start a new fight from where the player faces now (no smoothing from the last fight).</summary>
    public static void Restart()
    {
        filter = default;
        frame = -1;
        Valid = false;
        Tick();
    }

    /// <summary>Update once per frame (cheap when called again in the same frame).</summary>
    public static void Tick()
    {
        if (frame == Time.frameCount) return;
        frame = Time.frameCount;
        if (rig == null)
        {
            rig = PlayerHealth.Instance != null ? PlayerHealth.Instance.GetComponent<OVRCameraRig>() : null;
            if (rig == null) rig = Object.FindAnyObjectByType<OVRCameraRig>();
            if (rig == null || rig.centerEyeAnchor == null) return;
        }
        var head = rig.centerEyeAnchor;
        Head = head.position;
        Vector3 f = head.forward; f.y = 0f;
        if (f.sqrMagnitude < 1e-4f) f = head.up * -Mathf.Sign(head.forward.y);   // looking straight up / down
        f.y = 0f;
        if (f.sqrMagnitude < 1e-6f) return;
        float headYaw = Mathf.Atan2(f.x, f.z) * Mathf.Rad2Deg;

        bool handsOk = rig.leftHandAnchor != null && rig.rightHandAnchor != null;
        float handsYaw = headYaw;
        if (handsOk)
        {
            Vector3 mid = (rig.leftHandAnchor.position + rig.rightHandAnchor.position) * 0.5f - head.position; mid.y = 0f;
            handsOk = mid.sqrMagnitude > 0.01f;   // hands at least 10 cm in front of / beside the head
            if (handsOk) handsYaw = Mathf.Atan2(mid.x, mid.z) * Mathf.Rad2Deg;
        }
        float raw = FacingMath.BodyYaw(headYaw, handsYaw, handsOk, HandWeight);
        float yaw = filter.Initialised ? filter.Step(raw, Time.deltaTime, DeadZone, HoldSeconds, Rate) : Init(raw);
        float r = yaw * Mathf.Deg2Rad;
        Heading = new Vector3(Mathf.Sin(r), 0f, Mathf.Cos(r));
        Valid = true;
    }

    static float Init(float raw) { filter.Reset(raw); return filter.Yaw; }

    /// <summary>Where <paramref name="pos"/> is around the player: degrees from the player's front (+ = to the player's right).</summary>
    public static float AngleFromFront(Vector3 pos)
    {
        Vector3 rel = pos - Head; rel.y = 0f;
        if (rel.sqrMagnitude < 1e-6f) return 0f;
        return Vector3.SignedAngle(Heading, rel, Vector3.up);
    }

    /// <summary>The point at <paramref name="radius"/> from the head, <paramref name="angle"/> degrees from the front (+ right), at
    /// height <paramref name="y"/>.</summary>
    public static Vector3 PointAround(float angle, float radius, float y)
    {
        Vector3 d = Quaternion.AngleAxis(angle, Vector3.up) * Heading;
        Vector3 p = Head + d * radius;
        p.y = y;
        return p;
    }
}
