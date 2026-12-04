// ResultScreen.cs
// Purpose: The end-of-fight panel (Victory and Defeat), in four pages instead of one crowded board. CombatUIController.ShowResultExtras
//          calls Show(); the panel is widened to most of the combat canvas and filled from EngagementTracker's result plus the
//          per-fight tallies that already exist (XPManager, BattleStats, SuperpowerController). Nothing here is invented: a value the
//          game does not track is not shown.
//            1 OVERVIEW  the score (NEW BEST ribbon only when an existing best on this level was beaten), the outcome line (time and
//                        medal on a win, the enemy's HP left on a defeat), the highlight of the fight, the rank and its effort bar;
//            2 COMBAT    hits landed, damage dealt, best combo (and perfect clashes), full-power share, damage taken, superpower use;
//            3 FITNESS   estimated energy, fight time and active minutes, peak swing, average swing tier;
//            4 PROGRESS  XP gained, new personal records, the next goal, today's three goals and the player's own goal line.
//          Navigation: big < and > arrows at the panel's sides (laser + trigger, like every other panel), or a left / right flick of
//          either thumbstick. Dots under the page show where you are. Pages slide and fade (frame time, unscaled while the game
//          is slowed or stopped, so it works at any timeScale). A keeps meaning Play Again (OutcomeMenuButtons). Strings are
//          written once per result.
// Dependencies: EngagementTracker, CombatUIController, MenuUi, HitBloodFx, XPManager, BattleStats, SuperpowerController, StrikeFit.Engagement
// Attach to: nothing (added to each result panel at runtime)

using StrikeFit.Engagement;
using UnityEngine;
using UnityEngine.UI;

public class ResultScreen : MonoBehaviour
{
    public static bool Enabled = true;

    const float W = 837f, H = 392f;   // the widened panel (canvas 900 x 500)
    const float BarW = 300f, BarH = 16f;
    const float SlidePx = 70f, SlideSeconds = 0.3f;
    static readonly string[] PageNames = { "OVERVIEW", "COMBAT", "FITNESS", "PROGRESS" };
    static readonly Color Dim = new Color(1f, 1f, 1f, 0.62f);
    static readonly Color TileBg = new Color(0f, 0f, 0f, 0.3f);
    static readonly Color Accent = new Color(0.55f, 0.85f, 1f);
    static readonly Color Good = new Color(0.55f, 1f, 0.6f);
    static readonly Color Gold = new Color(1f, 0.88f, 0.5f);

    RectTransform board;
    Image backing;
    Text title, subtitle, pageLabel;
    readonly RectTransform[] pages = new RectTransform[4];
    readonly CanvasGroup[] pageGroups = new CanvasGroup[4];
    Button prevButton, nextButton;
    readonly Image[] dots = new Image[4];

    // page 1
    Text scoreLabel, scoreValue, scoreSub, outcomeLine, highlightLabel, highlight, rankName, rankGain, rankNote;
    RectTransform barFill, barGain, ribbon;
    // page 2 and 3: tiles
    readonly Text[] combatLabel = new Text[6], combatValue = new Text[6], combatSub = new Text[6];
    readonly Text[] fitLabel = new Text[4], fitValue = new Text[4], fitSub = new Text[4];
    Text fitNote;
    // page 4
    Text xpValue, xpSub, recordsLabel, records, nextGoal, todayLabel, playerGoal;
    readonly Text[] goalTitle = new Text[3], goalState = new Text[3];
    readonly RectTransform[] goalFill = new RectTransform[3];
    readonly Image[] goalFillImg = new Image[3];
    readonly GameObject[] goalBar = new GameObject[3];

    EngagementBanner resultBanner;
    EngagementTracker.FightResult r;
    CombatUIController ui;
    string shownGoalLine;
    float t;
    bool animating;
    float fromFrac, toFrac;
    bool crossedRung, sparked;

    int page, fromPage = -1, dir;
    float slideT = 1f;
    bool stickArmed = true;

    /// <summary>The page on screen (0..3).</summary>
    public int Page => page;
    public int PageCount => pages.Length;

    public static bool Show(CombatUIController ui, GameObject panel, bool victory)
    {
        if (!Enabled || panel == null) return false;
        var tracker = EngagementTracker.Instance;
        if (tracker == null) return false;
        var result = tracker.Finish(victory ? "victory" : "defeat");
        if (result == null) return false;
        var rs = panel.GetComponent<ResultScreen>();
        if (rs == null) rs = panel.AddComponent<ResultScreen>();
        rs.ui = ui;
        tracker.HideHudExtras();
        HideHudNumbers(ui, panel.transform);
        rs.Build();
        rs.Fill(result, victory);
        return true;
    }

    // The HUD's labels (HP, enemy, score, time, damage, XP, combo) sit around and behind the widened panel and read through its
    // edges; they are switched off until Play Again / Level Select loads a scene (the HUD is rebuilt with it).
    static void HideHudNumbers(CombatUIController ui, Transform panel)
    {
        if (ui == null) return;
        Graphic[] hud = { ui.playerHealthText, ui.monsterHealthText, ui.scoreText, ui.timerText, ui.damageCounterText, ui.xpText, ui.comboText,
                          ui.playerHealthTMP, ui.monsterHealthTMP, ui.scoreTMP };
        foreach (var g in hud) if (g != null && !g.transform.IsChildOf(panel)) g.enabled = false;
    }

    // ───────────────────────── layout (once per panel) ─────────────────────────
    void Build()
    {
        var prt = (RectTransform)transform;
        prt.anchorMin = new Vector2(0.035f, 0.2f);
        prt.anchorMax = new Vector2(0.965f, 0.984f);
        prt.offsetMin = prt.offsetMax = Vector2.zero;
        foreach (Transform c in transform)
            if (c.name != "PlayAgainRow" && c.name != "ResultFooter" && c.name != "ResultBoard") c.gameObject.SetActive(false);
        if (board != null) return;

        board = MenuUi.Rect(transform, "ResultBoard", Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero);
        board.offsetMin = board.offsetMax = Vector2.zero;
        board.SetAsFirstSibling();   // the footer and the Play Again row draw over it
        // an opaque backing: the HUD's own numbers sit behind the widened panel and must not show through
        backing = MenuUi.Panel(board, "Backing", Vector2.zero, new Vector2(W + 200f, H), Color.black);   // wider: labels sit past the panel's edges
        backing.raycastTarget = false;

        // header: outcome on the left, the page name and number on the right
        title = L(board, "Title", 50, Color.white, TextAnchor.MiddleLeft, new Vector2(-W / 2f + 260f, H / 2f - 38f), new Vector2(480f, 60f), FontStyle.Bold);
        subtitle = L(board, "Subtitle", 18, Dim, TextAnchor.MiddleLeft, new Vector2(-W / 2f + 260f, H / 2f - 76f), new Vector2(480f, 26f));
        pageLabel = L(board, "PageLabel", 22, Accent, TextAnchor.MiddleRight, new Vector2(W / 2f - 170f, H / 2f - 38f), new Vector2(300f, 32f), FontStyle.Bold);

        for (int i = 0; i < pages.Length; i++)
        {
            pages[i] = MenuUi.Rect(board, "Page" + (i + 1) + "_" + PageNames[i], new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, -18f), new Vector2(W - 200f, 250f));
            pageGroups[i] = pages[i].gameObject.AddComponent<CanvasGroup>();
            pageGroups[i].blocksRaycasts = false;
        }
        BuildOverview(pages[0]);
        BuildCombat(pages[1]);
        BuildFitness(pages[2]);
        BuildProgress(pages[3]);

        // navigation: big arrows at the sides (comfortable laser targets), dots under the page
        prevButton = Arrow("PrevPage", "<", new Vector2(-W / 2f + 52f, -18f), -1);
        nextButton = Arrow("NextPage", ">", new Vector2(W / 2f - 52f, -18f), +1);
        for (int i = 0; i < dots.Length; i++)
        {
            dots[i] = MenuUi.Panel(board, "Dot" + i, new Vector2((i - 1.5f) * 30f, -H / 2f + 42f), new Vector2(12f, 12f), new Color(1f, 1f, 1f, 0.3f));
            dots[i].raycastTarget = false;
        }

        // NEW BEST / RANK UP / GOAL COMPLETE announcements just above the panel, so they never cover the page being read
        resultBanner = EngagementBanner.Create(board, "ResultBanner", new Vector2(0f, H / 2f + 46f), new Vector2(620f, 70f));
    }

    Button Arrow(string name, string glyph, Vector2 pos, int step)
    {
        var b = MenuUi.MakeButton(board, name, glyph, 64, new Color(1f, 1f, 1f, 0.16f), pos, new Vector2(78f, 150f));
        b.onClick.AddListener(() => Go(page + step));
        return b;
    }

    void BuildOverview(RectTransform p)
    {
        // left: the score, big
        scoreLabel = L(p, "ScoreLabel", 20, Dim, TextAnchor.MiddleCenter, new Vector2(-150f, 92f), new Vector2(280f, 28f), FontStyle.Bold);
        scoreValue = L(p, "Score", 92, Color.white, TextAnchor.MiddleCenter, new Vector2(-150f, 22f), new Vector2(300f, 110f), FontStyle.Bold);
        scoreSub = L(p, "ScoreSub", 20, Dim, TextAnchor.MiddleCenter, new Vector2(-150f, -44f), new Vector2(300f, 28f));
        outcomeLine = L(p, "Outcome", 20, Color.white, TextAnchor.MiddleCenter, new Vector2(-150f, -84f), new Vector2(320f, 52f));

        var rib = MenuUi.Panel(p, "NewBestRibbon", new Vector2(-150f, 94f), new Vector2(170f, 34f), new Color(1f, 0.82f, 0.25f, 0.97f));
        rib.raycastTarget = false;
        ribbon = (RectTransform)rib.transform;
        ribbon.localRotation = Quaternion.Euler(0f, 0f, -5f);
        var rt = MenuUi.Label(ribbon, "Text", "NEW BEST", 22, new Color(0.15f, 0.08f, 0f), TextAnchor.MiddleCenter, Vector2.zero, new Vector2(170f, 34f), FontStyle.Bold);
        rt.raycastTarget = false;
        ribbon.gameObject.SetActive(false);

        // right: the highlight and the rank
        highlightLabel = L(p, "HighlightLabel", 16, Accent, TextAnchor.MiddleLeft, new Vector2(150f, 92f), new Vector2(BarW, 22f), FontStyle.Bold);
        highlightLabel.text = "HIGHLIGHT";
        highlight = L(p, "Highlight", 28, Color.white, TextAnchor.UpperLeft, new Vector2(150f, 52f), new Vector2(BarW, 66f), FontStyle.Bold);
        rankName = L(p, "RankName", 30, Gold, TextAnchor.MiddleLeft, new Vector2(120f, -12f), new Vector2(240f, 38f), FontStyle.Bold);
        rankGain = L(p, "RankGain", 20, Good, TextAnchor.MiddleRight, new Vector2(230f, -12f), new Vector2(140f, 30f), FontStyle.Bold);
        var barBg = MenuUi.Panel(p, "RankBar", new Vector2(150f, -44f), new Vector2(BarW, BarH), new Color(1f, 1f, 1f, 0.14f));
        barBg.raycastTarget = false;
        barFill = Bar(p, "RankFill", new Color(1f, 0.82f, 0.35f), new Vector2(150f, -44f));
        barGain = Bar(p, "RankGainFill", Good, new Vector2(150f, -44f));
        rankNote = L(p, "RankNote", 17, Dim, TextAnchor.MiddleLeft, new Vector2(150f, -70f), new Vector2(BarW, 24f));
    }

    void BuildCombat(RectTransform p)
    {
        string[] labels = { "HITS LANDED", "DAMAGE DEALT", "BEST COMBO", "FULL POWER", "DAMAGE TAKEN", "SUPERPOWER" };
        Tiles(p, "Combat", labels, 3, combatLabel, combatValue, combatSub);
    }

    void BuildFitness(RectTransform p)
    {
        string[] labels = { "EST. ENERGY", "FIGHT TIME", "PEAK SWING", "AVG SWING" };
        Tiles(p, "Fit", labels, 2, fitLabel, fitValue, fitSub);
        fitNote = L(p, "Note", 15, Dim, TextAnchor.MiddleCenter, new Vector2(0f, -112f), new Vector2(W - 220f, 22f));
        fitNote.text = "Energy is an estimate from fight time and how hard you swung (no heart-rate sensor).";
    }

    void Tiles(RectTransform p, string prefix, string[] labels, int cols, Text[] lab, Text[] val, Text[] sub)
    {
        int rows = (labels.Length + cols - 1) / cols;
        float tw = cols == 3 ? 190f : 270f, th = 104f, gap = 14f;
        for (int i = 0; i < labels.Length; i++)
        {
            int c = i % cols, row = i / cols;
            float x = (c - (cols - 1) / 2f) * (tw + gap);
            float y = ((rows - 1) / 2f - row) * (th + gap);
            var bg = MenuUi.Panel(p, prefix + "Tile" + i, new Vector2(x, y), new Vector2(tw, th), TileBg);
            bg.raycastTarget = false;
            lab[i] = L(p, prefix + "Label" + i, 16, Dim, TextAnchor.MiddleCenter, new Vector2(x, y + 34f), new Vector2(tw - 8f, 22f), FontStyle.Bold);
            lab[i].text = labels[i];
            val[i] = L(p, prefix + "Value" + i, 38, Color.white, TextAnchor.MiddleCenter, new Vector2(x, y + 2f), new Vector2(tw - 8f, 44f), FontStyle.Bold);
            sub[i] = L(p, prefix + "Sub" + i, 15, Dim, TextAnchor.MiddleCenter, new Vector2(x, y - 34f), new Vector2(tw - 8f, 20f));
        }
    }

    void BuildProgress(RectTransform p)
    {
        // left column: XP and records
        L(p, "XpLabel", 16, Accent, TextAnchor.MiddleLeft, new Vector2(-160f, 98f), new Vector2(280f, 22f), FontStyle.Bold).text = "XP GAINED";
        xpValue = L(p, "Xp", 44, Color.white, TextAnchor.MiddleLeft, new Vector2(-160f, 62f), new Vector2(280f, 52f), FontStyle.Bold);
        xpSub = L(p, "XpSub", 16, Dim, TextAnchor.MiddleLeft, new Vector2(-160f, 30f), new Vector2(280f, 22f));
        recordsLabel = L(p, "RecordsLabel", 16, Accent, TextAnchor.MiddleLeft, new Vector2(-160f, -4f), new Vector2(280f, 22f), FontStyle.Bold);
        recordsLabel.text = "PERSONAL RECORDS";
        records = L(p, "Records", 19, Color.white, TextAnchor.UpperLeft, new Vector2(-160f, -64f), new Vector2(280f, 96f));

        // right column: next goal and today's goals
        L(p, "NextGoalLabel", 16, Accent, TextAnchor.MiddleLeft, new Vector2(165f, 98f), new Vector2(BarW, 22f), FontStyle.Bold).text = "NEXT GOAL";
        nextGoal = L(p, "NextGoal", 20, Color.white, TextAnchor.UpperLeft, new Vector2(170f, 62f), new Vector2(BarW + 10f, 50f), FontStyle.Bold);
        todayLabel = L(p, "TodayLabel", 16, Accent, TextAnchor.MiddleLeft, new Vector2(165f, 24f), new Vector2(BarW, 22f), FontStyle.Bold);
        for (int i = 0; i < 3; i++)
        {
            float y = -4f - i * 36f;
            goalTitle[i] = L(p, "GoalTitle" + i, 18, Color.white, TextAnchor.MiddleLeft, new Vector2(125f, y), new Vector2(BarW - 80f, 24f));
            goalState[i] = L(p, "GoalState" + i, 18, Color.white, TextAnchor.MiddleRight, new Vector2(255f, y), new Vector2(120f, 24f), FontStyle.Bold);
            var gbg = MenuUi.Panel(p, "GoalBar" + i, new Vector2(165f, y - 14f), new Vector2(BarW, 5f), new Color(1f, 1f, 1f, 0.12f));
            gbg.raycastTarget = false;
            goalBar[i] = gbg.gameObject;
            goalFill[i] = Bar(p, "GoalFill" + i, Accent, new Vector2(165f, y - 14f), 5f);
            goalFillImg[i] = goalFill[i].GetComponent<Image>();
        }
        playerGoal = L(p, "PlayerGoal", 15, Dim, TextAnchor.MiddleLeft, new Vector2(165f, -116f), new Vector2(BarW + 20f, 20f));
    }

    static Text L(Transform parent, string name, int size, Color color, TextAnchor align, Vector2 pos, Vector2 box, FontStyle style = FontStyle.Normal)
    {
        var t = MenuUi.Label(parent, name, "", size, color, align, pos, box, style);
        t.raycastTarget = false;
        return t;
    }

    // A left-anchored bar: its width is set by SetBar.
    static RectTransform Bar(Transform parent, string name, Color color, Vector2 centre, float h = BarH)
    {
        var img = MenuUi.Panel(parent, name, new Vector2(centre.x - BarW / 2f, centre.y), new Vector2(0f, h), color);
        img.raycastTarget = false;
        var rt = (RectTransform)img.transform;
        rt.pivot = new Vector2(0f, 0.5f);
        rt.anchoredPosition = new Vector2(centre.x - BarW / 2f, centre.y);
        return rt;
    }

    static void SetBar(RectTransform bar, float frac, float h = BarH)
    {
        bar.sizeDelta = new Vector2(BarW * Mathf.Clamp01(frac), h);
    }

    // ───────────────────────── content (once per result) ─────────────────────────
    void Fill(EngagementTracker.FightResult result, bool victory)
    {
        r = result;
        backing.color = victory ? new Color(0.03f, 0.11f, 0.06f, 0.96f) : new Color(0.12f, 0.035f, 0.035f, 0.96f);
        title.text = victory ? "VICTORY" : "DEFEAT";
        title.color = victory ? new Color(0.55f, 1f, 0.55f) : new Color(1f, 0.45f, 0.4f);
        string medal = "";
        string extras = ui != null ? ui.LastResultExtras : null;
        if (victory && extras != null)
            medal = extras.Contains("GOLD MEDAL") ? "GOLD MEDAL" : extras.Contains("SILVER MEDAL") ? "SILVER MEDAL" : extras.Contains("BRONZE MEDAL") ? "BRONZE MEDAL" : "";
        subtitle.text = r.levelName + AiModeLabel() + (medal.Length > 0 ? "  ·  " + medal : "") + "  ·  A: play again";

        var xp = XPManager.Instance;
        var sp = SuperpowerController.Instance;
        float seconds = FightSeconds(victory);
        float maxHp = PlayerHealth.Instance != null ? Mathf.Max(1f, PlayerHealth.Instance.maxHealth) : 0f;

        // 1 · overview
        bool newBest = r.bestKind == BestScore.Kind.NewBest;
        scoreLabel.text = newBest ? "" : "SCORE";   // the NEW BEST ribbon takes the label's place
        scoreValue.text = r.score.ToString();
        scoreSub.text = newBest ? "was " + r.previousBest : r.previousBest > 0 ? "best on this level " + Mathf.Max(r.previousBest, r.bestAfter) : r.counted ? "first score on this level" : "not counted";
        if (victory) outcomeLine.text = "Won in " + Clock(seconds) + (medal.Length > 0 ? "\n" + medal : "");
        else
        {
            var m = BattleManager.Instance != null ? BattleManager.Instance.ActiveMonster : null;
            var mh = m != null ? m.GetComponent<MonsterHealth>() : null;
            outcomeLine.text = mh != null && mh.maxHealth > 0f
                ? "Enemy left at " + Mathf.CeilToInt(Mathf.Clamp01(mh.currentHealth / mh.maxHealth) * 100f) + "% HP\nafter " + Clock(seconds)
                : "Fell after " + Clock(seconds);
        }
        highlight.text = Highlight(victory, xp, sp);

        var after = RankLadder.Rungs[r.rankAfter];
        rankName.text = after.name.ToUpperInvariant();
        rankGain.text = "+" + r.effortGained + " effort";
        int toNext = RankLadder.PointsToNext(r.effortAfter);
        rankNote.text = toNext > 0 ? r.effortAfter + " effort  ·  " + toNext + " to " + RankLadder.NextRung(r.effortAfter).name : r.effortAfter + " effort  ·  top rank";
        crossedRung = r.rankAfter > r.rankBefore;
        fromFrac = RankLadder.Progress(r.effortBefore);
        toFrac = RankLadder.Progress(r.effortAfter);
        SetBar(barFill, fromFrac); SetBar(barGain, fromFrac);

        // 2 · combat
        int hits = xp != null ? xp.HitsLanded : r.countedSwings;
        Tile(combatValue, combatSub, 0, hits.ToString(), r.fullSwings + " full-power");
        Tile(combatValue, combatSub, 1, r.damageDealt.ToString(), "to the enemy");
        Tile(combatValue, combatSub, 2, r.bestCombo > 1 ? "x" + r.bestCombo : "—",
             r.perfectClashes > 0 ? r.perfectClashes + " perfect clash" + (r.perfectClashes > 1 ? "es" : "") : "hits in a row");
        Tile(combatValue, combatSub, 3, r.countedSwings > 0 ? Mathf.RoundToInt(r.fullShare * 100f) + "%" : "—", r.fullSwings + " of " + r.countedSwings + " hits");
        int taken = Mathf.RoundToInt(BattleStats.DamageTaken);
        Tile(combatValue, combatSub, 4, taken.ToString(), maxHp > 0f ? Mathf.RoundToInt(BattleStats.DamageTaken / maxHp * 100f) + "% of your HP" : "HP");
        if (sp != null && sp.LevelPower != SuperpowerController.Power.None)
        {
            int uses = sp.Meter.Activations;
            Tile(combatValue, combatSub, 5, uses > 0 ? "x" + uses : "—",
                 uses > 0 ? SuperpowerController.NameOf(sp.LevelPower).ToLowerInvariant() + (sp.PowerDamage > 0f ? ", " + Mathf.RoundToInt(sp.PowerDamage) + " dmg" : "")
                          : sp.ReadyCount > 0 ? "charged, not used" : "not charged");
            combatValue[5].color = uses > 0 ? sp.ColorOf(sp.LevelPower) : Color.white;
        }
        else Tile(combatValue, combatSub, 5, "—", "off");

        // 3 · fitness
        bool hasKcal = BattleStats.TryGetKcal(BattleStats.StartedAt + Mathf.Max(0f, seconds), out float kcal);
        Tile(fitValue, fitSub, 0, hasKcal ? kcal.ToString("0.0") : "—", hasKcal ? "kcal (estimate)" : "no swings landed");
        Tile(fitValue, fitSub, 1, Clock(seconds), BattleStats.ActiveMinutes + " active minute" + (BattleStats.ActiveMinutes == 1 ? "" : "s"));
        float peak = BattleStats.PeakSwingSpeed > 0f ? BattleStats.PeakSwingSpeed : r.peakSwing;
        Tile(fitValue, fitSub, 2, peak > 0f ? peak.ToString("0.0") : "—", peak > 0f ? "m/s" + (xp != null ? "  ·  " + xp.GetSwingTier(peak).ToLowerInvariant() : "") : "");
        float avg = BattleStats.AverageTierWeight;
        Tile(fitValue, fitSub, 3, BattleStats.TieredSwings > 0 ? TierName(avg) : "—", BattleStats.TieredSwings > 0 ? "over " + BattleStats.TieredSwings + " swings" : "");

        // 4 · progress
        xpValue.text = "+" + r.xp;
        xpSub.text = r.goalBonusXp + r.perfectClashXp > 0 ? "incl. +" + (r.goalBonusXp + r.perfectClashXp) + " bonus" : "this fight";
        records.text = Records(newBest, extras);
        nextGoal.text = r.nextGoal;
        todayLabel.text = r.goalsFromServer ? "TODAY'S GOALS" : "TODAY'S GOALS (on this headset)";
        for (int i = 0; i < 3; i++)
        {
            bool has = r.goals != null && i < r.goals.Length;
            goalTitle[i].gameObject.SetActive(has); goalState[i].gameObject.SetActive(has); goalBar[i].SetActive(has);
            goalFill[i].gameObject.SetActive(has);
            if (!has) continue;
            var g = r.goals[i];
            bool done = r.goalDone[i];
            goalTitle[i].text = g.title;
            goalTitle[i].color = done ? Good : Color.white;
            goalState[i].text = done ? (r.goalDoneThisFight[i] ? "DONE +" + g.bonusXp : "DONE") : Fmt(r.goalValues[i], g.metric) + " / " + Fmt(g.target, g.metric);
            goalState[i].color = done ? Good : Dim;
            goalFillImg[i].color = done ? Good : Accent;
            SetBar(goalFill[i], DailyGoalRules.Fraction(g, r.goalValues[i]), 5f);
        }
        shownGoalLine = null;
        playerGoal.text = "";

        ribbon.gameObject.SetActive(newBest);
        ribbon.localScale = Vector3.zero;
        t = 0f; animating = true; sparked = false;

        // open on the overview
        page = 0; fromPage = -1; slideT = 1f;
        for (int i = 0; i < pages.Length; i++) { pages[i].gameObject.SetActive(i == 0); pageGroups[i].alpha = i == 0 ? 1f : 0f; pages[i].anchoredPosition = new Vector2(0f, -18f); }
        RefreshNav();

        var cfg = EngagementConfig.Get();
        if (newBest) resultBanner.Show("NEW BEST  ·  " + r.levelName + "  ·  " + r.score, cfg.newBestColor, 2.6f);
        if (r.rankUp) resultBanner.Show("RANK UP  ·  " + after.name.ToUpperInvariant(), cfg.rankUpColor, 3f);
        if (r.goals != null && r.goalDoneAtEnd != null)
            for (int i = 0; i < r.goals.Length && i < r.goalDoneAtEnd.Length; i++)
                if (r.goalDoneAtEnd[i])
                    resultBanner.Show("GOAL COMPLETE  ·  " + r.goals[i].title + "  ·  +" + r.goals[i].bonusXp + " XP" + (r.goals[i].fromServer ? " on your profile" : ""), cfg.goalColor, 2.2f);
    }

    // Level 3 in Expert mode: the fight ran the motion-forecast model (or fell back to Normal when it switched itself off).
    static string AiModeLabel()
    {
        if (!MonsterAIModeSetting.ExpertThisFight) return "";
        bool offline = MonsterExpertBrain.HasLast && MonsterExpertBrain.Last.fallbacks > 0;
        return offline ? "  ·  EXPERT AI (offline, normal behaviour)" : "  ·  EXPERT AI";
    }

    static void Tile(Text[] value, Text[] sub, int i, string v, string s) { value[i].text = v; sub[i].text = s; }

    // Fight time: as the medal counts it (to the kill, not to the panel), from the same pause-free clock.
    static float FightSeconds(bool victory)
    {
        float delay = victory && BattleManager.Instance != null ? BattleManager.Instance.victoryPanelDelay : 0f;
        return Mathf.Max(0f, GamePause.ActiveRealtime - BattleStats.StartedAt - delay);
    }

    static string Clock(float seconds)
    {
        int s = Mathf.RoundToInt(seconds);
        return (s / 60) + ":" + (s % 60).ToString("00");
    }

    // Average tier weight (FitnessEstimateConfig: tap 1 .. full 4) as the nearest tier name.
    static string TierName(float w) => w >= 3.5f ? "FULL" : w >= 2.5f ? "MEDIUM" : w >= 1.5f ? "LIGHT" : "TAP";

    // One line for the fight, from real results only, most notable first.
    string Highlight(bool victory, XPManager xp, SuperpowerController sp)
    {
        if (r.bestKind == BestScore.Kind.NewBest) return "New best score on " + r.levelName;
        if (r.rankUp) return "Ranked up to " + RankLadder.Rungs[r.rankAfter].name;
        if (r.goalsCompletedThisFight > 0) return r.goalsCompletedThisFight + " daily goal" + (r.goalsCompletedThisFight > 1 ? "s" : "") + " completed";
        if (sp != null && sp.Meter.Activations > 0 && sp.PowerDamage > 0f) return Cap(SuperpowerController.NameOf(sp.LevelPower)) + " dealt " + Mathf.RoundToInt(sp.PowerDamage) + " damage";
        if (r.perfectClashes > 0) return r.perfectClashes + " perfect clash" + (r.perfectClashes > 1 ? "es" : "");
        if (r.bestCombo >= 5) return "x" + r.bestCombo + " combo";
        if (r.peakSwing > 0f) return "Fastest swing " + r.peakSwing.ToString("0.0") + " m/s";
        return victory ? "Monster down" : "Every swing counts: go again";
    }

    static string Cap(string upper) => upper.Length == 0 ? upper : upper[0] + upper.Substring(1).ToLowerInvariant();

    // NEW BEST on this level (EngagementTracker) and the NEW PB lines the result extras computed against the server's records.
    static string Records(bool newBest, string extras)
    {
        var sb = new System.Text.StringBuilder();
        if (newBest) sb.Append("Best score on this level\n");
        if (!string.IsNullOrEmpty(extras))
        {
            int at = 0;
            while ((at = extras.IndexOf("NEW PB: ", at, System.StringComparison.Ordinal)) >= 0)
            {
                at += 8;
                int end = extras.IndexOf('<', at);
                if (end < 0) end = extras.IndexOf('\n', at);
                if (end < 0) end = extras.Length;
                string what = extras.Substring(at, end - at).Trim();
                if (what.Length > 0 && !(newBest && what == "score")) sb.Append(Cap(what.ToUpperInvariant())).Append('\n');
            }
        }
        return sb.Length > 0 ? sb.ToString() : "None this fight";
    }

    static string Fmt(float v, GoalMetric m) => m == GoalMetric.Kcal ? v.ToString("0.0") : Mathf.RoundToInt(v).ToString();

    // ───────────────────────── navigation ─────────────────────────
    /// <summary>Show page <paramref name="target"/> (clamped). Slides in from the side it comes from.</summary>
    public void Go(int target)
    {
        target = Mathf.Clamp(target, 0, pages.Length - 1);
        if (target == page || pages[0] == null) return;
        // finish any running slide first
        if (fromPage >= 0) { pages[fromPage].gameObject.SetActive(false); pageGroups[fromPage].alpha = 0f; }
        dir = target > page ? 1 : -1;
        fromPage = page;
        page = target;
        slideT = 0f;
        pages[page].gameObject.SetActive(true);
        RefreshNav();
    }

    void RefreshNav()
    {
        pageLabel.text = PageNames[page] + "   " + (page + 1) + " / " + pages.Length;
        prevButton.gameObject.SetActive(page > 0);
        nextButton.gameObject.SetActive(page < pages.Length - 1);
        for (int i = 0; i < dots.Length; i++)
        {
            bool on = i == page;
            dots[i].color = on ? Accent : new Color(1f, 1f, 1f, 0.3f);
            ((RectTransform)dots[i].transform).sizeDelta = on ? new Vector2(30f, 12f) : new Vector2(12f, 12f);
        }
    }

    void Update()
    {
        // Frame time at normal speed; unscaled while time is slowed or stopped (a finale slow-motion, a pause).
        float dt = Time.timeScale >= 0.99f ? Time.deltaTime : Time.unscaledDeltaTime;

        // thumbstick flick (either hand): right = next, left = back; re-arms once the stick returns to the middle
        float x = 0f;
        x += OVRInput.Get(OVRInput.Axis2D.PrimaryThumbstick, OVRInput.Controller.RTouch).x;
        x += OVRInput.Get(OVRInput.Axis2D.PrimaryThumbstick, OVRInput.Controller.LTouch).x;
        if (stickArmed && Mathf.Abs(x) > 0.7f) { stickArmed = false; Go(page + (x > 0f ? 1 : -1)); }
        else if (Mathf.Abs(x) < 0.3f) stickArmed = true;

        if (slideT < 1f)
        {
            slideT = Mathf.Min(1f, slideT + dt / SlideSeconds);
            float e = 1f - Mathf.Pow(1f - slideT, 3f);
            pages[page].anchoredPosition = new Vector2(dir * SlidePx * (1f - e), -18f);
            pageGroups[page].alpha = e;
            if (fromPage >= 0)
            {
                pages[fromPage].anchoredPosition = new Vector2(-dir * SlidePx * e, -18f);
                pageGroups[fromPage].alpha = 1f - e;
                if (slideT >= 1f) { pages[fromPage].gameObject.SetActive(false); fromPage = -1; }
            }
        }

        // the player's own daily goal line arrives from the backend a few seconds later (CombatUIController's goal routine)
        if (ui != null && !ReferenceEquals(ui.GoalLine, shownGoalLine))
        {
            shownGoalLine = ui.GoalLine;
            playerGoal.text = string.IsNullOrEmpty(shownGoalLine) ? "" : "Your goal: " + shownGoalLine.Replace("Goal: ", "").Trim();
        }
        if (!animating) return;
        t += dt;
        // rank bar: 0.3 s pause, then 1.1 s fill (a rank up fills to the end, then the new rung from 0)
        float k = Mathf.Clamp01((t - 0.3f) / 1.1f);
        k = 1f - (1f - k) * (1f - k);
        if (crossedRung)
        {
            if (k < 0.55f) SetBar(barGain, Mathf.Lerp(fromFrac, 1f, k / 0.55f));
            else { SetBar(barFill, 0f); SetBar(barGain, Mathf.Lerp(0f, toFrac, (k - 0.55f) / 0.45f)); }
        }
        else SetBar(barGain, Mathf.Lerp(fromFrac, toFrac, k));

        // NEW BEST: the ribbon pops in at 0.4 s with one burst of sparks
        if (ribbon.gameObject.activeSelf)
        {
            float p = Mathf.Clamp01((t - 0.4f) / 0.25f);
            float s = p < 1f ? Mathf.Lerp(0f, 1.15f, p) : Mathf.Lerp(1.15f, 1f, Mathf.Clamp01((t - 0.65f) / 0.15f));
            ribbon.localScale = new Vector3(s, s, 1f);
            if (!sparked && t >= 0.4f && ribbon.gameObject.activeInHierarchy)
            {
                sparked = true;
                var fx = FindAnyObjectByType<HitBloodFx>();
                var cfg = EngagementConfig.Get();
                if (fx != null) fx.Celebrate(ribbon.position - ribbon.forward * 0.12f, -ribbon.forward + Vector3.up * 0.6f, cfg.celebrationSparks, cfg.newBestColor, Color.white);
            }
        }
        if (t > 1.8f) animating = false;
    }
}
