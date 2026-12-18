#pragma once

// Steering rack and yaw response for the 120 Hz vehicle simulation.
// The grip limit stays the same when the input device changes.
namespace steering {
inline double follow(double value, double target, double rate, double dt) {
  const double gain = rate * dt;
  return gain >= 1 ? target : value + (target - value) * gain;
}

inline double rack(double previous, double input, double mass, bool tilt,
                   double dt) {
  if (tilt)
    return input;
  const double rate = input == 0 ? 29 : previous * input < 0 ? 34 : 17;
  return follow(previous, input, rate * 1500 / mass, dt);
}

inline double turn(double previous, double target, double grip,
                   double stability, bool tilt, bool drift, double dt) {
  if (tilt) {
    // Countersteer and release should take effect within the next substep.
    const bool correcting = previous * target <= 0;
    const double response = drift ? (correcting ? 62 : 36)
                                  : (correcting ? 116 : 93) + 14 * stability;
    return follow(previous, target, response * (.8 + .2 * grip), dt);
  }
  const double rate = drift ? 6.4 : 13 + 12 * stability;
  return follow(previous, target, rate * grip, dt);
}
} // namespace steering
