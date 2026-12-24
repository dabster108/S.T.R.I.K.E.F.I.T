// PlayerMotion.cs
// Purpose: How fast the player is really moving across the floor, for the monster's chase (MonsterAI). There is no joystick
//          locomotion, so this is the player's own walking / running / side-stepping in the room: the headset's horizontal
//          movement in the world (CenterEyeAnchor, which also carries any rig movement).
//            - smoothed with a time constant (an exponential average of the velocity), so head sway, a lean into a swing or one
//              tracking hiccup does not make the monster twitch between walking and running;
//            - a dead zone: under DeadZone m/s the player counts as standing (swinging and swaying on the spot is not moving);
//            - tracking jumps (a recentre, a teleport, a frame after a pause) are thrown away instead of reading as a sprint.
//          Read once per frame by whichever script asks first (MonsterAI's chase), as PlayerFacing is.
// Dependencies: OVRCameraRig (found through PlayerHealth), GamePause
// Attach to: nothing (static)

using UnityEngine;

public static class PlayerMotion
{
    /// <summary>Time constant of the smoothing (s): about how long a change takes to show two thirds of its size.</summary>
    public const float SmoothSeconds = 0.3f;
    /// <summary>Below this (m/s) the player is standing: swaying and swinging on the spot.</summary>
    public const float DeadZone = 0.2f;
    /// <summary>A frame step faster than this (m/s) is a tracking jump, not movement.</summary>
    public const float MaxPlausible = 6f;

    static int frame = -1, epoch = -1;
    static OVRCameraRig rig;
    static Vector3 last, vel;
    static bool have;

    /// <summary>Smoothed horizontal velocity of the head (m/s, world).</summary>
    public static Vector3 Velocity => vel;
    /// <summary>Smoothed horizontal speed (m/s); 0 inside the dead zone.</summary>
    public static float Speed { get; private set; }
    /// <summary>Highest Speed since the last Restart (diagnostics).</summary>
    public static float PeakSpeed { get; private set; }
    public static bool Valid => have;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ResetStatics() { frame = -1; epoch = -1; rig = null; have = false; vel = Vector3.zero; Speed = 0f; PeakSpeed = 0f; }

    /// <summary>A new fight: forget the last position and the smoothing.</summary>
    public static void Restart() { have = false; vel = Vector3.zero; Speed = 0f; PeakSpeed = 0f; frame = -1; }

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
        Vector3 p = rig.centerEyeAnchor.position; p.y = 0f;
        float dt = Time.deltaTime;
        if (GamePause.IsPaused || dt <= 0f) return;
        if (!have || epoch != GamePause.Epoch) { last = p; have = true; epoch = GamePause.Epoch; return; }   // first frame / after a resume
        Vector3 raw = (p - last) / dt;
        last = p;
        if (raw.sqrMagnitude > MaxPlausible * MaxPlausible) return;   // a jump: keep the old estimate
        vel = Vector3.Lerp(vel, raw, 1f - Mathf.Exp(-dt / SmoothSeconds));
        float s = vel.magnitude;
        Speed = s < DeadZone ? 0f : s;
        if (Speed > PeakSpeed) PeakSpeed = Speed;
    }

    /// <summary>How fast the player moves away from <paramref name="from"/> (m/s, &lt; 0 = toward it) and across the line to it
    /// (side-stepping round it, always &gt;= 0). Both 0 inside the dead zone.</summary>
    public static void Relative(Vector3 from, Vector3 playerPos, out float away, out float across)
    {
        away = across = 0f;
        if (Speed <= 0f) return;
        Vector3 d = playerPos - from; d.y = 0f;
        if (d.sqrMagnitude < 1e-4f) return;
        d.Normalize();
        away = Vector3.Dot(vel, d);
        across = (vel - d * away).magnitude;
    }
}
