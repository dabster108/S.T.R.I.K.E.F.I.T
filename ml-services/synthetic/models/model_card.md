# Motion forecaster: model card (SYNTHETIC)

> **SYNTHETIC PIPELINE TEST. Not a real result and not for Unity.** This model was trained and tested on generated motion. It shows that every step of the pipeline runs; it says nothing about how well the model predicts real players. The real model and its Touché results are in `ml-services/models/`.


**Task.** From the last 1.0 s of head and two-hand positions, predict where each of the three tracked points will be 5 frames (0.25 s), 10 frames (0.50 s), 15 frames (0.75 s), 20 frames (1.00 s) after the last input frame.

**Model.** GRU with 19,236 parameters, saved as `motion_forecaster.onnx` (ONNX opset 15, fixed shapes).

## Inputs and outputs
- Input `window`: float32, shape [1, 20, 22]. This is 20 frames at 20 Hz, and the last frame is "now".
  Every frame has these 22 features, in this order:
  1. head_rel_x
  2. head_rel_y
  3. head_rel_z
  4. controlling_hand_rel_x
  5. controlling_hand_rel_y
  6. controlling_hand_rel_z
  7. secondary_hand_rel_x
  8. secondary_hand_rel_y
  9. secondary_hand_rel_z
  10. head_vel_x
  11. head_vel_y
  12. head_vel_z
  13. controlling_hand_vel_x
  14. controlling_hand_vel_y
  15. controlling_hand_vel_z
  16. secondary_hand_vel_x
  17. secondary_hand_vel_y
  18. secondary_hand_vel_z
  19. controlling_hand_speed
  20. secondary_hand_speed
  21. head_height_z
  22. grip
- Scaling: before running the model, compute `(x - x_mean) / x_std` for every feature. The numbers are in `norm.json`. They were computed from all 24 training recordings.
- Output `offsets`: float32, shape [1, 36], still scaled. To get metres, compute `y * y_std + y_mean` with the numbers from `norm.json`.
  The order is: by horizon (5, 10, 15, 20 frames), then head, controlling hand, secondary hand, then x, y, z.
  Each value is the position at t0 + horizon minus the position at t0, where t0 is the last input frame.
- Units are metres. The axes are those of the training data, with z pointing up. Unity needs to convert its own axes to match.
- `golden_vector.json` has one real example with the expected output, for testing the Unity side.

## Training data
**SYNTHETIC** recordings written by `strikefit_ml.synthetic` (idle, walk, dodge, sword strike, retreat, circle; no real person): 24 recordings, 30.0 minutes, 17,535 windows (one every 2 frames).
All recordings were resampled to 20 Hz and converted from centimetres to metres.

## How it was tested
24 recordings are enough for one hold-out split by recording: 4 test recordings the model never saw, and a separate set of validation recordings to decide when to stop training.

The model in this folder was then trained again on all 24 recordings for 30 epochs (the median best epoch of the folds).
It has no test data of its own, so the numbers below describe the cross-validation models, not this exact file.

## Test error
Mean displacement error in cm, over all test windows. The interval comes from a bootstrap that resamples whole recordings.

| model | overall (cm) [95% interval] | 0.25 s | 0.50 s | 0.75 s | 1.00 s |
|---|---|---|---|---|---|
| stay still | 35.91 [31.49, 40.33] | 17.06 | 30.97 | 42.63 | 52.99 |
| constant velocity | 37.14 [33.25, 40.65] | 12.71 | 28.45 | 44.67 | 62.74 |
| GRU | 20.47 [19.16, 21.78] | 6.79 | 14.82 | 24.82 | 35.45 |
| MLP | 20.59 [19.02, 22.17] | 7.00 | 15.08 | 25.04 | 35.26 |

**Does it beat the baselines?** The GRU has an overall error of 20.5 cm. The best baseline (stay still) has 35.9 cm. The model is better, and the 95% intervals do not overlap.

## Known limits
- Very little data: 24 recordings (about 30 minutes) from probably very few people. The intervals are wide, and the model has not seen different bodies or movement styles.
- The recordings show sword strikes by a person standing in a lab. STRIKEFIT uses the model to predict a player who dodges and attacks a monster, so the movement is different.
- Only positions are used, not rotations. The model sees world-frame offsets and the players in the data all face about the same way, so a player facing another way is unfamiliar to it.
- The data was recorded in 2017 with a room-scale headset and controllers. Quest 2 tracking differs in noise, delay and update rate.
- The grip value is always 1 in this dataset, so it carries no information. It is kept so the model's inputs match the game's controllers.
- The ONNX file has not been tested in Unity yet. Check that Unity's Inference Engine supports its operators.
