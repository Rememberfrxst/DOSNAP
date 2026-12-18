// Stateless input curves, shared by the settings preview and race.
// Positive means right. The calibrated angle and range are in degrees.
#define EXPORT(name) __attribute__((export_name(#name)))

EXPORT(steering)
double steering(double angle, double centre, double range) {
  const double delta = angle - centre;
  const double magnitude = __builtin_fabs(delta);
  const double dead_zone = .75;
  if (!(magnitude > dead_zone) || !(range > dead_zone) || magnitude > 180)
    return 0;
  const double x = (magnitude - dead_zone) / (range - dead_zone);
  // Raise the midrange without a step at the edge of the dead zone.
  const double turn = x >= 1 ? 1 : x * (1 + .22 * (1 - x));
  return delta < 0 ? -turn : turn;
}

EXPORT(buttonAxis)
double button_axis(int direction, double held_seconds) {
  if (!direction)
    return 0;
  // A tap gives partial lock. Use elapsed time so ECO and HD agree.
  const double lock = held_seconds >= .14 ? 1 : .56 + .44 * held_seconds / .14;
  return direction < 0 ? -lock : lock;
}
