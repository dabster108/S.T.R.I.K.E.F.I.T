# STRIKEFIT AI services

Everything about the machine learning in STRIKEFIT in one page: the problem, the data, how it was prepared, the features, the models we
compared, how accurate they are, and how the game uses the result.

**In short:** a small GRU neural network watches the last second of the player's head and hand movement and predicts where they will be
up to one second later. It makes about a third less error than the best simple rule. The Level 3 monster uses its head prediction in
Expert mode to aim at where the player is going.

| Contents | |
|---|---|
| [1. The problem](#1-the-problem) | [6. Training](#6-training) |
| [2. The steps](#2-the-steps) | [7. Results and accuracy](#7-results-and-accuracy) |
| [3. The data](#3-the-data) | [8. In the game](#8-in-the-game) |
| [4. Data preprocessing](#4-data-preprocessing) | [9. Synthetic data](#9-synthetic-data) |
| [5. Feature engineering, targets and models](#5-feature-engineering-targets-and-models) | [10. Limits](#10-limits) and [11. Run it](#11-run-it) |

## 1. The problem

A monster that reacts only to where the player is now always swings a moment late. We want to know where the player is **about to be**.

| | |
|---|---|
| Type of task | supervised learning, multi-output **regression** on time series (it predicts positions, not classes) |
| Input | the last 1.0 s of head, sword hand and other hand positions (20 frames at 20 Hz) |
| Output | where each of the three points will be 0.25, 0.50, 0.75 and 1.00 s later |
| Must also | be small enough to run on a Meta Quest 2 beside the game (limit: 200,000 parameters) |

## 2. The steps

| Step | What happens | Code (`src/strikefit_ml/`) | Notebook |
|---|---|---|---|
| 1-2 | load the recordings, check units, axes, time steps and rotations | `ingestion.py`, `data_audit.py` | [01](notebooks/01_data_audit.ipynb) |
| 3 | clean and resample | `preprocessing.py` | [02](notebooks/02_signal_preprocessing.ipynb) |
| 4 | windows, features and targets | `feature_engineering.py` | [03](notebooks/03_feature_engineering.ipynb) |
| 5-6 | split by recording, normalise, score the baselines | `datasets.py`, `evaluation.py` | [04](notebooks/04_baseline_models.ipynb) |
| 7 | train the GRU and the MLP | `models.py`, `training.py` | [05](notebooks/05_model_training.ipynb) |
| 8-9 | evaluate, pick the winner, export to ONNX | `evaluation.py`, `export.py` | [06](notebooks/06_evaluation_and_export.ipynb) |

Every setting is in [`configs/motion_forecaster.yaml`](configs/motion_forecaster.yaml).

## 3. The data

**Touché** sword-strike recordings (Dehesa, Vidler, Lutteroth, Padget, CHI 2020, CC BY 4.0): a person in a VR headset with two
controllers doing sword strikes in a lab.

| | |
|---|---|
| Recordings | 8 |
| Length | 12.1 minutes |
| Original rate | about 90 samples a second |
| Contents | time, position and rotation of the head and both hands, grip, gesture label |
| Windows after preparation | 7,103 |

## 4. Data preprocessing

| Problem found | What we did | Why |
|---|---|---|
| Positions are in centimetres (median head height shows it) | multiplied by 0.01 to get metres | the game works in metres |
| Time jumps over 0.1 s, only right after the first row | cut the recording there; nothing is filled in | made-up movement would teach the model something false |
| Uneven time steps | resampled to exactly 20 Hz: straight-line interpolation for positions, SLERP for rotations, nearest value for grip | the model needs a fixed step, and the game samples at the same 20 Hz |
| Pieces under 2 frames | dropped | too short to resample |
| Broken files (missing columns, gaps, time going backwards) | rejected with a clear error | bad data must not slip in quietly |
| Features on very different scales | `(x - mean) / std`, computed from the **training recordings only** | test data must not influence training |

![Before and after resampling](reports/figures/preprocess_before_after.png)

## 5. Feature engineering, targets and models

A **window** is 20 frames in a row, a new one every 2 frames, and never crosses a cut.

**22 features per frame:**

| Count | Feature | Why it helps |
|---|---|---|
| 9 | position of the head and both hands, relative to where the head is now | the same movement looks the same anywhere in the room |
| 9 | velocity of the three points | which way, and how fast |
| 2 | speed of each hand | a strike is a burst of hand speed |
| 1 | head height | tells ducking from standing |
| 1 | grip | always 1 in this data; kept so the input matches the game |

**36 targets:** 4 times ahead × 3 points × 3 axes, each the movement from now in metres.

**What we compared:**

| Model | Idea | Parameters | Learns? |
|---|---|---|---|
| Stay still | nobody moves | 0 | no, baseline |
| Constant velocity | everybody keeps their current speed (average of the last 3 frames) | 0 | no, baseline |
| MLP | sees all 20 frames at once: 440 inputs → 128 → 128 → 36, ReLU | 77,604 | yes |
| **GRU (chosen)** | reads the frames in order and remembers them: hidden size 64 → 36 | **19,236** | yes |

The baselines matter: a model is only useful if it beats a rule that needs no training. Larger models such as transformers were not
tried, because 8 recordings are too few to train them and the model has to stay small.

## 6. Training

| Setting | Value |
|---|---|
| Loss | Huber (δ = 1.0): a few huge errors count less than with squared error |
| Optimiser | AdamW, learning rate 0.002, weight decay 0.0001 |
| Batch size | 256 |
| Length | up to 60 epochs, stops after 8 without improvement |
| Testing | **5-fold cross-validation by recording**: every recording is tested once, by a model that never saw it |

Splitting by recording is important. Neighbouring windows are almost copies of each other, so splitting by window would leak the test
data into training and make the model look better than it is.

| | Best epoch per fold | Average validation loss |
|---|---|---|
| **GRU** | 27, 18, 11, 13, 16 | **0.202** |
| MLP | 12, 8, 8, 11, 8 | 0.210 |

The GRU was chosen on validation loss, not on the test score, then trained once more on all 8 recordings for 16 epochs (the median).

![Training curves](reports/figures/training_curves.png)

## 7. Results and accuracy

All numbers come from recordings the model had not seen. **Error** is the straight-line distance in cm between the predicted and the
real position. Lower is better.

### Error

| Model | Overall, with 95 % interval | 0.25 s | 0.50 s | 0.75 s | 1.00 s |
|---|---|---|---|---|---|
| Constant velocity | 101.6 [97.7, 105.4] | 39.0 | 85.8 | 124.7 | 157.0 |
| Stay still | 46.8 [45.5, 48.1] | 30.9 | 48.3 | 54.2 | 53.8 |
| MLP | 31.7 [29.9, 33.3] | 19.0 | 31.3 | 36.8 | 39.6 |
| **GRU** | **31.0 [29.2, 32.7]** | **18.4** | **30.8** | **36.1** | **38.7** |

![Error by time ahead](reports/figures/test_error_by_horizon.png)

### Accuracy

The model predicts positions, so there is no single "accuracy %" as there is for a classifier. The closest thing is how often a
prediction lands close to the truth.

**Head only, up to 0.75 s ahead. This is the part the game uses:**

| Model | Mean error | Within 5 cm | Within 10 cm | Within 20 cm | Better than stay still by | R² |
|---|---|---|---|---|---|---|
| Constant velocity | 17.4 cm | 16 % | 40 % | 68 % | -42 % (worse) | -1.35 |
| Stay still | 12.2 cm | 18 % | 48 % | 84 % | - | 0.00 |
| MLP | 8.9 cm | 33 % | 66 % | 93 % | 27 % | 0.44 |
| **GRU** | **8.7 cm** | **35 %** | **67 %** | **93 %** | **28 %** | **0.44** |

**All three points, all times up to 1.0 s:**

| Model | Mean error | Within 5 cm | Within 10 cm | Within 20 cm | Better than stay still by | R² |
|---|---|---|---|---|---|---|
| Constant velocity | 101.6 cm | 4 % | 12 % | 24 % | -117 % (worse) | -5.36 |
| Stay still | 46.8 cm | 6 % | 17 % | 36 % | - | 0.00 |
| MLP | 31.7 cm | 9 % | 22 % | 42 % | 32 % | 0.56 |
| **GRU** | **31.0 cm** | **10 %** | **23 %** | **42 %** | **34 %** | **0.58** |

R² is the share of the real movement the model explains: 1 is perfect, 0 is no better than guessing the average.

![Accuracy](reports/figures/accuracy.png)

*The chart covers all times up to 1.0 s, so its head values are a little lower than in the first table, which stops at 0.75 s.*

**GRU by point:** head 10.3 cm, other hand 36.9 cm, sword hand 45.7 cm. The sword hand is hardest because it is the one swinging.

### What the results say

- **The GRU clearly beats both baselines.** Its interval does not overlap theirs.
- **Constant velocity is the worst.** A strike speeds up and stops sharply, so "keep going" overshoots.
- **The GRU and the MLP are close to a tie.** Their intervals overlap, so this data does not prove the GRU is better. We chose it because
  its average error is lower at every time ahead and it is **four times smaller**.
- **Nearer is easier:** 18 cm of error at 0.25 s against 39 cm at 1.0 s.
- **Hands are not precise:** the sword hand is within 20 cm only 10 % of the time, so the game does not use it.

![Predicted and real movement](reports/figures/trajectories.png)

## 8. In the game

- **Where:** Level 3, when the player turns on **Expert** AI. Levels 1 and 2 never load the model.
- **How:** exported to ONNX and run by Unity's Inference Engine on the CPU, 10 times a second, spread over several frames. PyTorch and
  ONNX agree to about 1e-6, and a Unity test compares the game's output with a saved example.
- **What it uses:** the head prediction, up to 0.75 s ahead. In a scripted fight in the game, the head prediction beat "stay still" up to
  that point, and the hand prediction did not.
- **What it does:** helps the monster choose and time attacks. Fairness limits still decide: wind-ups and dodge windows stay.
- **If it fails:** a missing model, an invalid number or slow inference switches Expert off, and the fight continues as Normal.

The rest of the monster's behaviour (guarding, chasing, choosing attacks) is hand-written rules, not machine learning.

## 9. Synthetic data

The real dataset is small, so we also generate artificial head and hand movement (idle, walk, dodge, sword strike, retreat, circle):
24 recordings, 30 minutes. It checks that every step of the code works, even without the real files. It is **never** mixed with the real
data, and the game never uses a model trained on it.

| Model | Error on synthetic data (code test only) |
|---|---|
| Constant velocity | 37.1 cm |
| Stay still | 35.9 cm |
| MLP | 20.6 cm |
| GRU | 20.5 cm |

These say nothing about real players. The lower errors only mean that the artificial movement is smoother and easier to predict.

## 10. Limits

- **Very little data:** 8 recordings, 12 minutes, probably from very few people.
- **Different movement:** lab sword strikes, while our players dodge and fight a monster.
- **Older hardware:** recorded in 2017 with another headset.
- **Not measured on a Quest yet:** speed (1.4 ms in the Unity Editor) and real tracking still need checking on the headset.
- **What would help most:** recordings of real STRIKEFIT players, more than a bigger model.

## 11. Run it

```bash
cd ml-services
uv sync                                              # install
uv run python -m strikefit_ml.pipeline               # all steps on the real data
uv run python -m strikefit_ml.pipeline --synthetic   # the same steps on synthetic data, written to synthetic/
uv run pytest                                        # tests
uv run jupyter lab                                   # the six notebooks, with every plot
```

The real recordings are not in the repository: put them in `data/raw/touche_sword_strikes/`. Exact numbers are in
[`reports/results_test.csv`](reports/results_test.csv), [`reports/accuracy.csv`](reports/accuracy.csv) and
[`reports/training_summary.csv`](reports/training_summary.csv).
