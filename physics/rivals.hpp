#pragma once

// Evaluate four passing lanes at about 10 Hz. The car continues to accelerate,
// steer and make contact at the same substep rate as the player's car.
namespace rivals {
struct Traffic {
  double cost = 0;
  double limit = 200;
  double draft = 0;

  void scan(const Opponent &b, double lane, double s, double x, double v,
            double lateral) {
    const double gap = s - b.s;
    if (gap < -22 || gap > 85)
      return;
    const double closing = b.v - v;
    const double ahead = gap - .72 * closing;
    const double separation = absval(x + clamp(lateral * .3, -1.6, 1.6) - lane);
    if (gap > 6 && gap < 35 && absval(b.x - x) < 2.1)
      draft = 1;
    if (separation > 2.75)
      return;
    if (absval(gap) < 6 || (ahead < 9 && ahead > -6) || gap * ahead < 0)
      cost += 80; // no safe merge
    if (gap > 0) {
      cost += clamp(30 - gap + closing * 1.4, 0, 30);
      if (gap < 9 + clamp(closing, 0, 55) * .9)
        limit = clamp(v + (gap - 9) * .68, 0, limit);
    }
  }
};

inline void plan(Opponent &b, int index, int count, double heading) {
  const auto &d = driver;
  const double range = clamp(22 + .54 * b.v, 28, 80);
  const double near = at(b.s + range).heading;
  const double far = at(b.s + 2 * range).heading;
  const double turn = heading - near;
  const double corner = absval(turn) + .55 * absval(near - far);
  const double grip = spec.surface * b.grip;
  const double skill = clamp(.80 + index * .035 + spec.level * .0019, .8, 1);
  const double inside = clamp(turn * 16, -3.6, 3.6);
  const double entry = clamp((near - far) * 9, -1.8, 1.8);
  const double line = clamp(.82 * b.base + inside - entry, -7.5, 7.5);
  const double preferred[] = {line, -7.35, -2.45, 2.45, 7.35};
  double best = 1e6, lane = b.x;
  Traffic chosen;
  for (double candidate : preferred) {
    Traffic t;
    if (d.started && !d.crash && !d.shield && absval(d.lift - b.lift) < 1.3)
      t.scan(b, candidate, d.s, d.x, d.v, d.vx);
    for (int j = 0; j < count; ++j) {
      const auto &o = bots[j];
      if (j != index && !o.stun && !o.recovery && absval(o.lift - b.lift) < 1.3)
        t.scan(b, candidate, o.s, o.x, o.v, o.vx);
    }
    // Do not sweep through a car already alongside to reach an empty lane.
    if (absval(candidate - b.x) > 3) {
      const double mid = (b.x + candidate) * .5;
      if (!d.crash && absval(d.s - b.s) < 6 &&
          absval(d.x - mid) < absval(candidate - b.x) * .5)
        t.cost += 120;
      for (int j = 0; j < count; j++)
        if (j != index && !bots[j].stun && absval(bots[j].s - b.s) < 6 &&
            absval(bots[j].x - mid) < absval(candidate - b.x) * .5)
          t.cost += 120;
    }
    const double score = t.cost + absval(candidate - line) +
                         .32 * absval(candidate - b.x) +
                         .48 * absval(candidate - b.goal);
    if (score < best) {
      best = score;
      lane = candidate;
      chosen = t;
    }
  }
  b.goal = lane;
  const double behind = d.s - b.s;
  const double chase = clamp(behind * .31, -12, 19);
  const double straight = b.top * (.90 + .1 * skill) + chase;
  // A trailing driver takes a later braking point, carries more speed
  // through linked turns and saves nitro for the exit. Ease off in traffic.
  const double pressure = clamp((behind - 12) / 44, 0, 1);
  const double safe = clamp(b.top + 19 * pressure -
                                (corner - .075) * (82 - 48 * pressure) / grip,
                            42, b.top + 19);
  if (b.cooldown <= 0 && !b.recovery && !b.flying && b.v > 25 &&
      corner < .15 + .13 * pressure && (behind > 10 || chosen.draft) &&
      chosen.limit > b.v + 4) {
    b.boost = 1;
    b.boostTime = 0;
    b.cooldown = 6.5 + index * .67 - 2.1 * pressure;
  }
  if (corner > .24 + .09 * pressure || chosen.limit < b.v || b.boostTime > 1.1)
    b.boost = 0;
  b.draft = chosen.draft;
  double pace = clamp(straight + 4 * b.draft + 18 * b.boost, 0, safe);
  b.pace = clamp(pace, 0, chosen.limit);
  b.think = .08 + .008 * index;
}

inline void drive(Opponent &b, int index, int count, const Sample &here,
                  double dt) {
  b.think = decay(b.think, dt);
  b.cooldown = decay(b.cooldown, dt);
  if (!b.think)
    plan(b, index, count, here.heading);
  if (b.boost)
    b.boostTime += dt;
  const double speedRatio = clamp(b.v / b.top, 0, 1.18);
  const double throttle =
      b.drive * (.91 + .022 * index) *
          (1 - .36 * speedRatio - .42 * speedRatio * speedRatio) +
      b.draft * 2 + b.boost * 19 + clamp((driver.s - b.s - 12) * .19, 0, 9);
  const double accel = clamp((b.pace - b.v) * 2.8, -22 * spec.surface,
                             clamp(throttle - 9.81 * here.gradient, 1.2, 34));
  b.braking = accel < -3;
  b.v = clamp(b.v + dt * (b.flying ? -.9 : accel), 0, b.top + 24);
  b.s = clamp(b.s + b.v * dt * here.invArc, -50, spec.finish + 20);
  b.offset = approach(b.offset, 0, 1.65, dt);
  const double target = clamp(b.goal + b.offset, -8.7, 8.7);
  const double desired = clamp((target - b.x) * 2.75, -8.4, 8.4);
  b.vx = approach(b.vx, desired, (b.flying ? 1.2 : 7.8) * spec.surface, dt);
  b.x = clamp(b.x + b.vx * dt, -8.83, 8.83);
  b.yaw = clamp(b.vx / (9 + b.v), -.26, .26);
}
} // namespace rivals
