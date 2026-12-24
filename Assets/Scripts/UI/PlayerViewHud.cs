// PlayerViewHud.cs
// Purpose: The fight HUD where the player is actually looking. The combat canvas is fixed in the world 1.3 m ahead and 0.6 m above
//          the eyes, tilted back: a player watching the monster (2.7 m tall at Level 3, 1.5 m away) had to look away from it to read
//          their health, and the panel sat between them and the monster's upper body.
//          This builds a second, small world-space canvas that tags along with the head: it sits belowGazeDegrees under wherever
//          the player looks, distance metres away, and only turns after the gaze has moved more than deadZoneDegrees (then catches up
//          smoothly), so it is steady during normal head movement and is never locked rigidly to the face.
//          Moved onto it (the same objects, so CombatUIController keeps writing to them unchanged):
//            centre   the superpower meter (ring + charge, READY prompt with the button, ARMED / FURY time while a power runs),
//                     the combo above it, power announcements above that;
//            left     your HP bar and number, stamina under it;
//            right    score and time.
//          The enemy's HP bar is not on this HUD: like most VR fighting games it floats in the world beside the monster, on its
//          upper left as the player sees it, about face height (kept near eye level so the 2.7 m Level 3 boss does not make you look
//          up), turned to face you and sized for its distance. It draws on top of everything, so a shoulder, horn or swing never
//          hides it. Reading it means a glance next to the monster, not away from it.
//          The phase marks and guard meter are children of that bar, so they come along unchanged.
//          Both HP bars have a damage trail (as in most fighting games): a hit drops the bar at once, a pale chunk shows what was
//          lost, holds a moment, then drains; the bar flashes white on the hit.
//          Damage, XP, the estimated-kcal readout and the banners stay on the combat canvas (secondary). The HUD shows only while
//          a fight runs and is not paused; the result screen and menus are untouched.
// Dependencies: CombatUIController, BattleManager, SuperpowerController, GamePause, MenuUi
// Attach to: added at runtime to the CombatUIController object of each fight scene

using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

[DefaultExecutionOrder(200)]
public class PlayerViewHud : MonoBehaviour
{
    public static PlayerViewHud Instance { get; private set; }

    [Header("Placement")]
    [Tooltip("Distance from the eyes (m). Comfortable reading distance on Quest is about 0.75 to 1.5 m.")]
    public float distance = 1.0f;
    [Tooltip("How far under the gaze the HUD sits (degrees): the lower-middle of the view. 30 (was 21, 2026-12-23): at 21 the panel " +
             "covered the monster's hips and belly at fighting range; at 30 its top edge (about 24 deg) stays under the monster's hips (L1 22.8, L3 23.3 deg looking ahead).")]
    public float belowGazeDegrees = 30f;
    [Tooltip("The HUD does not move until the gaze has left it by this much (degrees).")]
    public float deadZoneDegrees = 10f;
    [Tooltip("How fast it catches up once it moves (1/s).")]
    public float followSharpness = 5f;
    [Tooltip("World size of one canvas unit (m).")]
    public float unitScale = 0.0009f;
    public bool enabledInFights = true;

    [Header("Enemy HP (beside the monster)")]
    [Tooltip("Gap between the monster's shoulder and the bar's near edge (m).")]
    public float enemyBarGap = 0.22f;
    [Tooltip("The bar never sits more than this far left of the line to the monster (degrees), so a wide boss cannot push it out of view.")]
    public float enemyBarMaxAngle = 22f;
    [Tooltip("Height: this fraction of the monster's head height, then kept within enemyBarBelowEyes / enemyBarAboveEyes of the eyes.")]
    public float enemyBarHeightOfHead = 0.95f;
    public float enemyBarBelowEyes = 0.12f;
    public float enemyBarAboveEyes = 0.3f;
    [Tooltip("World size of one canvas unit at 1.6 m; it grows with distance so the bar keeps its size in view.")]
    public float enemyUnitScale = 0.0014f;
    [Header("Damage trail")]
    public Color trailColor = new Color(1f, 0.93f, 0.72f, 0.9f);
    [Tooltip("How long the lost chunk stays before it drains (s).")]
    public float trailHold = 0.45f;
    [Tooltip("How fast it drains (fraction of the bar per second).")]
    public float trailDrain = 0.7f;

    const float EW = 320f, EH = 74f;

    // A pale chunk behind the fill showing what the last hits took, and a white flash on the fill.
    class HpTrail
    {
        public Slider slider; public RectTransform trail; public Image fill; public Color fillColor;
        public float shown = -1f, holdUntil, flash;
    }
    HpTrail playerTrail, enemyTrail;
    int enemyBarChildren = -1;   // the guard meter / phase marks are added under the bar later: give them the overlay material too
    static Material overlayMat;

    const float W = 520f, H = 230f;   // about 0.47 m at 1 m: narrow enough to sit between the hands in a guard
    static readonly Color Dim = new Color(1f, 1f, 1f, 0.7f);
    static readonly Color PlateColor = new Color(0.02f, 0.02f, 0.03f, 0.42f);

    CombatUIController ui;
    BattleManager bm;
    Canvas canvas;
    CanvasGroup group;
    RectTransform root;
    Image ringBg, ringFill, ringGlow;
    Text ringValue, powerName, powerPrompt, combo, announce, enemyLabel, gainText;
    CanvasGroup gainGroup;
    float shownGainAt = -99f, shownNoChargeAt = -99f, gainUntil, ringPop = 1f, tooSlowAt = -99f, shownTooSlowAt = -99f;
    // weapons the enemy bar must never hide: the monster's weapon colliders and the player's two weapons
    Collider[] monsterWeapons = new Collider[0];
    Collider[] playerWeapons;
    float enemyAlpha = 1f;
    string shownAiTag;
    CanvasGroup announceGroup;
    Canvas enemyCanvas;
    CanvasGroup enemyGroup;
    MonsterController measured;
    float headHeight = 1.7f, shoulderHalf = 0.25f;
    Vector3 enemyPos;
    bool enemyPlaced;
    Quaternion follow;
    bool following, placed;
    float shownCharge = -1f;
    int shownKey = -1;
    int shownCombo = -1;
    float announceUntil;
    float pulse;

    public bool Visible => group != null && group.alpha > 0.5f;
    /// <summary>Degrees between where the HUD is and where it wants to be (test / tuning readout).</summary>
    public float FollowError { get; private set; }
    public bool Following => following;
    public Transform HudTransform => canvas != null ? canvas.transform : null;
    /// <summary>The enemy HP bar's canvas, beside the monster.</summary>
    public Transform EnemyBarTransform => enemyCanvas != null ? enemyCanvas.transform : null;
    /// <summary>A weapon (the monster's or the player's) is behind or in front of the enemy bar in the view: the bar fades.</summary>
    public bool EnemyBarOverWeapon { get; private set; }
    /// <summary>Text under the power ring right now (+N %, SWING HARDER), for tests.</summary>
    public string GainText => gainText != null && gainGroup != null && gainGroup.alpha > 0.05f ? gainText.text : "";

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
        var c = FindAnyObjectByType<CombatUIController>();
        if (c != null && FindAnyObjectByType<BattleManager>() != null && c.GetComponent<PlayerViewHud>() == null) c.gameObject.AddComponent<PlayerViewHud>();
    }

    /// <summary>A short line above the meter (power ready / armed / used). Latest wins.</summary>
    public static void Announce(string text, Color color, float seconds)
    {
        var h = Instance;
        if (h == null || h.announce == null) return;
        h.announce.text = text;
        h.announce.color = color;
        h.announceUntil = Time.unscaledTime + seconds;
        h.announceGroup.alpha = 1f;
        h.announce.transform.localScale = Vector3.one * 1.15f;
    }

    void Awake()
    {
        Instance = this;
        ui = GetComponent<CombatUIController>();
        bm = FindAnyObjectByType<BattleManager>();
    }

    void OnDestroy() { if (Instance == this) Instance = null; }

    void Start()
    {
        if (!enabledInFights || ui == null) return;
        Build();
    }

    void OnEnable() { HitDetection.SwingTooSlow += OnTooSlow; }
    void OnDisable() { HitDetection.SwingTooSlow -= OnTooSlow; }
    // Only a real but weak swing: a weapon held still in a guard that the monster brushes against is not a lazy swing (it reads near
    // 0 m/s), and the nudge comes at most once every tooSlowEvery seconds.
    const float weakSwingFrom = 0.5f, tooSlowEvery = 2.5f;   // from half the counting speed
    void OnTooSlow(HitDetection source, float speed, float min)
    {
        if (speed < min * weakSwingFrom || Time.time - tooSlowAt < tooSlowEvery) return;
        tooSlowAt = Time.time;
    }

    // ───────────────────────── layout ─────────────────────────
    void Build()
    {
        var go = new GameObject("PlayerViewHud", typeof(RectTransform), typeof(Canvas), typeof(CanvasGroup));
        canvas = go.GetComponent<Canvas>();
        canvas.renderMode = RenderMode.WorldSpace;
        canvas.worldCamera = Camera.main;
        canvas.sortingOrder = 20;
        group = go.GetComponent<CanvasGroup>();
        group.alpha = 0f;
        group.interactable = false;
        group.blocksRaycasts = false;
        root = (RectTransform)go.transform;
        root.sizeDelta = new Vector2(W, H);
        root.localScale = Vector3.one * unitScale;

        // two quiet plates behind the bars, so the numbers read against a bright arena
        const float X = 158f, BarW = 186f;
        Plate(new Vector2(-X, -2f), new Vector2(BarW + 18f, 118f));
        Plate(new Vector2(X, -2f), new Vector2(BarW + 18f, 118f));

        // left: you
        Small("YouLabel", "YOU", new Vector2(-X, 40f), BarW, TextAnchor.MiddleLeft, new Color(0.55f, 1f, 0.6f));
        Move(ui.playerHealthSlider, new Vector2(-X, 12f), new Vector2(BarW, 22f));
        playerTrail = AddTrail(ui.playerHealthSlider);
        MoveText(ui.playerHealthText, new Vector2(-X, 40f), new Vector2(BarW, 30f), 22, TextAnchor.MiddleRight);
        Move(ui.staminaSlider, new Vector2(-X, -8f), new Vector2(BarW, 8f));
        MoveText(ui.timerText, new Vector2(-X, -34f), new Vector2(BarW, 28f), 20, TextAnchor.MiddleLeft);
        // right: score
        Small("ScoreLabel", "SCORE", new Vector2(X, 40f), BarW, TextAnchor.MiddleLeft, Dim);
        MoveText(ui.scoreText, new Vector2(X, 4f), new Vector2(BarW, 44f), 34, TextAnchor.MiddleLeft);

        BuildEnemyBar();

        // centre: the superpower meter, with the combo above it
        var meter = MenuUi.Centred(root, "PowerMeter", new Vector2(0f, 6f), new Vector2(112f, 112f));
        var sub = meter.gameObject.AddComponent<Canvas>();   // its own canvas: the ring redraws without rebuilding the bars
        meter.gameObject.AddComponent<CanvasGroup>().blocksRaycasts = false;
        sub.overrideSorting = false;
        var ring = RingSprite();
        ringGlow = Img(meter, "Glow", ring, new Vector2(132f, 132f), new Color(1f, 1f, 1f, 0f));
        ringBg = Img(meter, "Track", ring, new Vector2(104f, 104f), new Color(1f, 1f, 1f, 0.16f));
        ringFill = Img(meter, "Fill", ring, new Vector2(104f, 104f), Color.white);
        ringFill.type = Image.Type.Filled;
        ringFill.fillMethod = Image.FillMethod.Radial360;
        ringFill.fillOrigin = (int)Image.Origin360.Top;
        ringFill.fillClockwise = true;
        ringFill.fillAmount = 0f;
        ringValue = MenuUi.Label(meter, "Value", "", 28, Color.white, TextAnchor.MiddleCenter, new Vector2(0f, 6f), new Vector2(96f, 38f), FontStyle.Bold);
        powerName = MenuUi.Label(meter, "Name", "", 12, Dim, TextAnchor.MiddleCenter, new Vector2(0f, -20f), new Vector2(84f, 18f), FontStyle.Bold);
        powerName.resizeTextForBestFit = true; powerName.resizeTextMinSize = 9; powerName.resizeTextMaxSize = 12;
        powerPrompt = MenuUi.Label(meter, "Prompt", "", 20, Color.white, TextAnchor.MiddleCenter, new Vector2(0f, -76f), new Vector2(200f, 28f), FontStyle.Bold);
        // what the last hit added to the meter, in the prompt's place (the prompt is empty while charging)
        gainText = MenuUi.Label(meter, "Gain", "", 22, Color.white, TextAnchor.MiddleCenter, new Vector2(0f, -76f), new Vector2(240f, 30f), FontStyle.Bold);
        gainGroup = gainText.gameObject.AddComponent<CanvasGroup>();
        gainGroup.alpha = 0f; gainGroup.blocksRaycasts = false;
        var gainOutline = gainText.gameObject.AddComponent<Outline>();
        gainOutline.effectColor = new Color(0f, 0f, 0f, 0.7f);
        gainOutline.effectDistance = new Vector2(1.5f, -1.5f);

        if (ui.comboText == null)
            ui.comboText = MenuUi.Label(root, "Combo", "", 30, new Color(1f, 0.85f, 0.35f), TextAnchor.MiddleCenter, new Vector2(0f, 92f), new Vector2(260f, 38f), FontStyle.Bold);
        else
            MoveText(ui.comboText, new Vector2(0f, 92f), new Vector2(260f, 38f), 30, TextAnchor.MiddleCenter);
        combo = ui.comboText;

        var ann = MenuUi.Centred(root, "Announce", new Vector2(0f, 132f), new Vector2(W, 40f));
        announceGroup = ann.gameObject.AddComponent<CanvasGroup>();
        announceGroup.alpha = 0f;
        announce = MenuUi.Label(ann, "Text", "", 28, Color.white, TextAnchor.MiddleCenter, Vector2.zero, new Vector2(W, 40f), FontStyle.Bold);
        var outline = announce.gameObject.AddComponent<Outline>();
        outline.effectColor = new Color(0f, 0f, 0f, 0.75f);
        outline.effectDistance = new Vector2(2f, -2f);
    }

    // The enemy's own small canvas: label, HP bar (with its phase marks / guard meter children) and the number.
    void BuildEnemyBar()
    {
        var go = new GameObject("EnemyHpBar", typeof(RectTransform), typeof(Canvas), typeof(CanvasGroup));
        enemyCanvas = go.GetComponent<Canvas>();
        enemyCanvas.renderMode = RenderMode.WorldSpace;
        enemyCanvas.worldCamera = Camera.main;
        enemyCanvas.sortingOrder = 19;
        enemyGroup = go.GetComponent<CanvasGroup>();
        enemyGroup.alpha = 0f;
        enemyGroup.interactable = false;
        enemyGroup.blocksRaycasts = false;
        var er = (RectTransform)go.transform;
        er.sizeDelta = new Vector2(EW, EH);
        er.localScale = Vector3.one * enemyUnitScale;
        var plate = MenuUi.Panel(er, "Plate", Vector2.zero, new Vector2(EW, EH), PlateColor);
        plate.raycastTarget = false;
        const float BW = EW - 24f;
        // top row: who (left) and the HP number (right); the bar under it; the guard meter hangs under the bar
        enemyLabel = MenuUi.Label(er, "EnemyLabel", "ENEMY", 20, new Color(1f, 0.55f, 0.5f), TextAnchor.MiddleLeft, new Vector2(0f, 19f), new Vector2(BW, 28f), FontStyle.Bold);
        // Level 3 Expert: the tag is part of the label; the number loses its "Enemy" prefix (the label says it)
        ui.aiTagInHealthText = false;
        ui.compactMonsterHealthText = true;
        ui.SetMonsterAiTag(ui.MonsterAiTag);
        MoveTo(ui.monsterHealthSlider, er, new Vector2(0f, -9f), new Vector2(BW, 24f));
        MoveTextTo(ui.monsterHealthText, er, new Vector2(0f, 19f), new Vector2(BW, 28f), 20, TextAnchor.MiddleRight);
        enemyTrail = AddTrail(ui.monsterHealthSlider);
        // on top of the monster: no depth test (drawn in the overlay queue, so it simply covers a shoulder or a swing)
        var mat = OverlayMaterial();
        if (mat != null) foreach (var g in go.GetComponentsInChildren<Graphic>(true)) g.material = mat;
    }

    static Material OverlayMaterial()
    {
        if (overlayMat != null) return overlayMat;
        overlayMat = Resources.Load<Material>("UI_NoDepth");   // StrikeFit/UI Overlay No Depth (ZTest Always)
        return overlayMat;   // missing: null = the default UI material (depth-tested), still works
    }

    HpTrail AddTrail(Slider s)
    {
        if (s == null || s.fillRect == null) return null;
        var fill = s.fillRect;
        var go = new GameObject("DamageTrail", typeof(RectTransform), typeof(Image));
        var rt = (RectTransform)go.transform;
        rt.SetParent(fill.parent, false);
        rt.SetSiblingIndex(fill.GetSiblingIndex());   // behind the fill
        rt.anchorMin = fill.anchorMin; rt.anchorMax = fill.anchorMax;
        rt.offsetMin = fill.offsetMin; rt.offsetMax = fill.offsetMax;
        var img = go.GetComponent<Image>();
        img.color = trailColor;
        img.raycastTarget = false;
        var fi = fill.GetComponent<Image>();
        return new HpTrail { slider = s, trail = rt, fill = fi, fillColor = fi != null ? fi.color : Color.white };
    }

    void UpdateTrail(HpTrail t, float dt)
    {
        if (t == null || t.slider == null) return;
        float range = t.slider.maxValue - t.slider.minValue;
        float v = range > 0f ? Mathf.Clamp01((t.slider.value - t.slider.minValue) / range) : 0f;
        float end = t.trail.anchorMax.x;
        if (t.shown < 0f) end = v;                         // first frame
        else if (v < t.shown - 1e-4f)                      // a hit: hold the chunk from where the bar was, flash the fill
        {
            end = Mathf.Max(end, t.shown);
            t.holdUntil = Time.time + trailHold;
            t.flash = 1f;
        }
        t.shown = v;
        if (Time.time >= t.holdUntil) end = Mathf.MoveTowards(end, v, trailDrain * dt);
        end = Mathf.Max(end, v);                           // a heal: the trail never shows below the bar
        if (!Mathf.Approximately(end, t.trail.anchorMax.x)) { var a = t.trail.anchorMax; a.x = end; t.trail.anchorMax = a; }
        if (t.fill != null && t.flash > 0f)
        {
            t.flash = Mathf.MoveTowards(t.flash, 0f, dt * 5f);
            t.fill.color = Color.Lerp(t.fillColor, Color.white, t.flash * 0.85f);
        }
    }

    void Plate(Vector2 pos, Vector2 size)
    {
        var p = MenuUi.Panel(root, "Plate", pos, size, PlateColor);
        p.raycastTarget = false;
    }

    Text Small(string name, string text, Vector2 pos, float width, TextAnchor align, Color color)
    {
        return MenuUi.Label(root, name, text, 18, color, align, pos, new Vector2(width, 26f), FontStyle.Bold);
    }

    void Move(Slider s, Vector2 pos, Vector2 size) { MoveTo(s, root, pos, size); }

    void MoveTo(Slider s, RectTransform parent, Vector2 pos, Vector2 size)
    {
        if (s == null) return;
        var rt = (RectTransform)s.transform;
        rt.SetParent(parent, false);
        rt.anchorMin = rt.anchorMax = rt.pivot = new Vector2(0.5f, 0.5f);
        rt.anchoredPosition = pos;
        rt.sizeDelta = size;
        rt.localRotation = Quaternion.identity;
        rt.localScale = Vector3.one;
        if (s.handleRect != null) s.handleRect.gameObject.SetActive(false);   // a display bar, nothing to drag
        s.interactable = false;
        foreach (var g in s.GetComponentsInChildren<Graphic>(true)) g.raycastTarget = false;
    }

    void MoveText(Text t, Vector2 pos, Vector2 size, int fontSize, TextAnchor align) { MoveTextTo(t, root, pos, size, fontSize, align); }

    void MoveTextTo(Text t, RectTransform parent, Vector2 pos, Vector2 size, int fontSize, TextAnchor align)
    {
        if (t == null) return;
        var rt = (RectTransform)t.transform;
        rt.SetParent(parent, false);
        rt.anchorMin = rt.anchorMax = rt.pivot = new Vector2(0.5f, 0.5f);
        rt.anchoredPosition = pos;
        rt.sizeDelta = size;
        rt.localRotation = Quaternion.identity;
        rt.localScale = Vector3.one;
        t.fontSize = fontSize;
        t.resizeTextForBestFit = true;
        t.resizeTextMinSize = Mathf.Max(10, fontSize - 8);
        t.resizeTextMaxSize = fontSize;
        t.alignment = align;
        t.horizontalOverflow = HorizontalWrapMode.Wrap;
        t.verticalOverflow = VerticalWrapMode.Truncate;
        t.raycastTarget = false;
        if (t.GetComponent<Outline>() == null)
        {
            var o = t.gameObject.AddComponent<Outline>();
            o.effectColor = new Color(0f, 0f, 0f, 0.6f);
            o.effectDistance = new Vector2(1.5f, -1.5f);
        }
    }

    static Image Img(Transform parent, string name, Sprite sprite, Vector2 size, Color color)
    {
        var rt = MenuUi.Centred(parent, name, Vector2.zero, size);
        var img = rt.gameObject.AddComponent<Image>();
        img.sprite = sprite;
        img.color = color;
        img.raycastTarget = false;
        return img;
    }

    static Sprite ringSprite;
    static Sprite RingSprite()
    {
        if (ringSprite != null) return ringSprite;
        const int n = 128;
        var tex = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear, name = "HudRing" };
        var px = new Color32[n * n];
        float c = (n - 1) * 0.5f;
        for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
            {
                float r = Mathf.Sqrt((x - c) * (x - c) + (y - c) * (y - c)) / c;   // 0 centre .. 1 edge
                float a = Mathf.Clamp01((1f - r) * 40f) * Mathf.Clamp01((r - 0.78f) * 40f);
                px[y * n + x] = new Color32(255, 255, 255, (byte)(a * 255f));
            }
        tex.SetPixels32(px);
        tex.Apply(false, true);
        ringSprite = Sprite.Create(tex, new Rect(0, 0, n, n), new Vector2(0.5f, 0.5f), 100f);
        return ringSprite;
    }

    // ───────────────────────── per frame ─────────────────────────
    void LateUpdate()
    {
        if (canvas == null) return;
        bool fight = bm != null && bm.IsBattleActive && !bm.OutcomeHandled && !GamePause.IsPaused;
        float target = fight ? 1f : 0f;
        // Game time during a fight (the HUD hides while paused, when it would stop); unscaled only if time is frozen.
        float dt = Time.deltaTime > 0f ? Time.deltaTime : Time.unscaledDeltaTime;
        group.alpha = Mathf.MoveTowards(group.alpha, target, dt * 4f);
        PlaceEnemyBar(fight, dt);
        if (group.alpha <= 0f) { placed = false; return; }

        Place(dt);
        UpdateAiTag();
        UpdatePower(dt);
        UpdateAnnounce(dt);
        UpdateTrail(playerTrail, dt);
        if (combo != null)
        {
            int k = XPManager.Instance != null ? XPManager.Instance.CurrentCombo : 0;
            if (k != shownCombo) { shownCombo = k; combo.transform.localScale = Vector3.one * (k >= 2 ? 1.18f : 1f); }
            combo.transform.localScale = Vector3.Lerp(combo.transform.localScale, Vector3.one, 1f - Mathf.Exp(-10f * dt));
        }
    }

    // Tag-along: the HUD's direction lags the gaze, catches up once the gaze leaves the dead zone, and always faces the eyes.
    void Place(float dt)
    {
        var cam = Camera.main;
        if (cam == null) return;
        var head = cam.transform;
        Vector3 fwd = head.forward;
        if (Mathf.Abs(Vector3.Dot(fwd, Vector3.up)) > 0.995f) fwd = head.up * -Mathf.Sign(Vector3.Dot(fwd, Vector3.up));
        var gaze = Quaternion.LookRotation(fwd, Vector3.up);   // no roll
        var targetRot = gaze * Quaternion.Euler(belowGazeDegrees, 0f, 0f);
        if (!placed) { follow = targetRot; placed = true; following = false; }
        float off = Quaternion.Angle(follow, targetRot);
        FollowError = off;
        if (off > deadZoneDegrees) following = true;
        if (following)
        {
            follow = Quaternion.Slerp(follow, targetRot, 1f - Mathf.Exp(-followSharpness * dt));
            if (off < 1.5f) following = false;
        }
        Vector3 pos = head.position + follow * Vector3.forward * distance;
        var t = canvas.transform;
        t.position = pos;
        t.rotation = Quaternion.LookRotation(pos - head.position, Vector3.up);
    }

    // Beside the monster, on its left as the player sees it: past its shoulder, about chest height, facing the eyes.
    void PlaceEnemyBar(bool fight, float dt)
    {
        if (enemyCanvas == null) return;
        var mon = bm != null ? bm.ActiveMonster : null;
        var cam = Camera.main;
        bool show = fight && mon != null && mon.isAlive && mon.gameObject.activeInHierarchy && cam != null;
        enemyGroup.alpha = Mathf.MoveTowards(enemyGroup.alpha, show ? enemyAlpha : 0f, dt * 4f);
        if (!show) { if (enemyGroup.alpha <= 0f) enemyPlaced = false; return; }
        if (mon != measured) Measure(mon);
        UpdateTrail(enemyTrail, dt);
        var hpBar = ui.monsterHealthSlider != null ? ui.monsterHealthSlider.transform : null;
        if (hpBar != null && hpBar.childCount != enemyBarChildren)
        {
            enemyBarChildren = hpBar.childCount;
            var mat = OverlayMaterial();
            if (mat != null) foreach (var g in hpBar.GetComponentsInChildren<Graphic>(true)) g.material = mat;
        }

        Vector3 eye = cam.transform.position, m = mon.transform.position;
        Vector3 to = m - eye; to.y = 0f;
        float dist = to.magnitude;
        if (dist < 0.05f) return;
        Vector3 dir = to / dist;
        Vector3 left = new Vector3(-dir.z, 0f, dir.x);   // the player's left, looking at the monster
        // past the shoulder and half the bar (0.45 m wide at 1.6 m), but never more than enemyBarMaxAngle off the line to the monster
        float scale = enemyUnitScale * Mathf.Clamp(dist / 1.6f, 0.85f, 1.8f);
        float halfBar = EW * 0.5f * scale;
        float side = Mathf.Min(shoulderHalf + enemyBarGap + halfBar, dist * Mathf.Tan(enemyBarMaxAngle * Mathf.Deg2Rad));
        Vector3 target = m + left * side - dir * 0.15f;   // a little in front of the body plane, so an arm passes behind it
        target.y = Mathf.Clamp(m.y + headHeight * enemyBarHeightOfHead, eye.y - enemyBarBelowEyes, eye.y + enemyBarAboveEyes);
        enemyPos = enemyPlaced ? Vector3.Lerp(enemyPos, target, 1f - Mathf.Exp(-8f * dt)) : target;   // smooth: steps and lunges do not jerk it
        enemyPlaced = true;
        var t = enemyCanvas.transform;
        t.position = enemyPos;
        Vector3 look = enemyPos - eye;
        if (look.sqrMagnitude > 1e-4f) t.rotation = Quaternion.LookRotation(look, Vector3.up);
        t.localScale = Vector3.one * scale;

        // A weapon in the bar's patch of the view (the monster's axe or sword on a wide swing, or the player's own weapon held up
        // there): the bar drops to a faint outline so the weapon stays visible, and comes back when it has passed.
        EnemyBarOverWeapon = WeaponUnderBar(eye, t);
        float wantAlpha = EnemyBarOverWeapon ? 0.28f : 1f;
        enemyAlpha = Mathf.MoveTowards(enemyAlpha, wantAlpha, dt * (EnemyBarOverWeapon ? 10f : 3f));
        if (enemyGroup.alpha > enemyAlpha) enemyGroup.alpha = enemyAlpha;
    }

    bool WeaponUnderBar(Vector3 eye, Transform bar)
    {
        if (playerWeapons == null)
        {
            var pc = PlayerCombat.Instance;
            var list = new System.Collections.Generic.List<Collider>();
            if (pc != null)
            {
                if (pc.weaponTransform != null) list.AddRange(pc.weaponTransform.GetComponentsInChildren<Collider>(true));
                if (pc.offhandWeaponTransform != null) list.AddRange(pc.offhandWeaponTransform.GetComponentsInChildren<Collider>(true));
            }
            playerWeapons = list.ToArray();
        }
        var mon = measured;
        var mai = mon != null ? mon.GetComponent<MonsterAI>() : null;
        bool monsterSwinging = mon != null && (mon.isAttacking || (mai != null && mai.CurrentAttack != null));
        if (monsterSwinging && AnyUnder(monsterWeapons, eye, bar)) return true;
        // the player's weapons only while they swing (resting in a guard under the bar is not worth hiding the enemy's HP for)
        var player = PlayerCombat.Instance;
        float dt = Time.deltaTime;
        bool swinging = false;
        if (player != null && dt > 0f)
        {
            swinging |= Fast(player.weaponTransform, ref lastMain, dt);
            swinging |= Fast(player.offhandWeaponTransform, ref lastOff, dt);
        }
        return swinging && AnyUnder(playerWeapons, eye, bar);
    }

    Vector3 lastMain, lastOff;
    static bool Fast(Transform t, ref Vector3 last, float dt)
    {
        if (t == null) return false;
        Vector3 p = t.position;
        bool fast = last != Vector3.zero && (p - last).sqrMagnitude > (1.5f * dt) * (1.5f * dt);   // over 1.5 m/s
        last = p;
        return fast;
    }

    // A collider's centre or either end of its box, seen from the eye, falls on the bar (with a margin).
    static bool AnyUnder(Collider[] cols, Vector3 eye, Transform bar)
    {
        if (cols == null) return false;
        Vector3 fwd = bar.forward, centre = bar.position;
        float half = EW * 0.5f + 30f, halfH = EH * 0.5f + 24f;
        for (int i = 0; i < cols.Length; i++)
        {
            var c = cols[i];
            if (c == null || !c.enabled || !c.gameObject.activeInHierarchy) continue;
            var b = c.bounds;
            for (int k = 0; k < 3; k++)
            {
                Vector3 p = k == 0 ? b.center : k == 1 ? b.min : b.max;
                Vector3 d = p - eye;
                float den = Vector3.Dot(d, fwd);
                if (den <= 1e-4f) continue;
                float s = Vector3.Dot(centre - eye, fwd) / den;
                Vector3 local = bar.InverseTransformPoint(eye + d * s);
                if (Mathf.Abs(local.x) < half && Mathf.Abs(local.y) < halfH) return true;
            }
        }
        return false;
    }

    // Head height and shoulder width of this monster (once per monster): from the humanoid rig, else its renderers.
    void Measure(MonsterController mon)
    {
        measured = mon;
        enemyPlaced = false;
        int weaponLayer = LayerMask.NameToLayer("MonsterWeapon");
        var wl = new System.Collections.Generic.List<Collider>();
        foreach (var c in mon.GetComponentsInChildren<Collider>(true)) if (c.gameObject.layer == weaponLayer) wl.Add(c);
        monsterWeapons = wl.ToArray();
        var anim = mon.GetComponentInChildren<Animator>();
        Vector3 root = mon.transform.position;
        if (anim != null && anim.isHuman)
        {
            var head = anim.GetBoneTransform(HumanBodyBones.Head);
            var la = anim.GetBoneTransform(HumanBodyBones.LeftUpperArm);
            var ra = anim.GetBoneTransform(HumanBodyBones.RightUpperArm);
            if (head != null) headHeight = Mathf.Max(0.5f, head.position.y - root.y);
            if (la != null && ra != null) shoulderHalf = Mathf.Clamp(Vector3.Distance(la.position, ra.position) * 0.5f + 0.12f, 0.15f, 0.9f);
            return;
        }
        var rs = mon.GetComponentsInChildren<Renderer>();
        if (rs.Length == 0) return;
        Bounds b = rs[0].bounds;
        for (int i = 1; i < rs.Length; i++) b.Encapsulate(rs[i].bounds);
        headHeight = Mathf.Max(0.5f, b.max.y - root.y - 0.15f);
        shoulderHalf = Mathf.Clamp(Mathf.Min(b.extents.x, b.extents.z), 0.15f, 0.9f);
    }

    void UpdatePower(float dt)
    {
        var sp = SuperpowerController.Instance;
        bool on = sp != null && sp.LevelPower != SuperpowerController.Power.None && SuperpowerConfig.Get().enabledInFights;
        if (ringFill.transform.parent.gameObject.activeSelf != on) ringFill.transform.parent.gameObject.SetActive(on);
        if (!on) return;

        Color col = sp.ColorOf(sp.LevelPower);
        // What the ring says, as a number: the strings are built only when it changes (no garbage per frame).
        float fill;
        int state, number = 0;
        bool ready = sp.Meter.Ready && !sp.Running;
        if (sp.FuryActive)
        {
            float total = Mathf.Max(0.1f, SuperpowerConfig.Get().furySeconds);
            fill = sp.FuryRemaining / total;
            state = 1; number = Mathf.CeilToInt(sp.FuryRemaining);
        }
        else if (sp.StrikeArmed) { fill = 1f; state = 2; }
        else if (sp.BlastRunning) { fill = 1f; state = 3; }
        else if (ready) { fill = 1f; state = 4; }
        else { fill = sp.Meter.Charge; state = 5; number = Mathf.FloorToInt(sp.Meter.Charge * 100f); }
        int key = state * 1000 + number;
        if (key != shownKey)
        {
            shownKey = key;
            string value, prompt;
            switch (state)
            {
                case 1: value = number + "s"; prompt = "FURY"; break;
                case 2: value = "ARMED"; prompt = "LAND A HIT"; break;
                case 3: value = "BLAST"; prompt = ""; break;
                case 4: value = "READY"; prompt = "PRESS " + sp.ButtonLabel; break;
                default: value = number + "%"; prompt = ""; break;
            }
            ringValue.text = value; ringValue.fontSize = value.Length > 4 ? 20 : 28;
            if (powerPrompt.text != prompt) powerPrompt.text = prompt;
        }

        // smooth the visible fill (a hit adds a step; the ring sweeps to it)
        shownCharge = shownCharge < 0f ? fill : Mathf.MoveTowards(shownCharge, fill, dt * 1.6f);
        ringFill.fillAmount = shownCharge;
        bool hot = ready || sp.Running;
        pulse += dt * (hot ? 6f : 0f);
        float wave = hot ? 0.5f + 0.5f * Mathf.Sin(pulse) : 0f;
        ringFill.color = hot ? Color.Lerp(col, Color.white, 0.25f * wave) : Color.Lerp(new Color(0.75f, 0.75f, 0.78f), col, 0.55f);
        var g = col; g.a = hot ? 0.25f + 0.35f * wave : 0f;
        ringGlow.color = g;
        ringGlow.transform.localScale = Vector3.one * (hot ? 1f + 0.06f * wave : 1f);
        // almost ready: the ring breathes (slowly, softly), so the last hits feel close
        bool almost = !hot && state == 5 && sp.Meter.Charge >= SuperpowerConfig.Get().almostReadyAt;
        if (almost)
        {
            pulse += dt * 3f;
            float w = 0.5f + 0.5f * Mathf.Sin(pulse);
            var ag = col; ag.a = 0.12f + 0.18f * w;
            ringGlow.color = ag;
        }
        UpdateGain(sp, state, col, dt);
        ringValue.color = hot ? col : Color.white;
        powerPrompt.color = col;
        string name = SuperpowerController.NameOf(sp.LevelPower);
        if (powerName.text != name) powerName.text = name;
    }

    // +N % under the ring for every hit that charged the meter (a full swing shows bigger and brighter: harder swings fill it
    // faster, and the player sees it); SWING HARDER when a hit or a contact was too weak to count. Strings only change on an event.
    void UpdateGain(SuperpowerController sp, int state, Color col, float dt)
    {
        if (gainText == null) return;
        var cfg = SuperpowerConfig.Get();
        bool charging = state == 5 && cfg.showChargeGain;
        if (charging && sp.LastGainAt != shownGainAt && sp.LastGainAt > 0f)
        {
            shownGainAt = sp.LastGainAt;
            int pct = Mathf.Max(1, Mathf.RoundToInt(sp.LastGain * 100f));
            bool full = sp.LastGainTier == StrikeFit.Superpower.SwingTier.Full;
            gainText.text = sp.LastGainWasParry ? "+" + pct + "%  PARRY" : full ? "+" + pct + "%  FULL POWER" : "+" + pct + "%";
            gainText.fontSize = full ? 24 : 21;
            gainText.color = full ? Color.Lerp(col, Color.white, 0.35f) : sp.LastGainTier == StrikeFit.Superpower.SwingTier.Medium ? col : new Color(0.85f, 0.85f, 0.88f);
            gainText.transform.localScale = Vector3.one * (full ? 1.3f : 1.15f);
            gainUntil = Time.unscaledTime + 0.9f;
            ringPop = full ? 1.12f : 1.06f;
        }
        else if (charging && (sp.LastNoChargeAt != shownNoChargeAt || tooSlowAt != shownTooSlowAt) && Time.unscaledTime > gainUntil - 0.3f)
        {
            bool tooSlow = tooSlowAt != shownTooSlowAt;
            shownNoChargeAt = sp.LastNoChargeAt; shownTooSlowAt = tooSlowAt;
            gainText.text = tooSlow ? "TOO SLOW  ·  SWING HARDER" : "SWING HARDER";
            gainText.fontSize = 20;
            gainText.color = new Color(1f, 0.72f, 0.45f);
            gainText.transform.localScale = Vector3.one * 1.1f;
            gainUntil = Time.unscaledTime + 1.1f;
        }
        else { shownGainAt = sp.LastGainAt; shownNoChargeAt = sp.LastNoChargeAt; shownTooSlowAt = tooSlowAt; }
        float left = gainUntil - Time.unscaledTime;
        gainGroup.alpha = charging && left > 0f ? Mathf.Clamp01(left / 0.3f) : 0f;
        gainText.transform.localScale = Vector3.Lerp(gainText.transform.localScale, Vector3.one, 1f - Mathf.Exp(-12f * dt));
        ringPop = Mathf.Lerp(ringPop, 1f, 1f - Mathf.Exp(-10f * dt));
        ringFill.transform.parent.localScale = Vector3.one * ringPop;
    }

    // "ENEMY  ·  EXPERT AI" (Level 3 Expert), or "AI OFFLINE" after the model switched itself off; plain "ENEMY" otherwise.
    void UpdateAiTag()
    {
        string tag = ui != null ? ui.MonsterAiTag : "";
        if (tag == shownAiTag || enemyLabel == null) return;
        shownAiTag = tag;
        bool offline = !string.IsNullOrEmpty(tag) && tag.StartsWith("AI offline");
        enemyLabel.text = string.IsNullOrEmpty(tag) ? "ENEMY" : offline ? "ENEMY  ·  AI OFFLINE" : "ENEMY  ·  " + tag.ToUpperInvariant();
        enemyLabel.color = string.IsNullOrEmpty(tag) ? new Color(1f, 0.55f, 0.5f) : offline ? new Color(0.75f, 0.75f, 0.75f) : new Color(0.85f, 0.55f, 1f);
    }

    void UpdateAnnounce(float dt)
    {
        if (announceGroup == null || announceGroup.alpha <= 0f) return;
        announce.transform.localScale = Vector3.Lerp(announce.transform.localScale, Vector3.one, 1f - Mathf.Exp(-12f * dt));
        if (Time.unscaledTime > announceUntil) announceGroup.alpha = Mathf.MoveTowards(announceGroup.alpha, 0f, dt * 3f);
    }
}
