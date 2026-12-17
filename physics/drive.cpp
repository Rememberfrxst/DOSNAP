#include "contact.h"
// World-space steering integrated in road coordinates. SI units, positive X to
// the right. Plain double records provide a shared, zero-copy ABI for the JS
// renderer.
extern "C" __attribute__((import_module("math"), import_name("sin"))) double
sine(double);
extern "C" __attribute__((import_module("math"), import_name("cos"))) double
cosine(double);
#define API(name) extern "C" __attribute__((export_name(#name)))
inline double clamp(double x, double lo, double hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
inline double absval(double x) { return __builtin_fabs(x); }
inline double sign(double x) { return x < 0 ? -1 : 1; }
inline double approach(double a, double b, double rate, double dt) {
  return a + (b - a) * clamp(rate * dt, 0, 1);
}
inline double decay(double x, double dt) { return x > dt ? x - dt : 0; }

struct Driver {
  double s, x, v, vx, steer, yaw, roll, pitch, accel, gear, rpm, shift, charge,
      time, rank, boost, drift, driftMetres, picked, hit, flash, boostLocked,
      slip, force, integrity, crash, crashes, shield, spin, impactSide,
      impactFront, impacts, started, angle, rate, travel, coins, chain,
      lastKind, lastPickup, nearMiss, boostTime, braking, sector, cleanDistance,
      bestClean, wall;
};
struct Opponent {
  double s, x, v, base, top, contact, offset, avoid, vx, yaw, spin, stun,
      passed, mass;
};
struct Item {
  double s, x, kind, used;
};
struct Spec {
  double mass, top, drive, grip, brakes, rpm, finish, surface, level;
};
struct Sample {
  double heading, invArc, gradient;
};
static Driver driver;
static Opponent bots[4];
static Item items[80];
static Spec spec;
static Sample road[3072];
API(state) Driver *state() { return &driver; }
API(opponents) Opponent *opponents() { return bots; }
API(pickups) Item *pickups() { return items; }
API(config) Spec *config() { return &spec; }
API(samples) Sample *samples() { return road; }
static Sample at(double s) {
  const double u = clamp(s * .5, 0, 3070);
  int i = int(u);
  const auto &a = road[i], &b = road[i + 1];
  const double f = u - i;
  return {a.heading + (b.heading - a.heading) * f,
          a.invArc + (b.invArc - a.invArc) * f,
          a.gradient + (b.gradient - a.gradient) * f};
}
static void impact(double force, double side, double front) {
  auto &d = driver;
  if (d.shield > 0 || d.crash > 0 || force < 1.3 ||
      (d.hit > 0 && force < d.force + 4))
    return;
  d.impacts++;
  d.force = force;
  d.impactSide = side;
  d.impactFront = front;
  d.hit = .32 + clamp(force * .009, 0, .38);
  d.cleanDistance = 0;
  d.chain = 0;
  const double damage = clamp((force - 1) * 1.95 * 1500 / spec.mass, 2, 86);
  d.integrity = clamp(d.integrity - damage, 0, 100);
  d.charge = clamp(d.charge - damage * .4, 0, 100);
  if (force > 19 || d.integrity <= 0) {
    d.crash = 1.62;
    d.crashes++;
    d.spin = side;
    d.v *= .46;
    d.boost = 0;
    d.drift = 0;
    d.rate = 0;
  } else {
    d.angle = clamp(d.angle - side * force * .007, -.63, .63);
    d.rate -= side * force * .034;
  }
}
static void recover() {
  auto &d = driver;
  d.v = d.vx = d.angle = d.steer = d.rate = d.yaw = d.spin = d.pitch = d.roll =
      d.slip = 0;
  d.gear = 1;
  d.rpm = 940;
  d.accel = d.shift = d.boostTime = d.braking = d.wall = 0;
  d.x = 0;
  d.integrity = 100;
  d.shield = 2;
  d.started = 0;
}
static void dynamics(double dt, double steer, bool gas, bool brake, bool hand,
                     bool nitro, double sensitivity, double stability) {
  auto &d = driver;
  const auto start = at(d.s);
  const double grip = spec.surface * spec.grip;
  if (d.crash > 0) {
    d.crash = decay(d.crash, dt);
    d.v = decay(d.v, 26 * dt);
    d.vx = approach(d.vx, 0, 6, dt);
    d.x = clamp(d.x + d.vx * dt, -8.4, 8.4);
    d.s = clamp(d.s + d.v * start.invArc * dt, 0, spec.finish - .1);
    d.rpm = approach(d.rpm, 940, 4, dt);
    if (!d.crash)
      recover();
    return;
  }
  d.shield = decay(d.shield, dt);
  d.shift = decay(d.shift, dt);
  d.braking = brake;
  if (gas && !brake)
    d.started = 1;
  if (!d.started)
    return;
  const double speed = d.v;
  d.steer =
      approach(d.steer, steer, (steer == 0 ? 18 : 11) * 1500 / spec.mass, dt);
  d.drift = hand && speed > 15 && !brake &&
            (absval(d.steer) > .06 || absval(d.slip) > .05);
  if (d.charge >= 8)
    d.boostLocked = 0;
  d.boost = nitro && !d.wall && !brake && speed >= 5 && !d.boostLocked &&
            d.charge > 0;
  d.boostTime = d.boost ? d.boostTime + dt : 0;
  const double ratios[] = {.207, .339, .488, .648, .81, 1.028};
  double fraction = speed / spec.top;
  int gear = int(d.gear);
  if (!d.shift) {
    if (gear < 6 && fraction > ratios[gear - 1] * .97) {
      gear++;
      d.shift = .13;
    } else if (gear > 1 && fraction < ratios[gear - 2] * .81) {
      gear--;
      d.shift = .09;
    }
  }
  d.gear = gear;
  d.rpm = approach(
      d.rpm,
      clamp(fraction * spec.rpm / ratios[gear - 1], gas ? 1620 : 920, spec.rpm),
      19, dt);
  double engine = spec.drive * (1 - .37 * fraction) *
                  (.93 + .07 * sine(3.14159 * d.rpm / spec.rpm)) *
                  (d.shift ? .38 : 1);
  engine *= .84 + .16 * d.integrity / 100;
  const double traction =
      (gas || d.boost) && !brake ? clamp(engine, 0, 15.1 * grip) : 0;
  double resist = (spec.drive * .59 - .26) * fraction * fraction + .26 +
                  9.81 * start.gradient;
  resist += brake ? spec.brakes * grip : gas || d.boost ? 0 : 4.2;
  d.accel = traction + (d.boost ? 19 : 0) - resist - (d.drift ? 4.6 : 0);
  d.v = clamp(speed + d.accel * dt, 0, spec.top + 23);
  d.charge = clamp(d.charge + dt * (d.boost   ? -26
                                    : d.drift ? 17
                                    : d.v > 0 ? .8
                                              : 0),
                   0, 100);
  if (!d.charge)
    d.boostLocked = 1;
  // Steering only comes from input. Stability alters yaw damping, not road
  // following.
  const double maxRate = clamp(d.v * .104, 0, 1.26) / (1 + .011 * d.v);
  const double target = d.steer * sensitivity * maxRate * grip *
                        (d.drift ? 1.46 : 1) * (brake ? .79 : 1);
  d.rate = approach(d.rate, target,
                    (d.drift ? 4.9 : 10 + 12 * stability) * grip, dt);
  if (!d.v)
    d.rate = 0;
  const double delta = d.rate * dt;
  d.angle = clamp(d.angle + delta, -1.23, 1.23);
  const double slipTarget =
      d.drift ? d.steer * .31 : d.rate * (1.1 - grip) * .085;
  d.slip = approach(d.slip, slipTarget,
                    (d.drift ? 6 : 9 + 6 * stability) * grip, dt);
  const double path = d.angle - d.slip;
  d.vx = sine(path) * d.v;
  const double ds = cosine(path) * d.v * dt * start.invArc;
  d.s += ds;
  d.x += d.vx * dt;
  // Remove the road's change in heading to preserve inertial direction.
  d.angle += at(d.s).heading - start.heading;
  d.pitch = approach(
      d.pitch, clamp((d.v > 0 ? d.accel : 0) * .0017, -.042, .032), 7, dt);
  d.roll = approach(d.roll, clamp(d.v * d.rate * .0019, -.078, .078), 8, dt);
  d.travel += d.v * dt;
  d.cleanDistance += d.v * dt;
  if (d.cleanDistance > d.bestClean)
    d.bestClean = d.cleanDistance;
  if (d.drift && absval(d.slip) > .054 && !d.hit)
    d.driftMetres += d.v * dt;
  // A rail blocks lateral speed but cannot steer the front wheels. Continued
  // contact dissipates energy as friction until the driver points away.
  const double previous_wall = d.wall;
  d.wall = 0;
  if (absval(d.x) >= 9.2) {
    double side = sign(d.x), normal = absval(d.vx);
    d.x = side * 9.2;
    if (d.vx * side > 0) {
      if (previous_wall != side) {
        d.v = clamp(d.v - normal * .58, 0, d.v);
        const double angle = d.angle, rate = d.rate;
        impact(normal, side, 0);
        if (!d.crash) {
          d.angle = angle;
          d.rate = rate;
        }
      }
      if (!d.crash) {
        d.wall = side;
        d.v = decay(d.v, dt * (.6 * d.v + normal * .68));
        d.vx = 0;
        d.boost = 0;
      }
    }
  }
  d.yaw = d.angle;
}
static void opponentsStep(double dt, int count) {
  auto &d = driver;
  for (int i = 0; i < count; i++) {
    auto &b = bots[i];
    const auto here = at(b.s);
    const double ahead = at(b.s + 42).heading;
    const double corner = absval(ahead - here.heading) * 32 / spec.surface;
    const double pace = b.top + 2.6 * sine(.75 * d.time + i) - corner +
                        clamp((d.s - b.s) * .14, -8, 10);
    b.contact = decay(b.contact, dt);
    b.stun = decay(b.stun, dt);
    b.v += clamp((b.stun ? 12 : pace) - b.v, -17 * dt, (10.2 + i * .52) * dt);
    b.s += b.v * dt * here.invArc;
    const double lane = b.base + sine(b.s * .014 + i) * .97;
    double avoid = 0;
    if (d.s > b.s && d.s - b.s < 10 + clamp(b.v - d.v, 0, 90) * 1.25 &&
        absval(d.x - lane) < 2.6) {
      avoid = sign(lane - d.x) * 3.2;
      if (absval(lane + avoid) > 8.6)
        avoid = -avoid;
    }
    b.avoid += clamp(avoid - b.avoid, -dt * 5, dt * 5);
    b.offset = approach(b.offset, 0, 1.5, dt);
    const double x = clamp(lane + b.avoid + b.offset, -8.83, 8.83);
    b.vx = clamp((x - b.x) / dt, -9, 9);
    b.x = x;
    b.yaw = clamp(b.vx / (10 + b.v), -.23, .23);
    for (int j = 0; j < i; j++) {
      auto &a = bots[j];
      if (absval(a.s - b.s) < 4.65 && absval(a.x - b.x) < 2.14) {
        auto &rear = a.s < b.s ? a : b;
        auto &lead = a.s < b.s ? b : a;
        rear.v = clamp(rear.v, 0, lead.v * .97);
        rear.s = lead.s - 4.66;
      }
    }
    double dx = b.x - d.x, dz = b.s - d.s;
    if (!b.passed && dz < 0) {
      b.passed = 1;
      if (!d.hit && absval(dx) > 2.19 && absval(dx) < 3.27 && d.v > 26) {
        d.nearMiss = .74;
        d.charge = clamp(d.charge + 9, 0, 100);
      }
    }
    if (b.contact || d.shield || d.crash || b.s >= spec.finish || !d.started)
      continue;
    Contact contact;
    if (!car_contact(&contact, dx, dz / here.invArc, d.yaw, b.yaw, d.vx, d.v,
                     b.vx, b.v, spec.mass, b.mass))
      continue;
    const double side = contact.side, strength = contact.severity;
    d.v = clamp(d.v + contact.player_delta, 0, spec.top + 23);
    b.v = clamp(b.v + contact.rival_delta, 0, 120);
    if (contact.front) {
      b.s += contact.front * (contact.depth + .02) * here.invArc;
    } else {
      const double nx =
          clamp(d.x - side * (contact.depth * contact.share + .02), -9.2, 9.2);
      b.offset += side * (contact.depth - absval(nx - d.x) + .02);
      d.x = nx;
      d.angle = -side * clamp(strength / (d.v + 4) * .58, .06, .35);
    }
    impact(strength, side, contact.front);
    d.yaw = d.angle;
    if (strength > 14) {
      b.stun = 1.1;
      b.spin = side;
      b.v *= .63;
    }
    b.contact = .45;
  }
  d.rank = 1;
  for (int i = 0; i < count; i++)
    if (bots[i].s > d.s)
      d.rank++;
}
API(tick)
void tick(double dt, double steer, int gas, int brake, int hand, int boost,
          double sensitivity, double stability, int count, int num) {
  auto &d = driver;
  if (d.s >= spec.finish || dt <= 0)
    return;
  // Hold the grid, rivals and race clock until the player launches.
  if (!d.started && !d.time && (!gas || brake))
    return;
  const double prev = d.s;
  d.time += dt;
  d.hit = decay(d.hit, dt);
  d.flash = decay(d.flash, dt);
  d.nearMiss = decay(d.nearMiss, dt);
  dynamics(dt, steer, gas, brake, hand, boost, sensitivity, stability);
  opponentsStep(dt, count > 4 ? 4 : count);
  if (d.crash)
    return;
  for (int i = 0; i < num && i < 80; i++) {
    auto &p = items[i];
    if (p.used || p.s < prev || p.s > d.s || absval(d.x - p.x) > 1.85)
      continue;
    p.used = 1;
    d.picked++;
    d.lastKind = p.kind;
    d.flash = .83;
    d.chain = d.time - d.lastPickup < 5 ? d.chain + 1 : 1;
    d.lastPickup = d.time;
    d.coins += int((p.kind == 1 ? 25 : 10) * clamp(d.chain, 1, 4));
    d.charge = clamp(d.charge + (p.kind == 1   ? 65
                                 : p.kind == 2 ? 18
                                               : 36),
                     0, 100);
    if (p.kind == 2)
      d.integrity = clamp(d.integrity + 38, 0, 100);
  }
}
