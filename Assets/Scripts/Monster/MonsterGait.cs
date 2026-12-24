// MonsterGait.cs
// Purpose: Legs that walk and run while the monster chases the player. None of the three monsters has a walk or run clip (the
//          project's mocap is attacks, idles and hits only), so a moving monster used to glide in its idle pose. This adds a
//          procedural stride on top of whatever the Animator plays, after it, every frame:
//            - thighs swing forward / back in opposite phase, the knee bends on the forward swing, the foot rolls, the hips bob and
//              the upper body leans a little into the run;
//            - the step rate follows the real ground speed (the root's own movement, smoothed) over a stride scaled to the monster's
//              leg length, so the feet keep pace with the ground instead of skating;
//            - moving sideways (stepping round to the player's front while facing them) blends into a side step: the legs swing
//              out and in about the forward axis instead of forward and back;
//            - it fades in and out with the speed (weight 0 when standing, and during an attack, guard or stagger, whose clips own
//              the body), so the Animator's own pose is untouched whenever the monster is not moving.
//          Upper body, arms and weapons stay with the Animator (attack-ready idle), so it reads as a combat walk / run.
//          The Animator rewrites every bone each frame, so nothing accumulates.
// Dependencies: MonsterAI (LocomotionSpeed, LocomotionRunning, WalkSpeed), a humanoid Animator
// Attach to: added at runtime by MonsterAI.Start to humanoid monsters

using UnityEngine;

[DefaultExecutionOrder(150)]   // after MonsterAI's movement (same frame), before the guard / weapon IK (they touch arms only)
public class MonsterGait : MonoBehaviour
{
    [Header("Stride (degrees)")]
    public float walkThighSwing = 24f;
    public float runThighSwing = 38f;
    public float walkKneeBend = 30f;
    public float runKneeBend = 62f;
    public float footRoll = 14f;
    [Header("Body")]
    [Tooltip("Hip bob as a fraction of leg length.")]
    public float hipBob = 0.035f;
    public float runLean = 9f;
    [Tooltip("Stride length as a fraction of leg length (walk); runs take longer strides.")]
    public float strideOfLeg = 0.95f;
    public float runStrideScale = 1.35f;
    [Tooltip("How fast the gait fades in / out (1/s).")]
    public float blendRate = 6f;
    [Tooltip("Side step: how far the thighs swing out (degrees).")]
    public float sideSwing = 16f;
    [Header("Footsteps")]
    [Tooltip("A low thud at every foot strike (generated, 3D at the monster): soft when it walks, heavy when it runs at you.")]
    public bool footsteps = true;
    [Range(0f, 1f)] public float walkStepVolume = 0.32f;
    [Range(0f, 1f)] public float runStepVolume = 0.85f;

    MonsterAI ai;
    MonsterController ctrl;
    Animator anim;
    Vector3 lastPos, vel;
    bool havePos;
    float sideBlend;
    Transform hips, spine, lThigh, rThigh, lShin, rShin, lFoot, rFoot;
    float legLength = 1f;
    float phase, weight, runBlend;
    int lastStep = -1;
    AudioSource stepSource;
    static AudioClip stepClip;
    /// <summary>Footsteps played this fight (tests).</summary>
    public int StepsPlayed { get; private set; }

    public float Weight => weight;
    public float Phase => phase;

    void Start()
    {
        ai = GetComponent<MonsterAI>();
        ctrl = GetComponent<MonsterController>();
        anim = GetComponentInChildren<Animator>();
        if (anim == null || !anim.isHuman) { enabled = false; return; }
        hips = anim.GetBoneTransform(HumanBodyBones.Hips);
        spine = anim.GetBoneTransform(HumanBodyBones.Spine);
        lThigh = anim.GetBoneTransform(HumanBodyBones.LeftUpperLeg);
        rThigh = anim.GetBoneTransform(HumanBodyBones.RightUpperLeg);
        lShin = anim.GetBoneTransform(HumanBodyBones.LeftLowerLeg);
        rShin = anim.GetBoneTransform(HumanBodyBones.RightLowerLeg);
        lFoot = anim.GetBoneTransform(HumanBodyBones.LeftFoot);
        rFoot = anim.GetBoneTransform(HumanBodyBones.RightFoot);
        if (hips == null || lThigh == null || rThigh == null || lShin == null || rShin == null) { enabled = false; return; }
        legLength = Mathf.Max(0.3f, Vector3.Distance(lThigh.position, lShin.position) + (lFoot != null ? Vector3.Distance(lShin.position, lFoot.position) : 0.4f));
        if (footsteps)
        {
            stepSource = gameObject.AddComponent<AudioSource>();
            stepSource.playOnAwake = false; stepSource.spatialBlend = 1f; stepSource.rolloffMode = AudioRolloffMode.Logarithmic;
            stepSource.minDistance = 1.5f; stepSource.maxDistance = 18f; stepSource.dopplerLevel = 0f;
            if (stepClip == null) stepClip = MakeStep();
        }
    }

    void LateUpdate()
    {
        if (ai == null) return;
        float dt = Time.deltaTime;
        if (dt <= 0f) return;
        // The root's own movement this frame (the chase, the step round to the front), smoothed so a one-frame push does not stride.
        Vector3 p = transform.position;
        Vector3 v = havePos ? (p - lastPos) / dt : Vector3.zero;
        lastPos = p; havePos = true;
        v.y = 0f;
        bool owned = ai.IsBusy || ai.holdActions || (ctrl != null && (ctrl.isAttacking || !ctrl.isAlive));   // a clip owns the body
        if (owned || v.sqrMagnitude > 36f) v = Vector3.zero;   // > 6 m/s is a correction, not a step
        vel = Vector3.Lerp(vel, v, 1f - Mathf.Exp(-8f * dt));
        float fwd = Vector3.Dot(vel, transform.forward), side = Vector3.Dot(vel, transform.right);
        float speed = vel.magnitude;
        sideBlend = Mathf.MoveTowards(sideBlend, speed > 0.05f ? Mathf.Abs(side) / (Mathf.Abs(fwd) + Mathf.Abs(side) + 1e-4f) : sideBlend, 4f * dt);
        float walk = Mathf.Max(0.05f, ai.WalkSpeed);
        float targetW = Mathf.Clamp01(speed / (walk * 0.6f));
        weight = Mathf.MoveTowards(weight, targetW, blendRate * dt);
        runBlend = Mathf.MoveTowards(runBlend, ai.LocomotionRunning ? 1f : 0f, 3f * dt);
        if (weight <= 0.001f) { phase = 0f; lastStep = -1; return; }

        // one full cycle = two steps = two strides
        float stride = legLength * strideOfLeg * Mathf.Lerp(1f, runStrideScale, runBlend);
        phase += Mathf.PI * (speed / Mathf.Max(0.1f, stride)) * dt;
        if (phase > Mathf.PI * 2f) phase -= Mathf.PI * 2f;
        // a foot strikes the ground twice per cycle (phase 0 and pi)
        int step = phase < Mathf.PI ? 0 : 1;
        if (step != lastStep)
        {
            if (lastStep >= 0 && weight > 0.6f && stepSource != null && stepClip != null)
            {
                float k = Mathf.Clamp01((speed - walk) / Mathf.Max(0.1f, walk * 1.5f));
                stepSource.pitch = Mathf.Clamp(1.15f / Mathf.Sqrt(legLength), 0.7f, 1.3f) * Random.Range(0.93f, 1.06f);
                stepSource.PlayOneShot(stepClip, Mathf.Lerp(walkStepVolume, runStepVolume, Mathf.Max(k, runBlend)) * weight);
                StepsPlayed++;
            }
            lastStep = step;
        }

        float forwardShare = 1f - sideBlend;
        float thigh = Mathf.Lerp(walkThighSwing, runThighSwing, runBlend) * weight * forwardShare;
        float knee = Mathf.Lerp(walkKneeBend, runKneeBend, runBlend) * weight;
        Vector3 right = transform.right;

        Leg(lThigh, lShin, lFoot, phase, thigh, knee, right);
        Leg(rThigh, rShin, rFoot, phase + Mathf.PI, thigh, knee, right);
        if (sideBlend > 0.01f)
        {
            // side step: the legs open and close about the forward axis, the lead leg (toward the movement) reaching out first
            float sgn = side >= 0f ? 1f : -1f;
            float open = sideSwing * weight * sideBlend * Mathf.Sin(phase);
            Vector3 fwdAxis = transform.forward;
            lThigh.rotation = Quaternion.AngleAxis(open * sgn, fwdAxis) * lThigh.rotation;
            rThigh.rotation = Quaternion.AngleAxis(open * sgn, fwdAxis) * rThigh.rotation;
        }

        // hips: down at each foot strike, up mid-stance (twice per cycle); lean into a run
        float bob = -Mathf.Abs(Mathf.Cos(phase)) * hipBob * legLength * weight;
        hips.position += Vector3.up * (bob + hipBob * legLength * 0.5f * weight);
        if (spine != null && runBlend > 0.01f)
            spine.rotation = Quaternion.AngleAxis(runLean * runBlend * weight, right) * spine.rotation;
    }

    // A short, low thud: a falling 70 -> 45 Hz body with a soft click on top (generated, so no asset is needed).
    static AudioClip MakeStep()
    {
        const int rate = 44100;
        int n = Mathf.RoundToInt(rate * 0.22f);
        var data = new float[n];
        var rng = new System.Random(7);
        float ph = 0f, lp = 0f;
        for (int i = 0; i < n; i++)
        {
            float t = i / (float)rate;
            float f = Mathf.Lerp(70f, 45f, t / 0.22f);
            ph += 2f * Mathf.PI * f / rate;
            float body = Mathf.Sin(ph) * Mathf.Exp(-t * 22f) * Mathf.Min(1f, t / 0.003f);
            float noise = (float)(rng.NextDouble() * 2.0 - 1.0);
            lp += (noise - lp) * 0.08f;
            float click = lp * Mathf.Exp(-t * 90f);
            data[i] = 0.85f * body + 0.6f * click;
        }
        var clip = AudioClip.Create("MonsterStep", n, 1, rate, false);
        clip.SetData(data, 0);
        return clip;
    }

    // sin > 0: the leg swings forward (and the knee bends to clear the ground); sin < 0: it pushes back, nearly straight.
    void Leg(Transform thighBone, Transform shin, Transform foot, float p, float thighAmp, float kneeAmp, Vector3 right)
    {
        float s = Mathf.Sin(p);
        // forward swing = foot moves to +forward = negative rotation about the monster's right axis
        thighBone.rotation = Quaternion.AngleAxis(-s * thighAmp, right) * thighBone.rotation;
        float bend = kneeAmp * Mathf.Max(0f, Mathf.Sin(p + 0.9f)) * Mathf.Max(0f, Mathf.Sin(p + 0.9f));
        shin.rotation = Quaternion.AngleAxis(bend, right) * shin.rotation;
        if (foot != null) foot.rotation = Quaternion.AngleAxis(-Mathf.Cos(p) * footRoll * (thighAmp / Mathf.Max(1f, runThighSwing)), right) * foot.rotation;
    }
}
