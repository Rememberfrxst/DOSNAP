#include "contact.h"
extern __attribute__((import_module("math"), import_name("sin"))) double
sine(double);
extern __attribute__((import_module("math"), import_name("cos"))) double
cosine(double);

static double magnitude(double x) { return __builtin_fabs(x); }
static double direction(double x) { return x < 0 ? -1 : 1; }

// Broad phase followed by a separating-axis test for two rotated car
// footprints. The spin animation only plays after control has been lost.
int car_contact(Contact *out, double dx, double dz, double yaw,
                double other_yaw, double vx, double speed, double other_vx,
                double other_speed, double mass, double other_mass) {
  const double half_width = 1.035, half_length = 2.31;
  if (magnitude(dz) > 5.1 || magnitude(dx) > 5.1)
    return 0;

  const double sx = sine(yaw), cx = cosine(yaw);
  const double sy = sine(other_yaw), cy = cosine(other_yaw);
  const double c = magnitude(cx * cy + sx * sy);
  const double s = magnitude(sx * cy - cx * sy);
  const double width = half_width * (1 + c) + half_length * s;
  const double length = half_length * (1 + c) + half_width * s;
  if (magnitude(dx * cx - dz * sx) >= width ||
      magnitude(dx * cy - dz * sy) >= width ||
      magnitude(dx * sx + dz * cx) >= length ||
      magnitude(dx * sy + dz * cy) >= length)
    return 0;

  const double sides = half_width * (magnitude(cx) + magnitude(cy)) +
                       half_length * (magnitude(sx) + magnitude(sy)) -
                       magnitude(dx);
  const double ends = half_length * (magnitude(cx) + magnitude(cy)) +
                      half_width * (magnitude(sx) + magnitude(sy)) -
                      magnitude(dz);
  const double side = direction(dx), front = direction(dz);
  const double share = other_mass / (mass + other_mass);
  const double closing = (speed - other_speed) * front;
  out->side = side;
  out->share = share;
  if (ends < sides && closing > 0) {
    // Equal and opposite impulse with restitution 0.28.
    const double impulse = 1.28 * closing * front;
    out->depth = ends;
    out->front = front;
    out->player_delta = -impulse * share;
    out->rival_delta = impulse * (1 - share);
    out->severity = closing * .72;
  } else {
    const double normal = (vx - other_vx) * side;
    out->depth = sides;
    out->front = 0;
    out->severity = 2 + (normal < 0 ? 0 : normal > 50 ? 50 : normal);
    out->player_delta = -.04 * speed;
    out->rival_delta = -.04 * other_speed;
  }
  return 1;
}
