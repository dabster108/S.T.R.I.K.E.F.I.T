// SuperpowerFx.cs
// Purpose: The superpower visuals, built once per fight scene from one vertex-coloured particle material (SuperpowerConfig.fxMaterial,
//          the hit sparks material, so the shader ships in the build):
//            - Ring(): an expanding, fading energy ring (LineRenderer, pooled): the Power Strike impact, the Shockwave Blast wave, the
//              Fury activation and each Fury hit;
//            - Burst(): a spray of sparks (one pooled ParticleSystem, Emit only);
//            - Flash(): a soft bright core at an impact (one big short particle: no realtime light, cheap on Quest);
//            - GroundRing(): a ring flat on the floor round a point (the shock reaching the ground);
//            - Ring(shrink: true): a ring closing in (a power gathering before it is released);
//            - SetAura(): embers streaming off every held weapon while a power is armed or running (one emitter per weapon, built
//              lazily, rate 0 when off).
//          Everything is additive-looking colour on a transparent material, short-lived, and never covers the player's view: rings
//          are thin, bursts are small and nothing is attached to the head.
// Dependencies: HitDetection (to find the held weapons)
// Attach to: created by SuperpowerController

using System.Collections.Generic;
using UnityEngine;

public class SuperpowerFx : MonoBehaviour
{
    const int RingSegments = 72;

    Material mat;
    ParticleSystem burst, flash;
    readonly List<FxRing> rings = new List<FxRing>();
    readonly Dictionary<HitDetection, ParticleSystem> auras = new Dictionary<HitDetection, ParticleSystem>();

    public int RingsPlayed { get; private set; }
    public int BurstsPlayed { get; private set; }
    public bool AuraOn { get; private set; }

    public static SuperpowerFx Create(Transform parent, Material material)
    {
        var go = new GameObject("SuperpowerFx");
        go.transform.SetParent(parent, false);
        var fx = go.AddComponent<SuperpowerFx>();
        fx.mat = material;
        fx.burst = fx.MakeEmitter("Burst", go.transform, 400, true);
        fx.flash = fx.MakeEmitter("Flash", go.transform, 24, true);
        var fm = fx.flash.main;
        fm.gravityModifier = 0f;
        fm.startSpeed = 0f;
        var fs = fx.flash.shape; fs.enabled = false;
        var fsz = fx.flash.sizeOverLifetime;
        fsz.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.EaseInOut(0f, 0.55f, 1f, 1.25f));   // blooms out as it fades
        return fx;
    }

    // ───────────────────────── rings ─────────────────────────

    /// <summary>A ring at <paramref name="centre"/> facing <paramref name="normal"/>, growing to <paramref name="radius"/> over
    /// <paramref name="seconds"/> while it fades. <paramref name="delay"/> holds it hidden first (a second ring behind the first).</summary>
    public void Ring(Vector3 centre, Vector3 normal, float radius, float seconds, Color color, float width, float delay = 0f, bool shrink = false)
    {
        FxRing r = null;
        for (int i = 0; i < rings.Count; i++) if (!rings[i].gameObject.activeSelf) { r = rings[i]; break; }
        if (r == null)
        {
            var go = new GameObject("PowerRing");
            go.transform.SetParent(transform, false);
            var lr = go.AddComponent<LineRenderer>();
            lr.useWorldSpace = false;
            lr.loop = true;
            lr.positionCount = RingSegments;
            lr.sharedMaterial = mat;
            lr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            lr.receiveShadows = false;
            lr.alignment = LineAlignment.View;
            lr.numCapVertices = 0;
            for (int i = 0; i < RingSegments; i++)
            {
                float a = i * Mathf.PI * 2f / RingSegments;
                lr.SetPosition(i, new Vector3(Mathf.Cos(a), Mathf.Sin(a), 0f));
            }
            r = go.AddComponent<FxRing>();
            r.line = lr;
            rings.Add(r);
        }
        r.transform.position = centre;
        r.transform.rotation = Quaternion.LookRotation(normal.sqrMagnitude > 1e-6f ? normal.normalized : Vector3.forward);
        r.Play(radius, seconds, color, width, delay, shrink);
        RingsPlayed++;
    }

    /// <summary>A ring lying on the floor (at <paramref name="floorY"/>) round <paramref name="at"/>.</summary>
    public void GroundRing(Vector3 at, float floorY, float radius, float seconds, Color color, float width, float delay = 0f)
    {
        at.y = floorY + 0.03f;
        Ring(at, Vector3.up, radius, seconds, color, width, delay);
    }

    /// <summary>A soft bright core at <paramref name="at"/>, <paramref name="size"/> m across, gone in <paramref name="seconds"/>.</summary>
    public void Flash(Vector3 at, Color color, float size, float seconds)
    {
        if (flash == null) return;
        var ep = new ParticleSystem.EmitParams
        {
            position = at, applyShapeToPosition = false, velocity = Vector3.zero,
            startSize = size, startLifetime = seconds, startColor = Color.Lerp(color, Color.white, 0.55f)
        };
        flash.Emit(ep, 1);
        ep.startSize = size * 1.8f; ep.startLifetime = seconds * 1.4f; ep.startColor = new Color(color.r, color.g, color.b, 0.55f);
        flash.Emit(ep, 1);
        FlashesPlayed++;
    }

    public int FlashesPlayed { get; private set; }

    // ───────────────────────── bursts ─────────────────────────

    /// <summary><paramref name="count"/> sparks from <paramref name="at"/>, flying out at about <paramref name="speed"/> m/s.</summary>
    public void Burst(Vector3 at, Color color, int count, float speed)
    {
        if (burst == null) return;
        var ep = new ParticleSystem.EmitParams { applyShapeToPosition = true };
        burst.transform.position = at;
        var main = burst.main;
        main.startSpeed = new ParticleSystem.MinMaxCurve(speed * 0.4f, speed);
        for (int i = 0; i < count; i++)
        {
            ep.startColor = Color.Lerp(color, Color.white, Random.value * 0.45f);
            burst.Emit(ep, 1);
        }
        BurstsPlayed++;
    }

    // ───────────────────────── weapon auras ─────────────────────────

    /// <summary>Embers off every active player weapon (on) or none (off).</summary>
    public void SetAura(bool on, Color color, float rate)
    {
        AuraOn = on;
        if (on)
        {
            foreach (var hd in FindObjectsByType<HitDetection>(FindObjectsInactive.Exclude))
            {
                if (auras.ContainsKey(hd) || hd.GetComponentInParent<MonsterController>() != null) continue;
                auras[hd] = MakeEmitter("Aura", hd.transform, 160, false);
            }
        }
        foreach (var kv in auras)
        {
            if (kv.Value == null) continue;
            var em = kv.Value.emission;
            em.rateOverTime = on && kv.Key != null && kv.Key.isActiveAndEnabled ? rate : 0f;
            var main = kv.Value.main;
            main.startColor = new ParticleSystem.MinMaxGradient(color, Color.Lerp(color, Color.white, 0.5f));
        }
    }

    ParticleSystem MakeEmitter(string name, Transform parent, int max, bool burstStyle)
    {
        var go = new GameObject(name);
        go.transform.SetParent(parent, false);
        var ps = go.AddComponent<ParticleSystem>();
        ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        var main = ps.main;
        main.playOnAwake = false;
        main.loop = !burstStyle;
        main.maxParticles = max;
        main.simulationSpace = ParticleSystemSimulationSpace.World;
        main.startLifetime = burstStyle ? new ParticleSystem.MinMaxCurve(0.35f, 0.8f) : new ParticleSystem.MinMaxCurve(0.25f, 0.5f);
        main.startSize = burstStyle ? new ParticleSystem.MinMaxCurve(0.025f, 0.065f) : new ParticleSystem.MinMaxCurve(0.012f, 0.03f);
        main.startSpeed = burstStyle ? 3f : new ParticleSystem.MinMaxCurve(0.05f, 0.35f);
        main.gravityModifier = burstStyle ? 0.6f : -0.15f;   // sparks fall, embers rise
        var em = ps.emission;
        em.rateOverTime = 0f;
        var shape = ps.shape;
        shape.shapeType = burstStyle ? ParticleSystemShapeType.Sphere : ParticleSystemShapeType.Box;
        shape.radius = 0.06f;
        if (!burstStyle) shape.scale = new Vector3(0.05f, 0.05f, 0.5f);   // along the weapon's length
        var col = ps.colorOverLifetime;
        col.enabled = true;
        var g = new Gradient();
        g.SetKeys(new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                  new[] { new GradientAlphaKey(1f, 0f), new GradientAlphaKey(0.8f, 0.5f), new GradientAlphaKey(0f, 1f) });
        col.color = g;
        var sz = ps.sizeOverLifetime;
        sz.enabled = true;
        sz.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0f, 1f, 1f, 0.2f));
        var r = go.GetComponent<ParticleSystemRenderer>();
        r.sharedMaterial = mat;
        r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        r.receiveShadows = false;
        if (!burstStyle) ps.Play();   // runs at rate 0 until SetAura turns it on
        return ps;
    }

    /// <summary>One pooled ring: grows with an ease-out, thins and fades.</summary>
    class FxRing : MonoBehaviour
    {
        public LineRenderer line;
        float radius, seconds, width, delay, t;
        bool shrink;
        Color color;

        public void Play(float r, float s, Color c, float w, float d, bool closing)
        {
            radius = r; seconds = Mathf.Max(0.05f, s); color = c; width = w; delay = d; t = 0f; shrink = closing;
            transform.localScale = Vector3.one * 0.01f;
            line.widthMultiplier = 0f;
            gameObject.SetActive(true);
        }

        void Update()
        {
            t += Time.deltaTime;
            float k = (t - delay) / seconds;
            if (k < 0f) { line.widthMultiplier = 0f; return; }
            if (k >= 1f) { gameObject.SetActive(false); return; }
            var c = color;
            if (shrink)
            {
                // closing in: accelerates toward the centre, fades in then out
                float e2 = k * k;
                transform.localScale = Vector3.one * Mathf.Lerp(radius, 0.05f, e2);
                line.widthMultiplier = width * (0.4f + 0.6f * k);
                c.a = color.a * Mathf.Sin(k * Mathf.PI);
                line.startColor = line.endColor = c;
                return;
            }
            float e = 1f - (1f - k) * (1f - k) * (1f - k);
            transform.localScale = Vector3.one * Mathf.Lerp(0.05f, radius, e);
            line.widthMultiplier = width * (1f - 0.7f * k);
            c.a = color.a * (1f - k) * (1f - k * 0.3f);
            line.startColor = line.endColor = c;
        }
    }
}
