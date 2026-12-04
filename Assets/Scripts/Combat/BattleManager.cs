// BattleManager.cs
// Purpose: Battle flow — spawn monster, win/lose, score, RoundManager sync.
// Dependencies: RoundManager, LevelManager, MonsterController, PlayerHealth, CombatUIController, GameStateManager
// Attach to: Empty "BattleSystems" GameObject in Battle scene

using System;
using System.Collections;
using UnityEngine;

public class BattleManager : MonoBehaviour
{
    public static BattleManager Instance;

    [Header("Spawn")]
    public Transform monsterSpawnPoint;
    [Tooltip("Spawn on the player's forward line: the spawn point is moved by the head's offset from the rig origin (a " +
             "player standing off the play-space centre), capped, and the monster faces the head. The rig's forward is " +
             "already aimed at the spawn point in every level.")]
    public bool spawnOnPlayerForwardLine = true;
    [Tooltip("Largest correction (m) applied to the spawn position, so a player standing at the play-space edge never puts " +
             "the monster into a wall.")]
    public float maxSpawnCorrection = 0.75f;
    public GameObject fallbackCubeMonsterPrefab; // use training/Cube.prefab until character prefab ready
    [Tooltip("Optional: a monster already placed (and visible) in the scene. If set, StartBattle adopts it " +
             "at the spawn point instead of instantiating the prefab, so the player sees it before the fight.")]
    public MonsterController sceneMonster;

    [Header("Rules")]
    [Tooltip("If true, round timer ending while monster lives = defeat.")]
    public bool timerExpireMeansDefeat = false;
    [Tooltip("If true, round timer ending while monster lives = victory by survival score.")]
    public bool timerExpireMeansSurvivalWin = true;

    [Header("Outcome")]
    [Tooltip("Real seconds between the killing blow and the Victory panel (Level 3 holds it for the slow-motion finale).")]
    public float victoryPanelDelay = 0.75f;

    [Header("Score")]
    public int scorePerDamagePoint = 1;
    public int victoryBonus = 500;
    public int survivalBonus = 250;

    [Header("Runtime")]
    public bool IsBattleActive { get; private set; }
    /// <summary>The fight has ended (Victory or Defeat sequence started); stays true until the scene reloads or a new fight starts.</summary>
    public bool OutcomeHandled => outcomeHandled;
    public int CurrentScore { get; private set; }
    public float TotalDamageDealt { get; private set; }
    public MonsterController ActiveMonster { get; private set; }

    public event Action OnBattleStarted;
    public event Action<int> OnVictory;   // score
    public event Action<int> OnDefeat;    // score
    public event Action<int> OnScoreChanged;

    private bool outcomeHandled;

    void Awake()
    {
        Instance = this;

        // Pre-battle name step (every level). Start stays hidden until a name is picked.
        if (FindAnyObjectByType<PlayerNamePicker>() == null)
            gameObject.AddComponent<PlayerNamePicker>();

        // Story Mode: when a story run is active and this scene is its chapter, the director adds the chapter card, the
        // interludes and the story end-panel buttons. Free play never creates it. The session start says which mode it is.
        SessionReporter.SessionMode = "free";
        if (StoryDirector.ShouldRun(out _) && FindAnyObjectByType<StoryDirector>() == null)
            gameObject.AddComponent<StoryDirector>();

        // Pause menu (every level; ControlSettings.pauseEnabled). Created here like the name picker, so no scene needs a copy.
        if (ControlSettings.Current.pauseEnabled && FindAnyObjectByType<PauseMenu>() == null)
            gameObject.AddComponent<PauseMenu>();
    }

    void OnEnable()
    {
        if (RoundManager.Instance != null)
        {
            RoundManager.Instance.OnRoundStarted += HandleRoundStarted;
            RoundManager.Instance.OnRoundEnded += HandleRoundEnded;
        }
    }

    void OnDisable()
    {
        if (RoundManager.Instance != null)
        {
            RoundManager.Instance.OnRoundStarted -= HandleRoundStarted;
            RoundManager.Instance.OnRoundEnded -= HandleRoundEnded;
        }
    }

    void Start()
    {
        // Re-subscribe if RoundManager awoke after us
        if (RoundManager.Instance != null)
        {
            RoundManager.Instance.OnRoundStarted -= HandleRoundStarted;
            RoundManager.Instance.OnRoundEnded -= HandleRoundEnded;
            RoundManager.Instance.OnRoundStarted += HandleRoundStarted;
            RoundManager.Instance.OnRoundEnded += HandleRoundEnded;
        }
    }

    /// <summary>
    /// Call from Level Select / Start Battle button.
    /// </summary>
    public void StartBattle(DifficultyLevel level)
    {
        if (IsBattleActive) return;
        if (PlayerNamePicker.BlocksStart)
        {
            Debug.Log("[BattleManager] Start ignored: pick a player name first.");
            return;
        }
        if (WeaponSelectionStage.BlocksStart)
        {
            Debug.Log("[BattleManager] Start ignored: grab a weapon pair first.");
            return;
        }

        outcomeHandled = false;
        MonsterAIModeSetting.FreezeForFight();   // Normal / Expert (Level 3 only) is fixed for this fight
        BattleStartFrame = Time.frameCount;
        CurrentScore = 0;
        TotalDamageDealt = 0f;
        IsBattleActive = true;

        // SessionReporter.baseUrl is the single backend URL; playerName was set by PlayerNamePicker
        // and is locked for this battle inside BeginSession.
        EnsureSessionReporter();
        if (SessionReporter.Instance != null)
            SessionReporter.Instance.BeginSession();

        if (XPManager.Instance != null)
            XPManager.Instance.ResetSession();

        if (GameStateManager.Instance != null)
            GameStateManager.Instance.SetState(GameState.Battle);

        // Per-scene architecture: prefer this scene's difficulty over the argument
        if (LevelManager.Instance != null)
        {
            LevelManager.Instance.SelectLevel(level);
            level = LevelManager.Instance.sceneDifficulty;
            LevelManager.Instance.ApplyLoadoutToPlayer();
        }

        DifficultyParams parms = LevelManager.Instance != null
            ? LevelManager.Instance.GetSceneParams()
            : LevelManager.GetParams(level);

        if (PlayerHealth.Instance != null)
            PlayerHealth.Instance.SetMaxHealth(parms.playerMaxHealth, true);

        if (PlayerCombat.Instance != null)
        {
            PlayerCombat.Instance.SetLoadout(parms.playerPrimaryWeapon, parms.playerOffhandWeapon);
            PlayerCombat.Instance.ResetStamina();
        }

        SetUiLaserPointersActive(false);

        SpawnMonster(level);

        if (CombatUIController.Instance != null)
        {
            CombatUIController.Instance.ShowBattleHUD(true);
            CombatUIController.Instance.HideOutcomePanels();
            CombatUIController.Instance.UpdateScore(CurrentScore);
        }

        // Enable RoundManager battle mode and start the fitness round timer
        if (RoundManager.Instance != null)
        {
            RoundManager.Instance.battleMode = true;
            RoundManager.Instance.StartRound();
        }

        OnBattleStarted?.Invoke();
        Debug.Log($"[BattleManager] Battle started — {level}");
    }

    public void StartBattleFromInspector()
    {
        DifficultyLevel level = LevelManager.Instance != null
            ? LevelManager.Instance.currentLevel
            : DifficultyLevel.Easy;
        StartBattle(level);
    }

    void SpawnMonster(DifficultyLevel level)
    {
        if (ActiveMonster != null)
        {
            Destroy(ActiveMonster.gameObject);
            ActiveMonster = null;
        }

        GameObject prefab = null;
        if (LevelManager.Instance != null)
            prefab = LevelManager.Instance.GetMonsterPrefab(level);

        if (prefab == null)
            prefab = fallbackCubeMonsterPrefab;

        Vector3 pos = monsterSpawnPoint != null ? monsterSpawnPoint.position : transform.position + transform.forward * 2.5f;
        Quaternion rot = monsterSpawnPoint != null ? monsterSpawnPoint.rotation : Quaternion.LookRotation(-transform.forward);
        if (spawnOnPlayerForwardLine) AlignSpawnToPlayer(ref pos, ref rot);

        if (sceneMonster != null && sceneMonster.isAlive)
        {
            var go = sceneMonster.gameObject;
            go.transform.SetPositionAndRotation(pos, rot);
            go.SetActive(true);
            go.tag = "Monster";
            EnsureMonsterComponents(go);
            ActiveMonster = sceneMonster;
        }
        else if (prefab == null)
        {
            // Last-resort runtime cube so combat is testable with zero prefabs
            var cube = GameObject.CreatePrimitive(PrimitiveType.Cube);
            cube.name = "RuntimeCubeMonster";
            cube.transform.SetPositionAndRotation(pos, rot);
            cube.tag = "Monster";
            EnsureMonsterComponents(cube);
            ActiveMonster = cube.GetComponent<MonsterController>();
        }
        else
        {
            var go = Instantiate(prefab, pos, rot);
            go.tag = "Monster";
            EnsureMonsterComponents(go);
            ActiveMonster = go.GetComponent<MonsterController>();
        }

        var parms = LevelManager.Instance != null
            ? LevelManager.Instance.GetSceneParams()
            : LevelManager.GetParams(level);
        ActiveMonster.Configure(parms);
        ActiveMonster.SetWeapon(parms.monsterWeapon);
        ActiveMonster.OnMonsterDeath += HandleMonsterDeathInternal;

        if (CombatUIController.Instance != null && ActiveMonster.GetComponent<MonsterHealth>() != null)
        {
            var h = ActiveMonster.GetComponent<MonsterHealth>();
            CombatUIController.Instance.UpdateMonsterHealth(h.currentHealth, h.maxHealth);
        }
    }

    /// <summary>Shift the spawn by the head's horizontal offset from the rig origin (the spawn point was placed for a player
    /// standing on the origin) and face the head. Runs once per spawn.</summary>
    void AlignSpawnToPlayer(ref Vector3 pos, ref Quaternion rot)
    {
        var rig = PlayerHealth.Instance != null ? PlayerHealth.Instance.GetComponent<OVRCameraRig>() : null;
        if (rig == null || rig.centerEyeAnchor == null) return;
        Vector3 offset = rig.centerEyeAnchor.position - rig.transform.position;
        offset.y = 0f;
        pos += Vector3.ClampMagnitude(offset, Mathf.Max(0f, maxSpawnCorrection));
        Vector3 look = rig.centerEyeAnchor.position - pos;
        look.y = 0f;
        if (look.sqrMagnitude > 0.01f) rot = Quaternion.LookRotation(look);
    }

    void EnsureMonsterComponents(GameObject go)
    {
        if (go.GetComponent<MonsterHealth>() == null) go.AddComponent<MonsterHealth>();
        if (go.GetComponent<MonsterController>() == null) go.AddComponent<MonsterController>();
        if (go.GetComponent<MonsterAI>() == null) go.AddComponent<MonsterAI>();
        if (go.GetComponent<MonsterAnimator>() == null) go.AddComponent<MonsterAnimator>();

        // Cube primitives have a non-trigger collider — fine for HitDetection OnCollisionEnter
        var col = go.GetComponent<Collider>();
        if (col == null)
        {
            var capsule = go.AddComponent<CapsuleCollider>();
            capsule.height = 2f;
            capsule.radius = 0.4f;
            capsule.center = new Vector3(0f, 1f, 0f);
        }
    }

    public void RegisterSuccessfulHit(float damage)
    {
        if (!IsBattleActive) return;
        TotalDamageDealt += damage;
        AddScore(Mathf.RoundToInt(damage * scorePerDamagePoint));
        if (SessionReporter.Instance != null)
            SessionReporter.Instance.RegisterHit(damage, CurrentScore);
    }

    /// <summary>Damage from a superpower that is not a weapon hit (Level 2 Shockwave Blast): it adds to the damage dealt and the score
    /// like a hit, but is not reported to the session as a swing (the telemetry counts real swings only).</summary>
    public void RegisterAbilityDamage(float damage)
    {
        if (!IsBattleActive || damage <= 0f) return;
        TotalDamageDealt += damage;
        AddScore(Mathf.RoundToInt(damage * scorePerDamagePoint));
    }

    void AddScore(int delta)
    {
        CurrentScore += delta;
        OnScoreChanged?.Invoke(CurrentScore);
        if (CombatUIController.Instance != null)
            CombatUIController.Instance.UpdateScore(CurrentScore);
    }

    public void NotifyMonsterDefeated(MonsterController monster)
    {
        if (!IsBattleActive || outcomeHandled) return;
        if (monster != ActiveMonster) return;
        StartCoroutine(VictorySequence());
    }

    void HandleMonsterDeathInternal()
    {
        // Backup path if BattleManager subscription missed
        NotifyMonsterDefeated(ActiveMonster);
    }

    public void NotifyPlayerDefeated()
    {
        if (!IsBattleActive || outcomeHandled) return;
        StartCoroutine(DefeatSequence("Player defeated"));
    }

    void HandleRoundStarted()
    {
        Debug.Log("[BattleManager] RoundManager round started (fitness timer running).");
    }

    void HandleRoundEnded(int tapCount)
    {
        if (!IsBattleActive || outcomeHandled) return;

        // Fitness round ended — resolve based on rules
        if (ActiveMonster != null && ActiveMonster.isAlive)
        {
            if (timerExpireMeansDefeat)
            {
                StartCoroutine(DefeatSequence("Time expired"));
            }
            else if (timerExpireMeansSurvivalWin)
            {
                AddScore(survivalBonus + tapCount * 5);
                StartCoroutine(VictorySequence());
            }
            else
            {
                // Soft end: keep battling without timer (no auto outcome)
                Debug.Log("[BattleManager] Round ended; battle continues without timer.");
            }
        }
    }

    IEnumerator VictorySequence()
    {
        if (outcomeHandled) yield break;
        outcomeHandled = true;
        IsBattleActive = false;

        AddScore(victoryBonus);

        if (XPManager.Instance != null)
            XPManager.Instance.AwardVictoryXP();

        if (RoundManager.Instance != null && RoundManager.Instance.roundActive)
            RoundManager.Instance.ForceEndRound();

        if (GameStateManager.Instance != null)
            GameStateManager.Instance.SetState(GameState.Victory);

        if (LevelManager.Instance != null)
            LevelManager.Instance.UnlockNextLevel();

        // Real time: a slow-motion finale (BossFinale) must not stretch the hold.
        yield return new WaitForSecondsRealtime(victoryPanelDelay);

        if (CombatUIController.Instance != null)
            CombatUIController.Instance.ShowVictory(CurrentScore, TotalDamageDealt);

        OnVictory?.Invoke(CurrentScore);
        Debug.Log($"[BattleManager] VICTORY — score {CurrentScore}");
        ReportSessionToBackend("victory", "");

        // Optional: auto-advance after a short celebration (wire a UI button instead if preferred)
        // GameStateManager.Instance?.LoadNextLevelOrResults();
    }

    IEnumerator DefeatSequence(string reason)
    {
        if (outcomeHandled) yield break;
        outcomeHandled = true;
        IsBattleActive = false;

        if (RoundManager.Instance != null && RoundManager.Instance.roundActive)
            RoundManager.Instance.ForceEndRound();

        if (GameStateManager.Instance != null)
            GameStateManager.Instance.SetState(GameState.Defeat);

        yield return new WaitForSeconds(0.5f);

        if (CombatUIController.Instance != null)
            CombatUIController.Instance.ShowDefeat(CurrentScore, reason);

        OnDefeat?.Invoke(CurrentScore);
        Debug.Log($"[BattleManager] DEFEAT — {reason}, score {CurrentScore}");
        ReportSessionToBackend("defeat", reason);
    }

    /// <summary>
    /// Restart, Level Select or Exit during a fight: ends it as "abandoned". The final session (outcome "abandoned", the active
    /// duration, pausedSeconds) is queued and handed to the network right now, before the caller changes the scene. Returns false
    /// when there is no fight to abandon.
    /// </summary>
    public bool AbandonFight(string reason)
    {
        if (!IsBattleActive || outcomeHandled) return false;
        outcomeHandled = true;
        IsBattleActive = false;
        if (RoundManager.Instance != null && RoundManager.Instance.roundActive)
            RoundManager.Instance.ForceEndRound();
        ReportSessionToBackend("abandoned", reason);
        if (SessionReporter.Instance != null) SessionReporter.Instance.FlushNow();
        Debug.Log($"[BattleManager] ABANDONED — {reason}, score {CurrentScore}");
        return true;
    }

    void ReportSessionToBackend(string outcome, string notes)
    {
        EnsureSessionReporter();
        if (SessionReporter.Instance == null) return;

        string level = LevelManager.Instance != null
            ? LevelManager.Instance.sceneDifficulty.ToString()
            : "Easy";

        float playerHp = PlayerHealth.Instance != null ? PlayerHealth.Instance.currentHealth : 0f;
        float monsterHp = 0f;
        if (ActiveMonster != null)
        {
            var mh = ActiveMonster.GetComponent<MonsterHealth>();
            if (mh != null) monsterHp = mh.currentHealth;
        }
        int taps = RoundManager.Instance != null ? RoundManager.Instance.currentTapCount : 0;

        SessionReporter.Instance.ReportSessionComplete(
            outcome,
            CurrentScore,
            TotalDamageDealt,
            taps,
            level,
            playerHp,
            monsterHp,
            notes);
    }

    public void EnsureSessionReporter()
    {
        if (SessionReporter.Instance != null) return;
        // Fallback for scenes without one: the component's defaults (Render URL, "Player 1") apply.
        if (GetComponent<SessionReporter>() == null)
            gameObject.AddComponent<SessionReporter>();
    }

    void SetUiLaserPointersActive(bool active)
    {
        var lasers = FindObjectsByType<ControllerLaserPointer>(FindObjectsInactive.Include);
        for (int i = 0; i < lasers.Length; i++)
        {
            if (lasers[i] == null) continue;
            lasers[i].gameObject.SetActive(active);
            lasers[i].enabled = active;
        }

        // Hide Start UI button once combat begins (laser no longer needed).
        if (!active)
        {
            var startBtn = GameObject.Find("CombatCanvas/StartBattleUIButton");
            if (startBtn != null) startBtn.SetActive(false);
            var start3d = GameObject.Find("StartBattleButton3D");
            if (start3d != null) start3d.SetActive(false);
        }
    }

    /// <summary>Frame the current fight started on (the B press that started it must not also pause it).</summary>
    public int BattleStartFrame { get; private set; } = -1;

    static OVRInput.Controller ButtonHand => ControllerMapping.ButtonHand;

    void Update()
    {
        // Headset: B button on the right controller = start the battle (same as clicking Start with the laser).
        if (!IsBattleActive && !outcomeHandled && ControllerInput.Down(Pad.Two, ButtonHand))
        {
            StartBattleFromInspector();
            return;
        }

        // Headset: A button = replay this level after Victory/Defeat (keyboard R below is editor-only). Right A only: the stock
        // virtual "Button.One" also fired on the LEFT X button.
        bool retry = ControllerMapping.Active
            ? ControllerInput.Down(Pad.One, ButtonHand)
            : OVRInput.GetDown(OVRInput.Button.One);
        if (!IsBattleActive && outcomeHandled && retry)
        {
            if (GameStateManager.Instance != null)
                GameStateManager.Instance.ReloadCurrentLevel();
            return;
        }

#if UNITY_EDITOR
        var kb = UnityEngine.InputSystem.Keyboard.current;
        if (kb == null) return;

        // B = start Easy battle in editor
        if (kb.bKey.wasPressedThisFrame)
            StartBattle(DifficultyLevel.Easy);

        // R = retry after defeat (reload current level scene)
        if (kb.rKey.wasPressedThisFrame && !IsBattleActive && outcomeHandled)
        {
            if (GameStateManager.Instance != null)
                GameStateManager.Instance.ReloadCurrentLevel();
        }
#endif
    }
}
